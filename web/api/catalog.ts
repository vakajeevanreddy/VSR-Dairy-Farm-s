import type { IncomingMessage, ServerResponse } from 'node:http';
import { evaluateServerCoupon, findServerZone } from './_lib/kavaliPricing';
import { dispatchBusinessNotification } from './_lib/notifications';
import {
  applyApiHeaders,
  checkRateLimit,
  getClientIp,
  isValidPinCode,
  isValidSafeId,
  normalizeIndianPhone,
  readJsonBody,
  sanitizeText,
  sendJson,
  sendRateLimitExceeded,
  verifyBearerToken,
} from './_lib/security';
import { getSupabaseConfig, sbRequest, writeAuditLog } from './_lib/supabase';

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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (applyApiHeaders(req, res)) return;
  const db = getSupabaseConfig();
  if (!db.configured) {
    return sendJson(res, 503, { ok: false, error: 'Database not configured' });
  }

  if (req.method === 'GET') {
    const [productsRes, reviewsRes] = await Promise.all([
      sbRequest<unknown[]>('products', {
        query: { select: '*', order: 'id.asc' },
      }),
      sbRequest<unknown[]>('product_reviews', {
        query: { select: '*', order: 'created_at.desc', limit: '100' },
      }),
    ]);

    if (!productsRes.ok) {
      return sendJson(res, 500, { ok: false, error: productsRes.error || 'Failed to load catalog' });
    }

    return sendJson(res, 200, {
      ok: true,
      products: productsRes.data ?? [],
      reviews: reviewsRes.ok ? reviewsRes.data ?? [] : [],
    });
  }

  let body: Record<string, unknown>;
  try {
    ({ data: body } = await readJsonBody(req));
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
  }

  // Server-authoritative cart pricing, stock check & delivery quote (PUT)
  if (req.method === 'PUT') {
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const pinCode = sanitizeText(body.pinCode, 6);
    const locality = sanitizeText(body.locality, 140);
    const couponCode = sanitizeText(body.couponCode, 30);

    if (rawItems.length > 30) {
      return sendJson(res, 400, { ok: false, error: 'Too many cart items in single quote.' });
    }
    if (pinCode && !isValidPinCode(pinCode)) {
      return sendJson(res, 400, { ok: false, error: 'PIN code must be 6 digits.' });
    }

    const productsRes = await sbRequest<DbProduct[]>('products', { query: { select: '*' } });
    if (!productsRes.ok || !productsRes.data) {
      return sendJson(res, 503, { ok: false, error: 'Could not verify live catalog pricing.' });
    }
    const catalog = productsRes.data;

    const mergedLines = new Map<
      string,
      { productId: string; variantType: 'HALF' | 'FULL'; quantity: number }
    >();
    const totalPerProduct = new Map<string, number>();

    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const productId = sanitizeText(obj.productId, 80);
      if (!isValidSafeId(productId)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid product ID in cart.' });
      }
      const variantType: 'HALF' | 'FULL' = obj.variantType === 'HALF' ? 'HALF' : 'FULL';
      const qty = Math.max(1, Math.min(50, Math.round(Number(obj.quantity || 1))));
      const key = `${productId}:${variantType}`;
      const existing = mergedLines.get(key);
      if (existing) {
        existing.quantity = Math.min(50, existing.quantity + qty);
      } else {
        mergedLines.set(key, { productId, variantType, quantity: qty });
      }
      totalPerProduct.set(productId, (totalPerProduct.get(productId) || 0) + qty);
    }

    const quotedItems: Array<{
      productId: string;
      productName: string;
      variantType: 'HALF' | 'FULL';
      variantLabel: string;
      unitPriceInr: number;
      quantity: number;
      lineTotalInr: number;
      inStock: boolean;
      availableStock: number;
    }> = [];
    const stockWarnings: string[] = [];
    const warnedProducts = new Set<string>();

    for (const line of mergedLines.values()) {
      const prod = catalog.find((p) => p.id === line.productId);
      if (!prod) {
        return sendJson(res, 400, { ok: false, error: `Unknown product ${line.productId}` });
      }
      const neededTotal = totalPerProduct.get(prod.id) || line.quantity;
      const inStock = prod.is_available && prod.stock_qty >= neededTotal;
      if (!inStock && !warnedProducts.has(prod.id)) {
        warnedProducts.add(prod.id);
        stockWarnings.push(`${prod.name}: requested ${neededTotal}, available ${prod.stock_qty}`);
      }
      const unitPrice = line.variantType === 'HALF' ? prod.half_price_inr : prod.full_price_inr;
      const variantLabel = line.variantType === 'HALF' ? prod.half_label : prod.full_label;
      quotedItems.push({
        productId: prod.id,
        productName: prod.name,
        variantType: line.variantType,
        variantLabel,
        unitPriceInr: unitPrice,
        quantity: line.quantity,
        lineTotalInr: unitPrice * line.quantity,
        inStock,
        availableStock: prod.stock_qty,
      });
    }

    const subtotalInr = quotedItems.reduce((sum, item) => sum + item.lineTotalInr, 0);
    const coupon = evaluateServerCoupon(couponCode, subtotalInr);
    const discounted = Math.max(0, subtotalInr - coupon.discountInr);
    const zone = pinCode ? findServerZone(pinCode, locality) : null;
    const deliveryFeeInr =
      !zone || subtotalInr === 0 || zone.freeAboveInr === 0 || discounted >= zone.freeAboveInr
        ? 0
        : zone.baseFeeInr;
    const totalInr = discounted + deliveryFeeInr;

    return sendJson(res, 200, {
      ok: true,
      items: quotedItems,
      subtotalInr,
      couponCode: coupon.code,
      discountInr: coupon.discountInr,
      deliveryFeeInr,
      totalInr,
      zone,
      stockWarnings,
    });
  }

  if (req.method === 'POST') {
    const auth = verifyBearerToken(req);
    if (!auth) {
      return sendJson(res, 401, { ok: false, error: 'Sign in with mobile OTP to submit a product review.' });
    }
    const reviewLimit = checkRateLimit(`catalog:review:${auth.sub}:${getClientIp(req)}`, 10, 10 * 60_000);
    if (!reviewLimit.allowed) {
      return sendRateLimitExceeded(res, reviewLimit.retryAfterSeconds);
    }

    const productId = sanitizeText(body.productId, 80);
    const customerName = sanitizeText(body.customerName, 80) || 'Verified Customer';
    const title = sanitizeText(body.title, 100);
    const comment = sanitizeText(body.comment, 600);
    const rating = Number(body.rating);
    const customerPhone = normalizeIndianPhone(auth.sub);

    if (!isValidSafeId(productId) || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return sendJson(res, 400, { ok: false, error: 'Provide valid product ID, rating (1-5), and review comment.' });
    }

    const prodCheck = await sbRequest<Array<{ id: string }>>('products', {
      query: { select: 'id', id: `eq.${productId}`, limit: '1' },
    });
    if (!prodCheck.ok || !prodCheck.data || prodCheck.data.length === 0) {
      return sendJson(res, 404, { ok: false, error: 'Product not found.' });
    }

    // Check if customer previously purchased this product
    const ordersRes = await sbRequest<Array<{ order_number: string }>>('orders', {
      query: { select: 'order_number', customer_phone: `eq.${customerPhone}`, limit: '20' },
    });
    let verifiedPurchase = false;
    if (ordersRes.ok && ordersRes.data && ordersRes.data.length > 0) {
      const orderNums = ordersRes.data.map((o) => o.order_number).filter((n) => isValidSafeId(n));
      if (orderNums.length > 0) {
        const itemRes = await sbRequest<Array<{ id: string }>>('order_items', {
          query: {
            select: 'id',
            product_id: `eq.${productId}`,
            order_number: `in.(${orderNums.join(',')})`,
            limit: '1',
          },
        });
        verifiedPurchase = Boolean(itemRes.ok && itemRes.data && itemRes.data.length > 0);
      }
    }

    const inserted = await sbRequest<unknown[]>('product_reviews', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        product_id: productId,
        customer_phone: customerPhone,
        customer_name: customerName,
        rating,
        title,
        comment,
        verified_purchase: verifiedPurchase,
      },
    });
    if (!inserted.ok) {
      return sendJson(res, 500, { ok: false, error: inserted.error || 'Could not save review.' });
    }
    return sendJson(res, 201, { ok: true, review: inserted.data?.[0] ?? null });
  }

  if (req.method === 'PATCH') {
    const auth = verifyBearerToken(req);
    if (!auth) {
      return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
    }
    if (auth.role !== 'ADMIN') {
      return sendJson(res, 403, { ok: false, error: 'Admin authorization required.' });
    }

    const productId = sanitizeText(body.productId, 80);
    const halfRaw = Number(body.halfPriceInr);
    const fullRaw = Number(body.fullPriceInr);
    const stockRaw = Number(body.stockQty);
    const thresholdRaw = Number(body.lowStockThreshold ?? 10);

    if (
      !isValidSafeId(productId) ||
      !Number.isFinite(halfRaw) ||
      !Number.isFinite(fullRaw) ||
      !Number.isFinite(stockRaw) ||
      halfRaw <= 0 ||
      fullRaw <= 0 ||
      stockRaw < 0
    ) {
      return sendJson(res, 400, { ok: false, error: 'Invalid product update payload.' });
    }

    const halfPriceInr = Math.max(1, Math.round(halfRaw));
    const fullPriceInr = Math.max(1, Math.round(fullRaw));
    const stockQty = Math.max(0, Math.round(stockRaw));
    const lowStockThreshold = Math.max(1, Math.round(Number.isFinite(thresholdRaw) ? thresholdRaw : 10));
    const isAvailable = Boolean(body.isAvailable);

    const updated = await sbRequest<Array<{ id: string; name: string; stock_qty: number }>>('products', {
      method: 'PATCH',
      query: { id: `eq.${productId}` },
      prefer: 'return=representation',
      body: {
        half_price_inr: halfPriceInr,
        full_price_inr: fullPriceInr,
        stock_qty: stockQty,
        low_stock_threshold: lowStockThreshold,
        is_available: isAvailable,
        updated_at: new Date().toISOString(),
      },
    });

    if (!updated.ok || !updated.data || updated.data.length === 0) {
      return sendJson(res, 404, { ok: false, error: 'Product not found.' });
    }

    await writeAuditLog({
      actorRole: auth.role,
      actorSub: auth.sub,
      action: 'ADMIN_PRODUCT_UPDATED',
      targetId: productId,
      details: { halfPriceInr, fullPriceInr, stockQty, isAvailable },
    });

    if (stockQty <= lowStockThreshold) {
      await dispatchBusinessNotification({
        recipientRole: 'OWNER',
        recipientContact: '8143713538',
        eventType: 'LOW_STOCK_ALERT',
        title: `Low Stock Alert: ${updated.data[0].name}`,
        message: `${updated.data[0].name} batch stock is at ${stockQty} packs (threshold ${lowStockThreshold}). Restock at Kavali hub.`,
      });
    }

    return sendJson(res, 200, { ok: true, product: updated.data[0] });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
