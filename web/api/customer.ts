import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { findServerZone } from './_lib/kavaliPricing';
import { dispatchBusinessNotification } from './_lib/notifications';
import {
  applyApiHeaders,
  checkRateLimit,
  getClientIp,
  isValidEmail,
  isValidIndianPhone,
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
import { getSupabaseConfig, sbRequest, writeAuditLog } from './_lib/supabase';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (applyApiHeaders(req, res)) return;
  const db = getSupabaseConfig();
  if (!db.configured) {
    return sendJson(res, 503, { ok: false, error: 'Database not configured' });
  }

  // Public rate-limited customer enquiry creation (before auth gate)
  if (req.method === 'POST') {
    let body: Record<string, unknown>;
    try {
      ({ data: body } = await readJsonBody(req));
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }

    const action = sanitizeText(body.action, 40);
    if (action === 'submit_enquiry') {
      const rate = checkRateLimit(`customer:enquiry:${getClientIp(req)}`, 5, 15 * 60_000);
      if (!rate.allowed) {
        return sendRateLimitExceeded(res, rate.retryAfterSeconds);
      }
      const customerName = sanitizeText(body.customerName, 100);
      const phone = normalizeIndianPhone(body.phone);
      const category = sanitizeText(body.category, 80) || 'General';
      const orderNumber = sanitizeText(body.orderNumber, 40);
      const message = sanitizeText(body.message, 600);

      if (!customerName || !isValidIndianPhone(phone) || !message) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Enter your name, valid 10-digit mobile number, and message.',
        });
      }
      if (orderNumber && !isValidSafeId(orderNumber)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid order number format.' });
      }

      const refCode = `VSR-ENQ-${String(crypto.randomInt(10000, 100000))}`;
      const inserted = await sbRequest<unknown[]>('enquiries', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          reference_code: refCode,
          customer_name: customerName,
          phone,
          category,
          order_number: orderNumber,
          message,
          status: 'Open',
        },
      });
      if (!inserted.ok) {
        return sendJson(res, 500, { ok: false, error: inserted.error || 'Could not save enquiry.' });
      }
      await dispatchBusinessNotification({
        recipientRole: 'OWNER',
        recipientContact: '8143713538',
        eventType: 'CUSTOMER_ENQUIRY',
        title: `New Enquiry ${refCode} (${category})`,
        message: `${customerName} (+91 ${phone}): ${message}`,
      });
      return sendJson(res, 201, { ok: true, enquiry: inserted.data?.[0] ?? null, referenceCode: refCode });
    }

    // Other POST/PATCH actions require auth — pass parsed body downstream
    (req as IncomingMessage & { __parsedBody?: Record<string, unknown> }).__parsedBody = body;
  }

  const auth = verifyBearerToken(req);
  if (!auth) {
    return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
  }

  if (req.method === 'GET') {
    const url = new URL(req.url || '/', 'http://localhost');
    const mode = url.searchParams.get('mode') || 'self';

    if (mode === 'all_customers') {
      if (auth.role !== 'ADMIN') {
        return sendJson(res, 403, { ok: false, error: 'Admin access required.' });
      }
      const [custRes, addrRes, notifsRes, enqRes] = await Promise.all([
        sbRequest<unknown[]>('customers', { query: { select: '*', order: 'updated_at.desc', limit: '200' } }),
        sbRequest<unknown[]>('customer_addresses', { query: { select: '*', limit: '400' } }),
        sbRequest<unknown[]>('notifications_log', { query: { select: '*', order: 'created_at.desc', limit: '100' } }),
        sbRequest<unknown[]>('enquiries', { query: { select: '*', order: 'created_at.desc', limit: '100' } }),
      ]);
      return sendJson(res, 200, {
        ok: true,
        customers: custRes.data ?? [],
        addresses: addrRes.data ?? [],
        notifications: notifsRes.data ?? [],
        enquiries: enqRes.data ?? [],
      });
    }

    const phone = normalizeIndianPhone(auth.sub);
    const [custRes, addrRes, wishRes, notifRes] = await Promise.all([
      sbRequest<unknown[]>('customers', { query: { select: '*', phone: `eq.${phone}`, limit: '1' } }),
      sbRequest<unknown[]>('customer_addresses', {
        query: { select: '*', customer_phone: `eq.${phone}`, order: 'created_at.desc' },
      }),
      sbRequest<unknown[]>('wishlist_items', { query: { select: '*', customer_phone: `eq.${phone}` } }),
      sbRequest<unknown[]>('notifications_log', {
        query: { select: '*', recipient_contact: `eq.${phone}`, order: 'created_at.desc', limit: '50' },
      }),
    ]);

    return sendJson(res, 200, {
      ok: true,
      customer: custRes.data?.[0] ?? null,
      addresses: addrRes.data ?? [],
      wishlist: wishRes.data ?? [],
      notifications: notifRes.data ?? [],
    });
  }

  const cachedBody = (req as IncomingMessage & { __parsedBody?: Record<string, unknown> }).__parsedBody;
  let body: Record<string, unknown>;
  if (cachedBody) {
    body = cachedBody;
  } else {
    try {
      ({ data: body } = await readJsonBody(req));
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
  }

  const phone = normalizeIndianPhone(auth.sub);
  const action = sanitizeText(body.action, 40);

  if (action === 'resolve_enquiry') {
    if (auth.role !== 'ADMIN') {
      return sendJson(res, 403, { ok: false, error: 'Admin access required.' });
    }
    const id = sanitizeText(body.id, 60);
    if (!id || (!isValidUuid(id) && !isValidSafeId(id))) {
      return sendJson(res, 400, { ok: false, error: 'Valid enquiry ID is required.' });
    }
    const queryFilter: Record<string, string> = isValidUuid(id)
      ? { id: `eq.${id}` }
      : { reference_code: `eq.${id}` };
    const updated = await sbRequest<unknown[]>('enquiries', {
      method: 'PATCH',
      query: queryFilter,
      prefer: 'return=representation',
      body: { status: 'Resolved' },
    });
    if (!updated.ok || !updated.data || updated.data.length === 0) {
      return sendJson(res, 404, { ok: false, error: 'Enquiry not found.' });
    }
    await writeAuditLog({
      actorRole: auth.role,
      actorSub: auth.sub,
      action: 'ENQUIRY_RESOLVED',
      targetId: id,
    });
    return sendJson(res, 200, { ok: true });
  }

  if (action === 'update_profile') {
    const fullName = sanitizeText(body.fullName, 100);
    const email = sanitizeText(body.email, 140);
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Enter a valid email address.' });
    }
    const upd = await sbRequest('customers', {
      method: 'PATCH',
      query: { phone: `eq.${phone}` },
      body: { full_name: fullName, email, updated_at: new Date().toISOString() },
    });
    if (!upd.ok) {
      return sendJson(res, 500, { ok: false, error: upd.error || 'Could not update profile.' });
    }
    return sendJson(res, 200, { ok: true });
  }

  if (action === 'save_address') {
    const label = sanitizeText(body.label, 30) || 'Home';
    const recipientName = sanitizeText(body.recipientName, 80);
    const houseNo = sanitizeText(body.houseNo, 60);
    const streetLocality = sanitizeText(body.streetLocality, 140);
    const pinCode = sanitizeText(body.pinCode, 6);
    const landmark = sanitizeText(body.landmark, 120);
    const isDefault = Boolean(body.isDefault);

    if (!recipientName || !houseNo || !streetLocality || !isValidPinCode(pinCode)) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Complete recipient name, house no, locality, and 6-digit PIN.',
      });
    }
    if (!findServerZone(pinCode, streetLocality)) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Addresses must be within Kavali delivery PINs (524201, 524202, 524203, 524142).',
      });
    }

    if (isDefault) {
      await sbRequest('customer_addresses', {
        method: 'PATCH',
        query: { customer_phone: `eq.${phone}` },
        body: { is_default: false },
      });
    }

    const inserted = await sbRequest<unknown[]>('customer_addresses', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        customer_phone: phone,
        label,
        recipient_name: recipientName,
        house_no: houseNo,
        street_locality: streetLocality,
        city: 'Kavali',
        pin_code: pinCode,
        landmark,
        is_default: isDefault,
      },
    });
    if (!inserted.ok) {
      return sendJson(res, 500, { ok: false, error: inserted.error || 'Could not save address.' });
    }
    return sendJson(res, 201, { ok: true, address: inserted.data?.[0] ?? null });
  }

  if (action === 'delete_address') {
    const addressId = sanitizeText(body.addressId, 60);
    if (!addressId || !isValidUuid(addressId)) {
      return sendJson(res, 400, { ok: false, error: 'Valid address UUID required.' });
    }
    const delRes = await sbRequest('customer_addresses', {
      method: 'DELETE',
      query: { id: `eq.${addressId}`, customer_phone: `eq.${phone}` },
    });
    if (!delRes.ok) {
      return sendJson(res, 500, { ok: false, error: delRes.error || 'Could not delete address.' });
    }
    return sendJson(res, 200, { ok: true });
  }

  if (action === 'toggle_wishlist') {
    const productId = sanitizeText(body.productId, 80);
    if (!productId || !isValidSafeId(productId)) {
      return sendJson(res, 400, { ok: false, error: 'Valid product ID required.' });
    }
    const existing = await sbRequest<Array<{ id: string }>>('wishlist_items', {
      query: { select: 'id', customer_phone: `eq.${phone}`, product_id: `eq.${productId}`, limit: '1' },
    });
    if (existing.ok && existing.data && existing.data.length > 0) {
      const del = await sbRequest('wishlist_items', {
        method: 'DELETE',
        query: { id: `eq.${existing.data[0].id}` },
      });
      if (!del.ok) {
        return sendJson(res, 500, { ok: false, error: del.error || 'Could not update wishlist.' });
      }
      return sendJson(res, 200, { ok: true, saved: false });
    }
    const ins = await sbRequest('wishlist_items', {
      method: 'POST',
      body: { customer_phone: phone, product_id: productId },
    });
    if (!ins.ok) {
      return sendJson(res, 500, { ok: false, error: ins.error || 'Could not save wishlist item.' });
    }
    return sendJson(res, 200, { ok: true, saved: true });
  }

  if (action === 'mark_notifications_read') {
    const readRes = await sbRequest('notifications_log', {
      method: 'PATCH',
      query: { recipient_contact: `eq.${phone}` },
      body: { is_read: true },
    });
    if (!readRes.ok) {
      return sendJson(res, 500, { ok: false, error: readRes.error || 'Could not mark alerts read.' });
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 400, { ok: false, error: 'Unsupported customer action' });
}
