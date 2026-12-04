import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { evaluateServerCoupon, findServerZone } from './_lib/kavaliPricing';
import { dispatchBusinessNotification } from './_lib/notifications';
import {
  applyApiHeaders,
  checkRateLimit,
  getClientIp,
  isValidEmail,
  isValidPinCode,
  isValidSafeId,
  normalizeIndianPhone,
  readJsonBody,
  sanitizeText,
  sendJson,
  sendRateLimitExceeded,
  verifyBearerToken,
} from './_lib/security';
import { getSupabaseConfig, sbRequest, sbRpc, writeAuditLog } from './_lib/supabase';

interface DbProduct {
  id: string;
  name: string;
  half_label: string;
  half_price_inr: number;
  full_label: string;
  full_price_inr: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_available: boolean;
}

const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  PLACED: ['CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

async function atomicDecrementProduct(
  prod: DbProduct,
  qty: number,
): Promise<{ ok: boolean; name: string; nextStock: number; lowThreshold: number }> {
  const rpcRes = await sbRpc<
    Array<{ id: string; name: string; stock_qty: number; low_stock_threshold: number }>
  >('decrement_product_stock', { p_product_id: prod.id, p_qty: qty });

  if (rpcRes.ok) {
    const row = rpcRes.data?.[0];
    if (!row) {
      return { ok: false, name: prod.name, nextStock: prod.stock_qty, lowThreshold: prod.low_stock_threshold };
    }
    return {
      ok: true,
      name: row.name,
      nextStock: row.stock_qty,
      lowThreshold: row.low_stock_threshold,
    };
  }

  // Fallback atomic optimistic conditional PATCH when RPC isn't yet applied
  if (rpcRes.status === 404) {
    const patchRes = await sbRequest<Array<{ id: string; name: string; stock_qty: number }>>('products', {
      method: 'PATCH',
      query: {
        id: `eq.${prod.id}`,
        stock_qty: `gte.${qty}`,
        is_available: 'eq.true',
      },
      prefer: 'return=representation',
      body: {
        stock_qty: prod.stock_qty - qty,
        updated_at: new Date().toISOString(),
      },
    });
    const row = patchRes.data?.[0];
    if (!patchRes.ok || !row) {
      return { ok: false, name: prod.name, nextStock: prod.stock_qty, lowThreshold: prod.low_stock_threshold };
    }
    return {
      ok: true,
      name: row.name,
      nextStock: row.stock_qty,
      lowThreshold: prod.low_stock_threshold,
    };
  }

  return { ok: false, name: prod.name, nextStock: prod.stock_qty, lowThreshold: prod.low_stock_threshold };
}

async function restoreProductStock(productId: string, qty: number) {
  if (!isValidSafeId(productId) || qty <= 0) return;
  const rpcRes = await sbRpc('restore_product_stock', { p_product_id: productId, p_qty: qty });
  if (rpcRes.ok) return;

  // Fallback read + patch
  const currentRes = await sbRequest<Array<{ stock_qty: number }>>('products', {
    query: { select: 'stock_qty', id: `eq.${productId}`, limit: '1' },
  });
  const current = currentRes.data?.[0];
  if (current) {
    await sbRequest('products', {
      method: 'PATCH',
      query: { id: `eq.${productId}` },
      body: {
        stock_qty: Number(current.stock_qty || 0) + qty,
        updated_at: new Date().toISOString(),
      },
    });
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (applyApiHeaders(req, res)) return;
  const db = getSupabaseConfig();
  if (!db.configured) {
    return sendJson(res, 503, { ok: false, error: 'Database not configured' });
  }

  const auth = verifyBearerToken(req);
  if (!auth) {
    return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
  }

  if (req.method === 'GET') {
    const query: Record<string, string> = {
      select: '*',
      order: 'created_at.desc',
      limit: '100',
    };
    if (auth.role !== 'ADMIN') {
      query.customer_phone = `eq.${normalizeIndianPhone(auth.sub)}`;
    }

    const [ordersRes, refundsRes] = await Promise.all([
      sbRequest<Array<{ order_number: string }>>('orders', { query }),
      sbRequest<unknown[]>('refund_requests', {
        query:
          auth.role === 'ADMIN'
            ? { select: '*', order: 'created_at.desc', limit: '100' }
            : { select: '*', customer_phone: `eq.${normalizeIndianPhone(auth.sub)}`, order: 'created_at.desc' },
      }),
    ]);

    if (!ordersRes.ok) {
      return sendJson(res, 500, { ok: false, error: ordersRes.error || 'Failed to load orders.' });
    }

    const orders = ordersRes.data ?? [];
    const orderNums = orders.map((o) => o.order_number).filter((n) => isValidSafeId(n));
    let items: unknown[] = [];
    let timeline: unknown[] = [];

    if (orderNums.length > 0) {
      const inList = `in.(${orderNums.join(',')})`;
      const [itemsRes, timeRes] = await Promise.all([
        sbRequest<unknown[]>('order_items', { query: { select: '*', order_number: inList } }),
        sbRequest<unknown[]>('order_timeline', {
          query: { select: '*', order_number: inList, order: 'created_at.asc' },
        }),
      ]);
      items = itemsRes.data ?? [];
      timeline = timeRes.data ?? [];
    }

    return sendJson(res, 200, {
      ok: true,
      orders,
      items,
      timeline,
      refunds: refundsRes.data ?? [],
    });
  }

  let body: Record<string, unknown>;
  try {
    ({ data: body } = await readJsonBody(req));
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
  }

  if (req.method === 'POST') {
    const customerPhone = normalizeIndianPhone(auth.sub);
    const rate = checkRateLimit(`orders:create:${customerPhone}:${getClientIp(req)}`, 15, 10 * 60_000);
    if (!rate.allowed) {
      return sendRateLimitExceeded(res, rate.retryAfterSeconds);
    }

    const idempotencyKey = sanitizeText(body.idempotencyKey, 90);
    const customerName = sanitizeText(body.customerName, 100);
    const customerEmail = sanitizeText(body.customerEmail, 140);
    const houseNo = sanitizeText(body.houseNo, 60);
    const streetLocality = sanitizeText(body.streetLocality, 140);
    const pinCode = sanitizeText(body.pinCode, 6);
    const deliveryNotes = sanitizeText(body.deliveryNotes, 240);
    const couponCode = sanitizeText(body.couponCode, 30);
    const paymentMethod = body.paymentMethod === 'UPI' ? 'UPI' : 'COD';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (
      !idempotencyKey ||
      !/^[A-Za-z0-9_.:-]{6,90}$/.test(idempotencyKey) ||
      !customerName ||
      !houseNo ||
      !isValidPinCode(pinCode) ||
      rawItems.length === 0 ||
      rawItems.length > 30
    ) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Incomplete order payload: provide valid address, 6-digit PIN code, items, and idempotency key.',
      });
    }
    if (!isValidEmail(customerEmail)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid customer email format.' });
    }

    // Duplicate-order protection via idempotency_key
    const dupCheck = await sbRequest<Array<Record<string, unknown>>>('orders', {
      query: { select: '*', idempotency_key: `eq.${idempotencyKey}`, limit: '1' },
    });
    if (dupCheck.ok && dupCheck.data && dupCheck.data.length > 0) {
      const existingOrder = dupCheck.data[0];
      return sendJson(res, 200, {
        ok: true,
        deduplicated: true,
        order: existingOrder,
        orderNumber: existingOrder.order_number,
        totalInr: existingOrder.total_inr,
      });
    }

    const zone = findServerZone(pinCode, streetLocality);
    if (!zone) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Delivery covers Kavali all areas only (PINs 524201, 524202, 524203, 524142).',
      });
    }

    // Require authoritative DB catalog — never fall back to stale static pricing
    const productsRes = await sbRequest<DbProduct[]>('products', { query: { select: '*' } });
    if (!productsRes.ok || !productsRes.data || productsRes.data.length === 0) {
      return sendJson(res, 503, {
        ok: false,
        error: 'Live product catalog is temporarily unavailable. Please try again.',
      });
    }
    const catalog = productsRes.data;

    // Merge duplicate (productId, variantType) lines & aggregate total qty per productId
    const mergedLines = new Map<
      string,
      { prod: DbProduct; variantType: 'HALF' | 'FULL'; quantity: number }
    >();
    const aggregatedProductQty = new Map<string, { prod: DbProduct; totalQty: number }>();

    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== 'object') {
        return sendJson(res, 400, { ok: false, error: 'Malformed order line item.' });
      }
      const itemObj = rawItem as Record<string, unknown>;
      const productId = sanitizeText(itemObj.productId, 80);
      if (!isValidSafeId(productId)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid product identifier.' });
      }
      const prod = catalog.find((p) => p.id === productId);
      if (!prod) {
        return sendJson(res, 404, { ok: false, error: `Product ${productId} not found.` });
      }

      const rawQty = Number(itemObj.quantity);
      if (!Number.isFinite(rawQty) || rawQty < 1) {
        return sendJson(res, 400, { ok: false, error: 'Item quantity must be at least 1.' });
      }
      const qty = Math.min(50, Math.round(rawQty));
      const variantType: 'HALF' | 'FULL' = itemObj.variantType === 'HALF' ? 'HALF' : 'FULL';

      const lineKey = `${prod.id}:${variantType}`;
      const existingLine = mergedLines.get(lineKey);
      if (existingLine) {
        existingLine.quantity = Math.min(50, existingLine.quantity + qty);
      } else {
        mergedLines.set(lineKey, { prod, variantType, quantity: qty });
      }

      const agg = aggregatedProductQty.get(prod.id);
      if (agg) {
        agg.totalQty += qty;
      } else {
        aggregatedProductQty.set(prod.id, { prod, totalQty: qty });
      }
    }

    if (mergedLines.size === 0) {
      return sendJson(res, 400, { ok: false, error: 'At least one valid item is required.' });
    }

    // Validate aggregated stock across split HALF/FULL lines before decrementing
    for (const { prod, totalQty } of aggregatedProductQty.values()) {
      if (!prod.is_available || prod.stock_qty < totalQty) {
        return sendJson(res, 409, {
          ok: false,
          error: `${prod.name} does not have enough fresh batch stock for ${totalQty} pack(s).`,
        });
      }
    }

    const computedItems = Array.from(mergedLines.values()).map(({ prod, variantType, quantity }) => {
      const unitPrice = variantType === 'HALF' ? prod.half_price_inr : prod.full_price_inr;
      const variantLabel = variantType === 'HALF' ? prod.half_label : prod.full_label;
      return {
        product_id: prod.id,
        product_name: prod.name,
        variant_label: variantLabel,
        unit_price_inr: unitPrice,
        quantity,
        line_total_inr: unitPrice * quantity,
      };
    });

    const subtotalInr = computedItems.reduce((sum, it) => sum + it.line_total_inr, 0);
    const coupon = evaluateServerCoupon(couponCode, subtotalInr);
    const discounted = Math.max(0, subtotalInr - coupon.discountInr);
    const deliveryFeeInr =
      zone.freeAboveInr === 0 || discounted >= zone.freeAboveInr ? 0 : zone.baseFeeInr;
    const totalInr = discounted + deliveryFeeInr;

    // Atomically decrement stock per product (rollback if any line fails)
    const decremented: Array<{ productId: string; qty: number; name: string; nextStock: number; lowThreshold: number }> =
      [];
    for (const { prod, totalQty } of aggregatedProductQty.values()) {
      const dec = await atomicDecrementProduct(prod, totalQty);
      if (!dec.ok) {
        await Promise.all(decremented.map((d) => restoreProductStock(d.productId, d.qty)));
        return sendJson(res, 409, {
          ok: false,
          error: `${prod.name} batch stock ran low concurrently. Please adjust quantity and retry.`,
        });
      }
      decremented.push({
        productId: prod.id,
        qty: totalQty,
        name: dec.name,
        nextStock: dec.nextStock,
        lowThreshold: dec.lowThreshold,
      });
    }

    const d = new Date();
    const stamp = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(
      d.getDate(),
    ).padStart(2, '0')}`;
    const randSuffix = String(crypto.randomInt(1000, 10000));
    const orderNumber = `VSR-${stamp}-${randSuffix}`;
    const receiptNumber = `VSR-RCPT-${stamp}-${String(crypto.randomInt(10000, 100000))}`;

    const paymentStatus =
      paymentMethod === 'UPI' ? 'Awaiting UPI Reference (UTR)' : 'Pay on Delivery (Cash / UPI QR)';

    const orderInsert = await sbRequest<unknown[]>('orders', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        order_number: orderNumber,
        idempotency_key: idempotencyKey,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        house_no: houseNo,
        street_locality: streetLocality || zone.areaName,
        city: 'Kavali',
        pin_code: pinCode,
        delivery_notes: deliveryNotes,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        order_status: 'PLACED',
        coupon_code: coupon.code,
        subtotal_inr: subtotalInr,
        discount_inr: coupon.discountInr,
        delivery_fee_inr: deliveryFeeInr,
        total_inr: totalInr,
        tracking_checkpoint: 'Sai Baba Temple Hub, Kavali (Order Queued)',
        eta_minutes: zone.etaMinutes,
        distance_km: zone.distanceKm,
        delivery_progress: 0.14,
      },
    });

    if (!orderInsert.ok) {
      await Promise.all(decremented.map((dItem) => restoreProductStock(dItem.productId, dItem.qty)));
      if (orderInsert.status === 409) {
        const raced = await sbRequest<Array<Record<string, unknown>>>('orders', {
          query: { select: '*', idempotency_key: `eq.${idempotencyKey}`, limit: '1' },
        });
        if (raced.ok && raced.data && raced.data.length > 0) {
          return sendJson(res, 200, {
            ok: true,
            deduplicated: true,
            order: raced.data[0],
            orderNumber: raced.data[0].order_number,
            totalInr: raced.data[0].total_inr,
          });
        }
      }
      return sendJson(res, 500, { ok: false, error: orderInsert.error || 'Could not create order.' });
    }

    await Promise.all([
      sbRequest('order_items', {
        method: 'POST',
        body: computedItems.map((it) => ({ ...it, order_number: orderNumber })),
      }),
      sbRequest('order_timeline', {
        method: 'POST',
        body: {
          order_number: orderNumber,
          status: 'PLACED',
          note: 'Received at VSR Dairy Farms, Sai Baba Temple, Kavali',
        },
      }),
      sbRequest('payment_transactions', {
        method: 'POST',
        body: {
          order_number: orderNumber,
          customer_phone: customerPhone,
          idempotency_key: `pay_${idempotencyKey}`,
          method: paymentMethod,
          amount_inr: totalInr,
          status: 'PENDING',
          receipt_number: receiptNumber,
          signature_verified: false,
        },
      }),
    ]);

    for (const dItem of decremented) {
      if (dItem.nextStock <= dItem.lowThreshold) {
        await dispatchBusinessNotification({
          recipientRole: 'OWNER',
          recipientContact: '8143713538',
          eventType: 'LOW_STOCK_ALERT',
          title: `Low Stock Alert: ${dItem.name}`,
          message: `${dItem.name} has ${dItem.nextStock} pack(s) left after order ${orderNumber}. Please prepare next batch.`,
        });
      }
    }

    await Promise.all([
      dispatchBusinessNotification({
        recipientRole: 'CUSTOMER',
        recipientContact: customerPhone,
        recipientEmail: customerEmail,
        eventType: 'ORDER_CONFIRMED',
        title: `Order ${orderNumber} Confirmed`,
        message: `Thank you ${customerName}! Your VSR Dairy order (${orderNumber}) of Rs.${totalInr} is confirmed for Kavali delivery (${zone.deliveryWindow}).`,
      }),
      dispatchBusinessNotification({
        recipientRole: 'OWNER',
        recipientContact: '8143713538',
        eventType: 'NEW_ORDER_ALERT',
        title: `New Order ${orderNumber} (Rs.${totalInr})`,
        message: `${customerName} (+91 ${customerPhone}) ordered Rs.${totalInr} (${paymentMethod}) to ${houseNo}, ${streetLocality}, Kavali ${pinCode}.`,
      }),
    ]);

    return sendJson(res, 201, {
      ok: true,
      order: orderInsert.data?.[0] ?? null,
      orderNumber,
      receiptNumber,
      totalInr,
    });
  }

  if (req.method === 'PATCH') {
    const action = sanitizeText(body.action, 40);
    const orderNumber = sanitizeText(body.orderNumber, 40);
    if (!orderNumber || !isValidSafeId(orderNumber)) {
      return sendJson(res, 400, { ok: false, error: 'Valid order number is required.' });
    }

    const existingRes = await sbRequest<Array<Record<string, unknown>>>('orders', {
      query: { select: '*', order_number: `eq.${orderNumber}`, limit: '1' },
    });
    const orderRow = existingRes.data?.[0];
    if (!orderRow) return sendJson(res, 404, { ok: false, error: 'Order not found.' });

    const isOwner = String(orderRow.customer_phone) === normalizeIndianPhone(auth.sub);
    if (auth.role !== 'ADMIN' && !isOwner) {
      return sendJson(res, 403, { ok: false, error: 'Unauthorized order modification.' });
    }

    const currentStatus = String(orderRow.order_status || 'PLACED');

    if (action === 'request_cancellation') {
      const reason = sanitizeText(body.reason, 240) || 'Customer requested cancellation';
      if (currentStatus === 'DELIVERED' || currentStatus === 'CANCELLED') {
        return sendJson(res, 409, { ok: false, error: 'Completed or cancelled orders cannot be cancelled.' });
      }

      // Check payment transaction verification status — NEVER grant refund on unverified/pending UPI
      const payTxRes = await sbRequest<Array<{ status: string }>>('payment_transactions', {
        query: { select: 'status', order_number: `eq.${orderNumber}`, limit: '1' },
      });
      const txStatus = payTxRes.data?.[0]?.status;
      const isPaymentVerified =
        txStatus === 'VERIFIED' ||
        orderRow.payment_status === 'Paid / Settled' ||
        String(orderRow.payment_status || '').startsWith('Paid via UPI (Verified)');
      const nextRefundStatus = isPaymentVerified ? 'REQUESTED' : 'NONE';

      // Restore stock for cancelled order items
      const orderItemsRes = await sbRequest<Array<{ product_id: string; quantity: number }>>('order_items', {
        query: { select: 'product_id,quantity', order_number: `eq.${orderNumber}` },
      });
      if (orderItemsRes.ok && orderItemsRes.data) {
        await Promise.all(
          orderItemsRes.data.map((item) => restoreProductStock(item.product_id, Number(item.quantity || 0))),
        );
      }

      const cancelPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          order_status: 'CANCELLED',
          tracking_checkpoint: 'Order cancelled',
          cancellation_reason: reason,
          refund_status: nextRefundStatus,
          delivery_progress: 0,
          eta_minutes: 0,
          updated_at: new Date().toISOString(),
        },
      });
      if (!cancelPatch.ok) {
        return sendJson(res, 500, { ok: false, error: cancelPatch.error || 'Could not cancel order.' });
      }
      await sbRequest('order_timeline', {
        method: 'POST',
        body: { order_number: orderNumber, status: 'CANCELLED', note: `Cancelled: ${reason}` },
      });

      if (nextRefundStatus === 'REQUESTED') {
        const existingRefund = await sbRequest<Array<{ id: string }>>('refund_requests', {
          query: { select: 'id', order_number: `eq.${orderNumber}`, limit: '1' },
        });
        if (!existingRefund.ok || !existingRefund.data || existingRefund.data.length === 0) {
          await sbRequest('refund_requests', {
            method: 'POST',
            body: {
              order_number: orderNumber,
              customer_phone: String(orderRow.customer_phone),
              amount_inr: Number(orderRow.total_inr || 0),
              reason,
              status: 'REQUESTED',
            },
          });
        }
      }

      await dispatchBusinessNotification({
        recipientRole: 'OWNER',
        recipientContact: '8143713538',
        eventType: 'ORDER_CANCELLED',
        title: `Order ${orderNumber} Cancelled`,
        message: `Customer ${orderRow.customer_name} cancelled ${orderNumber}. Reason: ${reason}. Refund: ${nextRefundStatus}.`,
      });
      return sendJson(res, 200, { ok: true, refundStatus: nextRefundStatus });
    }

    if (auth.role !== 'ADMIN') {
      return sendJson(res, 403, { ok: false, error: 'Admin access required for dispatch & refund controls.' });
    }

    if (action === 'assign_rider') {
      const riderName = sanitizeText(body.riderName, 80);
      const riderPhone = sanitizeText(body.riderPhone, 20);
      if (!riderName) {
        return sendJson(res, 400, { ok: false, error: 'Rider name is required.' });
      }
      const assignRes = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: { rider_name: riderName, rider_phone: riderPhone, updated_at: new Date().toISOString() },
      });
      if (!assignRes.ok) {
        return sendJson(res, 500, { ok: false, error: assignRes.error || 'Could not assign rider.' });
      }
      return sendJson(res, 200, { ok: true });
    }

    if (action === 'rider_checkpoint') {
      if (currentStatus === 'DELIVERED' || currentStatus === 'CANCELLED') {
        return sendJson(res, 409, { ok: false, error: `Cannot post rider update on ${currentStatus} order.` });
      }
      const checkpoint = sanitizeText(body.checkpoint, 180);
      if (!checkpoint) {
        return sendJson(res, 400, { ok: false, error: 'Checkpoint description is required.' });
      }
      const etaMinutes = Math.max(0, Math.round(Number(body.etaMinutes ?? 0)));
      const distanceKm = Math.max(0, Math.round(Number(body.distanceKm ?? 0) * 10) / 10);
      const progress = Math.min(1, Math.max(0, Number(body.progress ?? 0.5)));
      const riderLat = typeof body.riderLat === 'number' && Number.isFinite(body.riderLat) ? body.riderLat : null;
      const riderLng = typeof body.riderLng === 'number' && Number.isFinite(body.riderLng) ? body.riderLng : null;
      const riderName = sanitizeText(body.riderName, 80);
      const riderPhone = sanitizeText(body.riderPhone, 20);

      const patchPayload: Record<string, unknown> = {
        order_status: 'OUT_FOR_DELIVERY',
        tracking_checkpoint: checkpoint,
        eta_minutes: etaMinutes,
        distance_km: distanceKm,
        delivery_progress: progress,
        rider_lat: riderLat,
        rider_lng: riderLng,
        updated_at: new Date().toISOString(),
      };
      if (riderName) patchPayload.rider_name = riderName;
      if (riderPhone) patchPayload.rider_phone = riderPhone;

      const cpPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: patchPayload,
      });
      if (!cpPatch.ok) {
        return sendJson(res, 500, { ok: false, error: cpPatch.error || 'Could not update rider checkpoint.' });
      }
      await sbRequest('order_timeline', {
        method: 'POST',
        body: {
          order_number: orderNumber,
          status: 'OUT_FOR_DELIVERY',
          note: `${checkpoint} (${distanceKm.toFixed(1)} km • ETA ${etaMinutes} min)`,
        },
      });
      return sendJson(res, 200, { ok: true });
    }

    if (action === 'advance_status') {
      const nextStatus = sanitizeText(body.nextStatus, 30);
      const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
      if (!allowedNext.includes(nextStatus)) {
        return sendJson(res, 409, {
          ok: false,
          error: `Invalid order status transition from ${currentStatus} to ${nextStatus}.`,
        });
      }

      if (nextStatus === 'CANCELLED') {
        const orderItemsRes = await sbRequest<Array<{ product_id: string; quantity: number }>>('order_items', {
          query: { select: 'product_id,quantity', order_number: `eq.${orderNumber}` },
        });
        if (orderItemsRes.ok && orderItemsRes.data) {
          await Promise.all(
            orderItemsRes.data.map((item) => restoreProductStock(item.product_id, Number(item.quantity || 0))),
          );
        }
      }

      const delivered = nextStatus === 'DELIVERED';
      const currentPayStatus = String(orderRow.payment_status || '');
      const isUpiVerified = currentPayStatus.includes('Verified');
      const isCod = orderRow.payment_method === 'COD';
      // Only COD orders auto-settle on delivery. Unverified UPI orders keep their pending status until reconciled.
      const nextPaymentStatus = delivered
        ? isCod
          ? 'Paid / Settled'
          : isUpiVerified
            ? currentPayStatus
            : currentPayStatus || 'Awaiting UPI Reference (UTR)'
        : currentPayStatus;

      const stageProgress: Record<string, number> = {
        CONFIRMED: 0.34,
        PACKED: 0.56,
        OUT_FOR_DELIVERY: 0.8,
        DELIVERED: 1,
        CANCELLED: 0,
      };
      const stageCheckpoints: Record<string, string> = {
        CONFIRMED: 'Sai Baba Temple Hub, Kavali (Order Confirmed)',
        PACKED: 'Chilled & Packed at Sai Baba Temple Hub, Kavali',
        OUT_FOR_DELIVERY: 'Dispatched from Sai Baba Temple Hub, Kavali',
        DELIVERED: 'Delivered fresh at doorstep — Kavali',
        CANCELLED: 'Order cancelled',
      };

      const advPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          order_status: nextStatus,
          payment_status: nextPaymentStatus,
          tracking_checkpoint: stageCheckpoints[nextStatus] || String(orderRow.tracking_checkpoint || ''),
          eta_minutes: delivered || nextStatus === 'CANCELLED' ? 0 : orderRow.eta_minutes,
          distance_km: delivered ? 0 : orderRow.distance_km,
          delivery_progress: stageProgress[nextStatus] ?? 0.5,
          updated_at: new Date().toISOString(),
        },
      });
      if (!advPatch.ok) {
        return sendJson(res, 500, { ok: false, error: advPatch.error || 'Could not update order status.' });
      }

      if (delivered && isCod) {
        await sbRequest('payment_transactions', {
          method: 'PATCH',
          query: { order_number: `eq.${orderNumber}` },
          body: { status: 'VERIFIED', verified_at: new Date().toISOString() },
        });
      }

      await sbRequest('order_timeline', {
        method: 'POST',
        body: {
          order_number: orderNumber,
          status: nextStatus,
          note: delivered
            ? 'Delivered fresh — Thanks for shopping! Have a nice day!'
            : stageCheckpoints[nextStatus] || `Updated to ${nextStatus}`,
        },
      });

      await writeAuditLog({
        actorRole: auth.role,
        actorSub: auth.sub,
        action: 'ORDER_STATUS_ADVANCED',
        targetId: orderNumber,
        details: { from: currentStatus, to: nextStatus, paymentStatus: nextPaymentStatus },
      });

      const assignedRider = String(orderRow.rider_name || 'VSR Rider');
      const assignedRiderPhone = String(orderRow.rider_phone || '8143713538');
      let deliveryAlerts: Record<string, unknown> | undefined;

      if (delivered) {
        const [customerAlert, ownerAlert] = await Promise.all([
          dispatchBusinessNotification({
            recipientRole: 'CUSTOMER',
            recipientContact: String(orderRow.customer_phone),
            recipientEmail: String(orderRow.customer_email || ''),
            eventType: 'ORDER_DELIVERED',
            title: `Order ${orderNumber} Delivered!`,
            message: `Hi ${orderRow.customer_name}, your VSR Dairy order ${orderNumber} (Rs.${orderRow.total_inr}) has been delivered by ${assignedRider}! Thanks for shopping! Have a nice day!`,
            templateParams: [
              String(orderRow.customer_name || 'Customer'),
              orderNumber,
              String(orderRow.total_inr),
              assignedRider,
            ],
            smsTemplateVars: {
              var1: orderNumber,
              var2: String(orderRow.total_inr),
            },
          }),
          dispatchBusinessNotification({
            recipientRole: 'OWNER',
            recipientContact: '8143713538',
            eventType: 'OWNER_DELIVERY_ALERT',
            title: `Delivered: ${orderNumber} (Rs.${orderRow.total_inr})`,
            message: `Order ${orderNumber} for ${orderRow.customer_name} (+91 ${orderRow.customer_phone}) was delivered by ${assignedRider}. Payment: ${nextPaymentStatus}.`,
            templateParams: [
              orderNumber,
              String(orderRow.customer_name || 'Customer'),
              String(orderRow.total_inr),
              nextPaymentStatus,
            ],
            smsTemplateVars: {
              var1: orderNumber,
              var2: String(orderRow.total_inr),
            },
          }),
        ]);
        deliveryAlerts = { customer: customerAlert, owner: ownerAlert };
      } else if (nextStatus === 'OUT_FOR_DELIVERY') {
        const customerAlert = await dispatchBusinessNotification({
          recipientRole: 'CUSTOMER',
          recipientContact: String(orderRow.customer_phone),
          recipientEmail: String(orderRow.customer_email || ''),
          eventType: 'ORDER_DISPATCHED',
          title: `Out for Delivery: ${orderNumber}`,
          message: `Hi ${orderRow.customer_name}, your fresh VSR Dairy order ${orderNumber} (Rs.${orderRow.total_inr}) is out for delivery with ${assignedRider} (${assignedRiderPhone}).`,
          templateParams: [
            String(orderRow.customer_name || 'Customer'),
            orderNumber,
            assignedRider,
            assignedRiderPhone,
          ],
          smsTemplateVars: {
            var1: orderNumber,
            var2: assignedRider,
          },
        });
        deliveryAlerts = { customer: customerAlert };
      } else if (nextStatus === 'CONFIRMED') {
        const customerAlert = await dispatchBusinessNotification({
          recipientRole: 'CUSTOMER',
          recipientContact: String(orderRow.customer_phone),
          recipientEmail: String(orderRow.customer_email || ''),
          eventType: 'ORDER_CONFIRMED',
          title: `Order Confirmed: ${orderNumber}`,
          message: `Hi ${orderRow.customer_name}, CH. Harish confirmed your VSR Dairy order ${orderNumber} (Rs.${orderRow.total_inr}) for Kavali delivery.`,
          templateParams: [
            String(orderRow.customer_name || 'Customer'),
            orderNumber,
            String(orderRow.total_inr),
          ],
          smsTemplateVars: {
            var1: orderNumber,
            var2: String(orderRow.total_inr),
          },
        });
        deliveryAlerts = { customer: customerAlert };
      } else if (nextStatus === 'CANCELLED') {
        const customerAlert = await dispatchBusinessNotification({
          recipientRole: 'CUSTOMER',
          recipientContact: String(orderRow.customer_phone),
          recipientEmail: String(orderRow.customer_email || ''),
          eventType: 'ORDER_CANCELLED',
          title: `Order Cancelled: ${orderNumber}`,
          message: `Hi ${orderRow.customer_name}, your VSR Dairy order ${orderNumber} (Rs.${orderRow.total_inr}) has been cancelled. For help call +91 81437 13538.`,
        });
        deliveryAlerts = { customer: customerAlert };
      }

      return sendJson(res, 200, {
        ok: true,
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        paymentUnverifiedWarning: delivered && !isCod && !isUpiVerified,
        deliveryAlerts,
      });
    }

    if (action === 'resend_delivery_alert') {
      const assignedRider = String(orderRow.rider_name || 'VSR Rider');
      const isOrderDelivered = currentStatus === 'DELIVERED';
      const [customerAlert, ownerAlert] = await Promise.all([
        dispatchBusinessNotification({
          recipientRole: 'CUSTOMER',
          recipientContact: String(orderRow.customer_phone),
          recipientEmail: String(orderRow.customer_email || ''),
          eventType: isOrderDelivered ? 'ORDER_DELIVERED' : 'ORDER_STATUS_UPDATE',
          title: isOrderDelivered
            ? `Order ${orderNumber} Delivered!`
            : `Order ${orderNumber} Update: ${currentStatus}`,
          message: isOrderDelivered
            ? `Hi ${orderRow.customer_name}, your VSR Dairy order ${orderNumber} (Rs.${orderRow.total_inr}) has been delivered by ${assignedRider}! Thanks for shopping! Have a nice day!`
            : `Hi ${orderRow.customer_name}, your VSR Dairy order ${orderNumber} is currently ${currentStatus.replace(/_/g, ' ')}. Rider: ${assignedRider}.`,
          templateParams: [
            String(orderRow.customer_name || 'Customer'),
            orderNumber,
            String(orderRow.total_inr),
            assignedRider,
          ],
          smsTemplateVars: {
            var1: orderNumber,
            var2: String(orderRow.total_inr),
          },
        }),
        dispatchBusinessNotification({
          recipientRole: 'OWNER',
          recipientContact: '8143713538',
          eventType: 'OWNER_DELIVERY_ALERT',
          title: `Status Alert: ${orderNumber} (${currentStatus})`,
          message: `Order ${orderNumber} for ${orderRow.customer_name} (+91 ${orderRow.customer_phone}) is ${currentStatus}. Rider: ${assignedRider}. Payment: ${orderRow.payment_status}.`,
        }),
      ]);
      return sendJson(res, 200, {
        ok: true,
        deliveryAlerts: { customer: customerAlert, owner: ownerAlert },
      });
    }

    if (action === 'decide_refund') {
      const decision = sanitizeText(body.decision, 20);
      const adminNote = sanitizeText(body.adminNote, 200);
      if (!['APPROVED', 'PROCESSED', 'REJECTED'].includes(decision)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid refund decision.' });
      }
      if (orderRow.refund_status === 'PROCESSED' || orderRow.refund_status === 'REJECTED') {
        return sendJson(res, 409, { ok: false, error: 'Refund decision already finalized for this order.' });
      }
      const orderRefundPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          refund_status: decision,
          payment_status: decision === 'PROCESSED' ? 'Refunded' : orderRow.payment_status,
          updated_at: new Date().toISOString(),
        },
      });
      if (!orderRefundPatch.ok) {
        return sendJson(res, 500, { ok: false, error: orderRefundPatch.error || 'Could not update refund status.' });
      }
      const reqRefundPatch = await sbRequest('refund_requests', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: { status: decision, admin_note: adminNote, updated_at: new Date().toISOString() },
      });
      if (!reqRefundPatch.ok) {
        return sendJson(res, 500, { ok: false, error: reqRefundPatch.error || 'Could not update refund ledger.' });
      }
      if (decision === 'PROCESSED') {
        await sbRequest('payment_transactions', {
          method: 'PATCH',
          query: { order_number: `eq.${orderNumber}` },
          body: { status: 'REFUNDED' },
        });
      }
      await writeAuditLog({
        actorRole: auth.role,
        actorSub: auth.sub,
        action: 'REFUND_DECIDED',
        targetId: orderNumber,
        details: { decision, adminNote },
      });
      await dispatchBusinessNotification({
        recipientRole: 'CUSTOMER',
        recipientContact: String(orderRow.customer_phone),
        recipientEmail: String(orderRow.customer_email || ''),
        eventType: 'REFUND_UPDATE',
        title: `Refund Update for ${orderNumber}: ${decision}`,
        message: `Your refund request for ${orderNumber} (Rs.${orderRow.total_inr}) is now marked ${decision}. ${adminNote}`,
      });
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 400, { ok: false, error: 'Unsupported order update action.' });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
