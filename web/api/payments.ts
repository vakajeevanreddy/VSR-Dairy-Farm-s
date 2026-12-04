import type { IncomingMessage, ServerResponse } from 'node:http';
import { dispatchBusinessNotification } from './_lib/notifications';
import {
  applyApiHeaders,
  checkRateLimit,
  getClientIp,
  isValidSafeId,
  isValidUtr,
  normalizeIndianPhone,
  readJsonBody,
  sanitizeText,
  sendJson,
  sendRateLimitExceeded,
  verifyBearerToken,
  verifyWebhookSignature,
} from './_lib/security';
import { getSupabaseConfig, sbRequest, writeAuditLog } from './_lib/supabase';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (applyApiHeaders(req, res, { allowExternalSignedWebhook: req.method === 'PUT' })) return;
  const db = getSupabaseConfig();
  if (!db.configured) {
    return sendJson(res, 503, { ok: false, error: 'Database not configured' });
  }

  // Signed Webhook Reconciliation Endpoint (PUT)
  if (req.method === 'PUT') {
    let raw = '';
    let body: Record<string, unknown>;
    try {
      ({ data: body, raw } = await readJsonBody(req));
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON payload' });
    }

    const sig = String(req.headers['x-vsr-signature'] || '');
    if (!verifyWebhookSignature(raw, sig)) {
      return sendJson(res, 401, { ok: false, error: 'Invalid webhook signature' });
    }

    const orderNumber = sanitizeText(body.orderNumber, 40);
    const utrNumber = sanitizeText(body.utrNumber, 30).toUpperCase();
    const status = body.status === 'FAILED' ? 'FAILED' : 'VERIFIED';

    if (!orderNumber || !isValidSafeId(orderNumber)) {
      return sendJson(res, 400, { ok: false, error: 'Valid order number required in webhook payload' });
    }
    if (utrNumber && !isValidUtr(utrNumber)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid UTR format in webhook payload' });
    }

    const [orderRes, txRes] = await Promise.all([
      sbRequest<Array<{ order_number: string; total_inr: number }>>('orders', {
        query: { select: 'order_number,total_inr', order_number: `eq.${orderNumber}`, limit: '1' },
      }),
      sbRequest<Array<{ status: string; utr_number?: string | null }>>('payment_transactions', {
        query: { select: 'status,utr_number', order_number: `eq.${orderNumber}`, limit: '1' },
      }),
    ]);

    const order = orderRes.data?.[0];
    if (!order) {
      return sendJson(res, 404, { ok: false, error: 'Order not found for webhook.' });
    }
    const existingTx = txRes.data?.[0];
    if (existingTx?.status === 'REFUNDED') {
      return sendJson(res, 409, { ok: false, error: 'Refunded payment cannot be re-verified.' });
    }

    if (body.amountInr !== undefined) {
      const amountInr = Math.round(Number(body.amountInr));
      if (!Number.isFinite(amountInr) || amountInr !== Number(order.total_inr)) {
        return sendJson(res, 400, { ok: false, error: 'Webhook amount does not match order total.' });
      }
    }

    if (utrNumber) {
      const dupUtr = await sbRequest<Array<{ order_number: string }>>('payment_transactions', {
        query: { select: 'order_number', utr_number: `eq.${utrNumber}`, limit: '1' },
      });
      if (dupUtr.ok && dupUtr.data && dupUtr.data.length > 0 && dupUtr.data[0].order_number !== orderNumber) {
        return sendJson(res, 409, { ok: false, error: `UTR ${utrNumber} belongs to another order.` });
      }
    }

    const txPatch = await sbRequest('payment_transactions', {
      method: 'PATCH',
      query: { order_number: `eq.${orderNumber}` },
      body: {
        status,
        utr_number: utrNumber || undefined,
        signature_verified: true,
        failure_reason: '',
        verified_at: status === 'VERIFIED' ? new Date().toISOString() : null,
      },
    });
    if (!txPatch.ok) {
      return sendJson(res, txPatch.status === 409 ? 409 : 500, {
        ok: false,
        error: txPatch.error || 'Failed to update webhook transaction.',
      });
    }
    const ordPatch = await sbRequest('orders', {
      method: 'PATCH',
      query: { order_number: `eq.${orderNumber}` },
      body: {
        payment_status:
          status === 'VERIFIED'
            ? utrNumber
              ? `Paid via UPI (Verified • ${utrNumber})`
              : 'Paid via UPI (Verified)'
            : 'Payment Failed (Retry Required)',
        updated_at: new Date().toISOString(),
      },
    });
    if (!ordPatch.ok) {
      return sendJson(res, 500, {
        ok: false,
        error: ordPatch.error || 'Failed to reconcile order payment status.',
      });
    }

    await writeAuditLog({
      actorRole: 'WEBHOOK',
      actorSub: 'signed_webhook',
      action: 'WEBHOOK_PAYMENT_RECONCILED',
      targetId: orderNumber,
      details: { status, utrNumber },
    });

    return sendJson(res, 200, { ok: true, signatureVerified: true, status });
  }

  const auth = verifyBearerToken(req);
  if (!auth) {
    return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
  }

  if (req.method === 'GET') {
    const query: Record<string, string> = {
      select: '*',
      order: 'created_at.desc',
      limit: '150',
    };
    if (auth.role !== 'ADMIN') {
      query.customer_phone = `eq.${normalizeIndianPhone(auth.sub)}`;
    }
    const txRes = await sbRequest<unknown[]>('payment_transactions', { query });
    if (!txRes.ok) {
      return sendJson(res, 500, { ok: false, error: txRes.error || 'Could not load payment ledger.' });
    }
    return sendJson(res, 200, { ok: true, transactions: txRes.data ?? [] });
  }

  if (req.method === 'POST') {
    const rate = checkRateLimit(`payments:post:${auth.sub}:${getClientIp(req)}`, 12, 10 * 60_000);
    if (!rate.allowed) {
      return sendRateLimitExceeded(res, rate.retryAfterSeconds);
    }

    let body: Record<string, unknown>;
    try {
      ({ data: body } = await readJsonBody(req));
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }

    const orderNumber = sanitizeText(body.orderNumber, 40);
    const action = sanitizeText(body.action, 40);
    const utrNumber = sanitizeText(body.utrNumber, 30).toUpperCase();
    const customerPhone = normalizeIndianPhone(auth.sub);

    if (!orderNumber || !isValidSafeId(orderNumber)) {
      return sendJson(res, 400, { ok: false, error: 'Valid order number is required.' });
    }

    const [orderRes, txRes] = await Promise.all([
      sbRequest<Array<Record<string, unknown>>>('orders', {
        query: { select: '*', order_number: `eq.${orderNumber}`, limit: '1' },
      }),
      sbRequest<Array<{ status: string; utr_number?: string | null }>>('payment_transactions', {
        query: { select: 'status,utr_number', order_number: `eq.${orderNumber}`, limit: '1' },
      }),
    ]);

    const order = orderRes.data?.[0];
    if (!order) return sendJson(res, 404, { ok: false, error: 'Order not found.' });
    if (auth.role !== 'ADMIN' && String(order.customer_phone) !== customerPhone) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden payment update.' });
    }

    const tx = txRes.data?.[0];
    if (tx?.status === 'REFUNDED' || order.order_status === 'CANCELLED') {
      return sendJson(res, 409, {
        ok: false,
        error: 'Payment cannot be updated for cancelled or refunded orders.',
      });
    }

    if (action === 'mark_failed') {
      if (tx?.status === 'VERIFIED') {
        return sendJson(res, 409, { ok: false, error: 'Verified payment cannot be marked failed.' });
      }
      const reason = sanitizeText(body.failureReason, 160) || 'UPI payment declined or timed out';
      const txPatch = await sbRequest('payment_transactions', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: { status: 'FAILED', failure_reason: reason, signature_verified: false, verified_at: null },
      });
      if (!txPatch.ok) {
        return sendJson(res, 500, { ok: false, error: txPatch.error || 'Could not update payment status.' });
      }
      const ordPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: { payment_status: 'Payment Failed (Retry Required)', updated_at: new Date().toISOString() },
      });
      if (!ordPatch.ok) {
        return sendJson(res, 500, { ok: false, error: ordPatch.error || 'Could not update order payment status.' });
      }
      return sendJson(res, 200, { ok: true, status: 'FAILED' });
    }

    if (action === 'switch_to_cod') {
      if (tx?.status === 'VERIFIED') {
        return sendJson(res, 409, { ok: false, error: 'Already verified UPI payment cannot be switched to COD.' });
      }
      if (order.order_status === 'DELIVERED') {
        return sendJson(res, 409, { ok: false, error: 'Delivered order payment method cannot be switched by customer.' });
      }
      const txPatch = await sbRequest('payment_transactions', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          method: 'COD',
          status: 'PENDING',
          utr_number: null,
          failure_reason: '',
          signature_verified: false,
          verified_at: null,
        },
      });
      if (!txPatch.ok) {
        return sendJson(res, 500, { ok: false, error: txPatch.error || 'Could not switch payment to COD.' });
      }
      const ordPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          payment_method: 'COD',
          payment_status: 'Pay on Delivery (Cash / UPI QR)',
          updated_at: new Date().toISOString(),
        },
      });
      if (!ordPatch.ok) {
        return sendJson(res, 500, { ok: false, error: ordPatch.error || 'Could not update order to COD.' });
      }
      await sbRequest('order_timeline', {
        method: 'POST',
        body: {
          order_number: orderNumber,
          status: String(order.order_status || 'PLACED'),
          note: 'Payment method switched to Cash on Delivery (COD)',
        },
      });
      await dispatchBusinessNotification({
        recipientRole: 'OWNER',
        recipientContact: '8143713538',
        eventType: 'PAYMENT_SWITCHED_COD',
        title: `Order ${orderNumber} Switched to COD`,
        message: `Collect Rs.${order.total_inr} on delivery (Cash / Rider UPI QR) for ${orderNumber}.`,
      });
      return sendJson(res, 200, { ok: true, method: 'COD', status: 'PENDING' });
    }

    // Customer submitting or updating UPI reference -> UTR_SUBMITTED (pending owner / webhook verification)
    if (action === 'verify_upi_utr' || action === 'submit_upi_utr') {
      if (tx?.status === 'VERIFIED') {
        return sendJson(res, 409, { ok: false, error: 'Payment is already verified for this order.' });
      }
      if (!isValidUtr(utrNumber)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Enter a valid 10–22 character UPI Reference / UTR ID.',
        });
      }

      // Prevent duplicate UTR reuse across distinct orders
      const existingUtr = await sbRequest<Array<{ order_number: string }>>('payment_transactions', {
        query: { select: 'order_number', utr_number: `eq.${utrNumber}`, limit: '1' },
      });
      if (
        existingUtr.ok &&
        existingUtr.data &&
        existingUtr.data.length > 0 &&
        existingUtr.data[0].order_number !== orderNumber
      ) {
        return sendJson(res, 409, {
          ok: false,
          error: `UTR ${utrNumber} is already linked to another order (${existingUtr.data[0].order_number}).`,
        });
      }

      const txPatch = await sbRequest('payment_transactions', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          method: 'UPI',
          utr_number: utrNumber,
          status: 'UTR_SUBMITTED',
          signature_verified: false,
          failure_reason: '',
          verified_at: null,
        },
      });
      if (!txPatch.ok) {
        const statusCode = txPatch.status === 409 ? 409 : 500;
        return sendJson(res, statusCode, {
          ok: false,
          error:
            statusCode === 409
              ? `UTR ${utrNumber} is already linked to another order.`
              : txPatch.error || 'Could not record UPI reference.',
        });
      }
      const ordPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          payment_method: 'UPI',
          payment_status: `UTR Submitted (${utrNumber} • Awaiting Check)`,
          updated_at: new Date().toISOString(),
        },
      });
      if (!ordPatch.ok) {
        return sendJson(res, 500, { ok: false, error: ordPatch.error || 'Could not update order payment status.' });
      }

      await dispatchBusinessNotification({
        recipientRole: 'OWNER',
        recipientContact: '8143713538',
        eventType: 'PAYMENT_UTR_SUBMITTED',
        title: `UPI UTR Submitted: ${orderNumber}`,
        message: `Customer submitted UTR ${utrNumber} for Rs.${order.total_inr} (${orderNumber}). Confirm credit in Owner Console.`,
      });

      return sendJson(res, 200, { ok: true, status: 'UTR_SUBMITTED', utrNumber, signatureVerified: false });
    }

    // Owner / Admin reconciles bank credit and marks payment VERIFIED (works for PENDING, FAILED, or UTR_SUBMITTED)
    if (action === 'admin_verify_upi') {
      if (auth.role !== 'ADMIN') {
        return sendJson(res, 403, { ok: false, error: 'Admin authorization required to verify UPI credit.' });
      }
      const effectiveUtr = utrNumber || String(tx?.utr_number || '').trim().toUpperCase();
      if (!isValidUtr(effectiveUtr)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'A valid 10–22 character UTR number is required before marking UPI paid.',
        });
      }

      const existingUtr = await sbRequest<Array<{ order_number: string }>>('payment_transactions', {
        query: { select: 'order_number', utr_number: `eq.${effectiveUtr}`, limit: '1' },
      });
      if (
        existingUtr.ok &&
        existingUtr.data &&
        existingUtr.data.length > 0 &&
        existingUtr.data[0].order_number !== orderNumber
      ) {
        return sendJson(res, 409, {
          ok: false,
          error: `UTR ${effectiveUtr} belongs to another order (${existingUtr.data[0].order_number}).`,
        });
      }

      const txPatch = await sbRequest('payment_transactions', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          method: 'UPI',
          utr_number: effectiveUtr,
          status: 'VERIFIED',
          signature_verified: true,
          failure_reason: '',
          verified_at: new Date().toISOString(),
        },
      });
      if (!txPatch.ok) {
        const statusCode = txPatch.status === 409 ? 409 : 500;
        return sendJson(res, statusCode, {
          ok: false,
          error:
            statusCode === 409
              ? `UTR ${effectiveUtr} belongs to another order.`
              : txPatch.error || 'Could not confirm UPI payment.',
        });
      }
      const ordPatch = await sbRequest('orders', {
        method: 'PATCH',
        query: { order_number: `eq.${orderNumber}` },
        body: {
          payment_method: 'UPI',
          payment_status: `Paid via UPI (Verified • ${effectiveUtr})`,
          updated_at: new Date().toISOString(),
        },
      });
      if (!ordPatch.ok) {
        return sendJson(res, 500, { ok: false, error: ordPatch.error || 'Could not update order payment record.' });
      }

      await writeAuditLog({
        actorRole: auth.role,
        actorSub: auth.sub,
        action: 'ADMIN_PAYMENT_VERIFIED',
        targetId: orderNumber,
        details: { utrNumber: effectiveUtr, amountInr: order.total_inr },
      });

      await Promise.all([
        dispatchBusinessNotification({
          recipientRole: 'CUSTOMER',
          recipientContact: String(order.customer_phone),
          recipientEmail: String(order.customer_email || ''),
          eventType: 'PAYMENT_VERIFIED',
          title: `Payment Verified: ${orderNumber}`,
          message: `Your UPI payment of Rs.${order.total_inr} (UTR ${effectiveUtr}) for order ${orderNumber} has been verified.`,
        }),
        dispatchBusinessNotification({
          recipientRole: 'OWNER',
          recipientContact: '8143713538',
          eventType: 'PAYMENT_VERIFIED',
          title: `UPI Payment Confirmed: ${orderNumber}`,
          message: `Rs.${order.total_inr} confirmed for ${orderNumber} (UTR ${effectiveUtr}).`,
        }),
      ]);

      return sendJson(res, 200, { ok: true, status: 'VERIFIED', utrNumber: effectiveUtr, signatureVerified: true });
    }

    return sendJson(res, 400, { ok: false, error: 'Unsupported payment action.' });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
