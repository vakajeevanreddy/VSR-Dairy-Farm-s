import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { findServerZone } from './_lib/kavaliPricing';
import { dispatchBusinessNotification } from './_lib/notifications';
import {
  applyApiHeaders,
  checkRateLimit,
  getClientIp,
  isValidIsoDate,
  isValidPinCode,
  isValidSafeId,
  isValidUuid,
  normalizeIndianPhone,
  readJsonBody,
  sanitizeText,
  sendJson,
  sendRateLimitExceeded,
  verifyBearerToken,
} from './_lib/security';
import { getSupabaseConfig, sbRequest } from './_lib/supabase';

interface DbProduct {
  id: string;
  name: string;
  half_label: string;
  half_price_inr: number;
  full_label: string;
  full_price_inr: number;
  is_available: boolean;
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
    const query: Record<string, string> = { select: '*', order: 'created_at.desc', limit: '100' };
    if (auth.role !== 'ADMIN') {
      query.customer_phone = `eq.${normalizeIndianPhone(auth.sub)}`;
    }
    const subRes = await sbRequest<unknown[]>('subscriptions', { query });
    if (!subRes.ok) {
      return sendJson(res, 500, { ok: false, error: subRes.error || 'Could not load subscriptions.' });
    }
    return sendJson(res, 200, { ok: true, subscriptions: subRes.data ?? [] });
  }

  let body: Record<string, unknown>;
  try {
    ({ data: body } = await readJsonBody(req));
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
  }

  const customerPhone = normalizeIndianPhone(auth.sub);

  if (req.method === 'POST') {
    const rate = checkRateLimit(`subs:create:${customerPhone}:${getClientIp(req)}`, 10, 10 * 60_000);
    if (!rate.allowed) {
      return sendRateLimitExceeded(res, rate.retryAfterSeconds);
    }

    const productId = sanitizeText(body.productId, 80);
    const variantType = body.variantType === 'HALF' ? 'HALF' : 'FULL';
    const quantity = Math.max(1, Math.min(20, Math.round(Number(body.quantity || 1))));
    const frequency = ['DAILY', 'ALTERNATE_DAYS', 'WEEKLY', 'MONTHLY'].includes(String(body.frequency))
      ? String(body.frequency)
      : 'DAILY';
    const slot = body.slot === 'EVENING' ? 'EVENING' : 'MORNING';
    const customerName = sanitizeText(body.customerName, 100);
    const houseNo = sanitizeText(body.houseNo, 60);
    const streetLocality = sanitizeText(body.streetLocality, 140);
    const pinCode = sanitizeText(body.pinCode, 6);
    const startDate = sanitizeText(body.startDate, 20) || new Date().toISOString().slice(0, 10);

    if (
      !isValidSafeId(productId) ||
      !customerName ||
      !houseNo ||
      !isValidPinCode(pinCode) ||
      !isValidIsoDate(startDate)
    ) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Provide valid product ID, Kavali address, 6-digit PIN, and YYYY-MM-DD start date.',
      });
    }

    if (!findServerZone(pinCode, streetLocality)) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Subscriptions deliver across Kavali all areas only (PINs 524201, 524202, 524203, 524142).',
      });
    }

    const prodRes = await sbRequest<DbProduct[]>('products', {
      query: { select: '*', id: `eq.${productId}`, limit: '1' },
    });
    if (!prodRes.ok) {
      return sendJson(res, 503, { ok: false, error: 'Live product catalog unavailable.' });
    }
    const prod = prodRes.data?.[0];
    if (!prod || !prod.is_available) {
      return sendJson(res, 404, { ok: false, error: 'Selected product is unavailable for subscription.' });
    }

    const startDt = new Date(`${startDate}T00:00:00Z`);
    const renewalDays = frequency === 'WEEKLY' ? 7 : 30;
    const renewalDt = new Date(startDt.getTime() + renewalDays * 86400_000);
    const subCode = `SUB-${String(crypto.randomInt(100000, 1000000))}`;

    const unitPrice = variantType === 'HALF' ? prod.half_price_inr : prod.full_price_inr;
    const variantLabel = variantType === 'HALF' ? prod.half_label : prod.full_label;

    const inserted = await sbRequest<unknown[]>('subscriptions', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        subscription_code: subCode,
        customer_phone: customerPhone,
        customer_name: customerName,
        product_id: prod.id,
        product_name: prod.name,
        variant_type: variantType,
        variant_label: variantLabel,
        unit_price_inr: unitPrice,
        quantity,
        frequency,
        slot,
        house_no: houseNo,
        street_locality: streetLocality,
        pin_code: pinCode,
        status: 'ACTIVE',
        start_date: startDate,
        next_delivery_date: startDate,
        next_renewal_date: renewalDt.toISOString().slice(0, 10),
        skipped_dates: [],
        reminder_sent: false,
      },
    });

    if (!inserted.ok) {
      return sendJson(res, 500, { ok: false, error: inserted.error || 'Could not start subscription.' });
    }

    await dispatchBusinessNotification({
      recipientRole: 'CUSTOMER',
      recipientContact: customerPhone,
      eventType: 'SUBSCRIPTION_CREATED',
      title: `Dairy Subscription ${subCode} Active`,
      message: `${prod.name} (${variantLabel} x${quantity}) scheduled ${frequency} (${slot} slot) starting ${startDate}.`,
    });

    return sendJson(res, 201, { ok: true, subscription: inserted.data?.[0] ?? null });
  }

  if (req.method === 'PATCH') {
    const id = sanitizeText(body.id, 60);
    const action = sanitizeText(body.action, 40);
    if (!id || !isValidUuid(id)) {
      return sendJson(res, 400, { ok: false, error: 'Valid subscription ID required.' });
    }

    const existing = await sbRequest<Array<Record<string, unknown>>>('subscriptions', {
      query: { select: '*', id: `eq.${id}`, limit: '1' },
    });
    const sub = existing.data?.[0];
    if (!sub) return sendJson(res, 404, { ok: false, error: 'Subscription not found.' });
    if (auth.role !== 'ADMIN' && String(sub.customer_phone) !== customerPhone) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden' });
    }

    if (sub.status === 'CANCELLED' && action !== 'SEND_RENEWAL_REMINDER') {
      return sendJson(res, 409, { ok: false, error: 'Cancelled subscriptions cannot be modified.' });
    }

    if (action === 'SEND_RENEWAL_REMINDER') {
      const remPatch = await sbRequest('subscriptions', {
        method: 'PATCH',
        query: { id: `eq.${id}` },
        body: { reminder_sent: true, updated_at: new Date().toISOString() },
      });
      if (!remPatch.ok) {
        return sendJson(res, 500, { ok: false, error: remPatch.error || 'Could not update reminder status.' });
      }
      await dispatchBusinessNotification({
        recipientRole: 'CUSTOMER',
        recipientContact: String(sub.customer_phone),
        eventType: 'SUBSCRIPTION_RENEWAL_REMINDER',
        title: `Subscription Renewal Reminder (${sub.subscription_code})`,
        message: `Your VSR ${sub.product_name} (${sub.variant_label}) subscription renews on ${sub.next_renewal_date}.`,
      });
      return sendJson(res, 200, { ok: true });
    }

    const patchBody: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (action === 'PAUSE') patchBody.status = 'PAUSED';
    else if (action === 'RESUME') patchBody.status = 'ACTIVE';
    else if (action === 'CANCEL') patchBody.status = 'CANCELLED';
    else if (action === 'UPDATE_QTY') {
      patchBody.quantity = Math.max(1, Math.min(20, Math.round(Number(body.quantity || 1))));
    } else if (action === 'SKIP_NEXT') {
      const nextDate = String(sub.next_delivery_date);
      const skipped = Array.isArray(sub.skipped_dates) ? [...sub.skipped_dates, nextDate] : [nextDate];
      const dt = new Date(`${nextDate}T00:00:00Z`);
      dt.setUTCDate(dt.getUTCDate() + 1);
      patchBody.skipped_dates = skipped;
      patchBody.next_delivery_date = dt.toISOString().slice(0, 10);
    } else {
      return sendJson(res, 400, { ok: false, error: 'Unsupported subscription action.' });
    }

    const patchRes = await sbRequest('subscriptions', {
      method: 'PATCH',
      query: { id: `eq.${id}` },
      body: patchBody,
    });
    if (!patchRes.ok) {
      return sendJson(res, 500, { ok: false, error: patchRes.error || 'Could not update subscription.' });
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
