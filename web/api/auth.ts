import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  applyApiHeaders,
  checkRateLimit,
  generateCryptographicOtp,
  getClientIp,
  hashPasscode,
  isValidEmail,
  isValidIndianPhone,
  isValidUuid,
  normalizeIndianPhone,
  readJsonBody,
  sanitizeText,
  sendJson,
  sendRateLimitExceeded,
  signOtpChallenge,
  signSessionToken,
  verifyAdminEnvPasscode,
  verifyBearerToken,
  verifyOtpChallengeToken,
  verifyPasscodeHash,
} from './_lib/security';
import { isFirebaseServerConfigured, verifyFirebasePhoneIdToken } from './_lib/firebaseAuth';
import { dispatchBusinessNotification } from './_lib/notifications';
import {
  getConfiguredOtpSmsProviders,
  getConfiguredTransactionalSmsProviders,
  sendOtpSms,
} from './_lib/sms';
import { getSupabaseConfig, sbRequest, writeAuditLog } from './_lib/supabase';

interface AdminConfigRow {
  id: string;
  passcode_hash: string;
  passcode_salt: string;
}

interface OtpChallengeRow {
  id: string;
  phone?: string;
  otp_hash?: string;
  otp_salt?: string;
  attempts: number;
  max_attempts: number;
  consumed_at: string | null;
  expires_at: string;
}

type OtpDeliveryMode =
  | 'SMS_FAST2SMS'
  | 'SMS_TWOFACTOR'
  | 'SMS_MSG91'
  | 'SMS_TWILIO'
  | 'WHATSAPP_CLOUD'
  | 'EMAIL'
  | 'PREVIEW';

interface OtpDispatchResult {
  sent: boolean;
  mode: OtpDeliveryMode;
  channelLabel: string;
  note: string;
}

const globalForOtp = globalThis as unknown as {
  __vsrConsumedChallenges?: Set<string>;
};
if (!globalForOtp.__vsrConsumedChallenges) {
  globalForOtp.__vsrConsumedChallenges = new Set<string>();
}

function markChallengeConsumedLocal(cid: string) {
  const set = globalForOtp.__vsrConsumedChallenges as Set<string>;
  set.add(cid);
  if (set.size > 4000) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }
}

function extractChallengeIdUnsafe(token: string): string | undefined {
  if (!token || !token.includes('.')) return undefined;
  const [encoded] = token.split('.');
  if (!encoded) return undefined;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as { cid?: unknown };
    return typeof parsed.cid === 'string' && isValidUuid(parsed.cid) ? parsed.cid : undefined;
  } catch {
    return undefined;
  }
}

async function extractMetaError(resp: Response): Promise<string> {
  try {
    const text = await resp.text();
    if (!text.trim()) return `HTTP ${resp.status}`;
    const parsed = JSON.parse(text) as { error?: { message?: string } };
    return parsed?.error?.message ? String(parsed.error.message).slice(0, 140) : `HTTP ${resp.status}`;
  } catch {
    return `HTTP ${resp.status}`;
  }
}

async function sendWhatsAppOtp(phoneTenDigits: string, otpCode: string): Promise<{ ok: boolean; reason?: string }> {
  const token = (process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !phoneNumberId) return { ok: false };

  const templateName = (process.env.WHATSAPP_OTP_TEMPLATE_NAME || '').trim();
  const templateLang = (process.env.WHATSAPP_OTP_TEMPLATE_LANG || 'en_US').trim();
  const includeUrlButton = (process.env.WHATSAPP_OTP_TEMPLATE_HAS_BUTTON || '').trim().toLowerCase() === 'true';
  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const timeout = () =>
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(7000)
      : undefined;

  const buildTemplatePayload = (withButton: boolean) => ({
    messaging_product: 'whatsapp',
    to: `91${phoneTenDigits}`,
    type: 'template',
    template: {
      name: templateName,
      language: { code: templateLang },
      components: withButton
        ? [
            { type: 'body', parameters: [{ type: 'text', text: otpCode }] },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [{ type: 'text', text: otpCode }],
            },
          ]
        : [{ type: 'body', parameters: [{ type: 'text', text: otpCode }] }],
    },
  });

  // Meta WhatsApp Cloud API requires an approved Authentication Template for business-initiated OTPs.
  try {
    if (templateName) {
      const firstResp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildTemplatePayload(includeUrlButton)),
        signal: timeout(),
      });
      if (firstResp.ok) return { ok: true };
      const firstErr = await extractMetaError(firstResp);

      // Auto-retry toggling button component on HTTP 400 parameter mismatch
      if (firstResp.status === 400) {
        const retryResp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(buildTemplatePayload(!includeUrlButton)),
          signal: timeout(),
        });
        if (retryResp.ok) return { ok: true };
      }
      return { ok: false, reason: `WhatsApp template: ${firstErr}` };
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: `91${phoneTenDigits}`,
        type: 'text',
        text: {
          body: `VSR Dairy Farms login OTP: ${otpCode}. Valid for 3 minutes. Do not share this code with anyone.`,
        },
      }),
      signal: timeout(),
    });
    if (resp.ok) return { ok: true };
    const errDetail = await extractMetaError(resp);
    return {
      ok: false,
      reason: `WhatsApp: ${errDetail} — set WHATSAPP_OTP_TEMPLATE_NAME for new customers`,
    };
  } catch {
    return { ok: false, reason: 'WhatsApp Cloud network timeout' };
  }
}

async function sendEmailOtp(email: string, phoneTenDigits: string, otpCode: string): Promise<{ ok: boolean; reason?: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.RESEND_FROM_EMAIL || 'VSR Dairy Farms <orders@vsrdairyfarms.in>').trim();
  if (!apiKey || !email) return { ok: false };
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `Your VSR Dairy Farms Login OTP: ${otpCode}`,
        text: `VSR Dairy Farms login OTP for +91 ${phoneTenDigits}: ${otpCode}\n\nValid for 3 minutes. Do not share this code with anyone.\n— VSR Dairy Farms, Sai Baba Temple, Kavali`,
      }),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined,
    });
    if (resp.ok) return { ok: true };
    return { ok: false, reason: `Email OTP HTTP ${resp.status}` };
  } catch {
    return { ok: false, reason: 'Email OTP network timeout' };
  }
}

async function dispatchLiveOtp(
  phoneTenDigits: string,
  otpCode: string,
  email: string,
): Promise<OtpDispatchResult> {
  const smsResult = await sendOtpSms(phoneTenDigits, otpCode);
  if (smsResult.sent && smsResult.mode) {
    return {
      sent: true,
      mode: smsResult.mode,
      channelLabel: smsResult.provider ? `Live SMS (${smsResult.provider})` : 'Live SMS',
      note: `OTP sent via SMS to +91 ${phoneTenDigits}. Valid for 3 minutes.`,
    };
  }
  const failures: string[] = [...smsResult.failures];

  if ((process.env.WHATSAPP_CLOUD_TOKEN || '').trim() && (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()) {
    const r = await sendWhatsAppOtp(phoneTenDigits, otpCode);
    if (r.ok) {
      return {
        sent: true,
        mode: 'WHATSAPP_CLOUD',
        channelLabel: 'WhatsApp',
        note: `OTP sent via WhatsApp to +91 ${phoneTenDigits}. Valid for 3 minutes.`,
      };
    }
    if (r.reason) failures.push(r.reason);
  }

  if (email && (process.env.RESEND_API_KEY || '').trim()) {
    const r = await sendEmailOtp(email, phoneTenDigits, otpCode);
    if (r.ok) {
      return {
        sent: true,
        mode: 'EMAIL',
        channelLabel: 'Email',
        note: `OTP sent to ${email} for +91 ${phoneTenDigits}. Valid for 3 minutes.`,
      };
    }
    if (r.reason) failures.push(r.reason);
  }

  if (failures.length > 0) {
    return {
      sent: false,
      mode: 'PREVIEW',
      channelLabel: 'Preview Fallback',
      note: `Live OTP gateway returned an error (${failures.join('; ')}). Showing temporary on-screen OTP below so you can still sign in.`,
    };
  }

  return {
    sent: false,
    mode: 'PREVIEW',
    channelLabel: 'Preview Mode',
    note: 'Live SMS/WhatsApp OTP gateway is not configured on the server yet. Use the temporary on-screen OTP below (configure FAST2SMS_API_KEY, MSG91, Twilio, or WhatsApp Template in Vercel for live mobile SMS).',
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (applyApiHeaders(req, res)) return;

  const db = getSupabaseConfig();
  const envPassConfigured = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const clientIp = getClientIp(req);

  if (req.method === 'GET') {
    const auth = verifyBearerToken(req);
    let adminClaimed = envPassConfigured;
    if (!adminClaimed && db.configured) {
      const cfg = await sbRequest<AdminConfigRow[]>('app_admin_config', {
        query: { select: 'id', id: 'eq.primary', limit: '1' },
      });
      adminClaimed = Boolean(cfg.ok && cfg.data && cfg.data.length > 0);
    }
    const smsOtpProviders = getConfiguredOtpSmsProviders();
    const transactionalSmsProviders = getConfiguredTransactionalSmsProviders();
    return sendJson(res, 200, {
      ok: true,
      authenticated: Boolean(auth),
      role: auth?.role ?? null,
      sub: auth?.sub ?? null,
      adminConfigured: adminClaimed,
      supabaseConfigured: db.configured,
      firebaseAuthConfigured: isFirebaseServerConfigured(),
      smsOtpConfigured: smsOtpProviders.length > 0,
      smsOtpProviders,
      transactionalSmsConfigured: transactionalSmsProviders.length > 0,
      whatsappConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      whatsappTemplateConfigured: Boolean((process.env.WHATSAPP_OTP_TEMPLATE_NAME || '').trim()),
      emailConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
      razorpayConfigured: Boolean(
        (process.env.RAZORPAY_KEY_ID || '').trim() && (process.env.RAZORPAY_KEY_SECRET || '').trim(),
      ),
      sessionSecretConfigured: Boolean((process.env.SESSION_SIGNING_SECRET || '').trim()),
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  let body: Record<string, unknown>;
  try {
    ({ data: body } = await readJsonBody(req));
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON request body' });
  }

  const action = sanitizeText(body.action, 40);

  if (action === 'customer_login') {
    return sendJson(res, 400, {
      ok: false,
      error: 'Mobile OTP verification is required to sign in.',
    });
  }

  if (action === 'customer_send_otp') {
    const phone = normalizeIndianPhone(body.phone);
    const email = sanitizeText(body.email, 140);
    if (!isValidIndianPhone(phone)) {
      return sendJson(res, 400, { ok: false, error: 'Valid 10-digit Indian mobile required' });
    }
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address or leave it blank.' });
    }

    const ipLimit = checkRateLimit(`auth:send_otp:ip:${clientIp}`, 12, 10 * 60_000);
    if (!ipLimit.allowed) {
      return sendRateLimitExceeded(res, ipLimit.retryAfterSeconds);
    }
    const phoneLimit = checkRateLimit(`auth:send_otp:phone:${phone}`, 5, 10 * 60_000);
    if (!phoneLimit.allowed) {
      return sendRateLimitExceeded(res, phoneLimit.retryAfterSeconds);
    }

    const challengeId = crypto.randomUUID();
    const otpCode = generateCryptographicOtp();
    const signed = signOtpChallenge(challengeId, phone, otpCode, 180);

    if (db.configured) {
      // Supersede any earlier unconsumed OTP challenges for this exact phone number
      await sbRequest('otp_challenges', {
        method: 'PATCH',
        prefer: 'return=minimal',
        query: { phone: `eq.${phone}`, consumed_at: 'is.null' },
        body: { consumed_at: new Date().toISOString() },
      });

      const stored = await sbRequest('otp_challenges', {
        method: 'POST',
        prefer: 'return=minimal',
        body: {
          id: challengeId,
          phone,
          otp_hash: signed.hash,
          otp_salt: signed.salt,
          attempts: 0,
          max_attempts: 5,
          expires_at: signed.expiresAtIso,
        },
      });
      if (!stored.ok && stored.status >= 500) {
        return sendJson(res, 503, { ok: false, error: 'Could not initialize OTP challenge. Please retry.' });
      }
    }

    const dispatch = await dispatchLiveOtp(phone, otpCode, email);
    const allowPreview = (process.env.ALLOW_PREVIEW_OTP || '').trim().toLowerCase() !== 'false';
    if (!dispatch.sent && !allowPreview) {
      return sendJson(res, 503, {
        ok: false,
        error: dispatch.note || 'Live SMS OTP delivery failed or is not configured on the server.',
      });
    }

    return sendJson(res, 200, {
      ok: true,
      phone,
      challengeToken: signed.token,
      expiresInSeconds: 180,
      deliveryMode: dispatch.mode,
      deliveryChannelLabel: dispatch.channelLabel,
      deliveryNote: dispatch.note,
      // Only surface preview OTP when no live SMS/WhatsApp/Email provider delivered it and ALLOW_PREVIEW_OTP !== 'false'
      previewOtp: dispatch.sent ? undefined : otpCode,
    });
  }

  if (action === 'customer_firebase_login') {
    const ipLimit = checkRateLimit(`auth:firebase_login:ip:${clientIp}`, 15, 10 * 60_000);
    if (!ipLimit.allowed) {
      return sendRateLimitExceeded(res, ipLimit.retryAfterSeconds);
    }

    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    const requestedPhoneRaw = typeof body.phone === 'string' ? body.phone.trim() : '';
    const requestedPhone = requestedPhoneRaw ? normalizeIndianPhone(requestedPhoneRaw) : '';
    const fullName = sanitizeText(body.name, 100);
    const email = sanitizeText(body.email, 140);

    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please provide a valid email address.' });
    }

    const verified = await verifyFirebasePhoneIdToken(idToken);
    if (!verified.ok) {
      return sendJson(res, verified.status, { ok: false, error: verified.error });
    }

    if (requestedPhone && requestedPhone !== verified.phone) {
      return sendJson(res, 403, {
        ok: false,
        error: 'Verified Firebase phone number does not match the entered mobile number.',
      });
    }

    const phoneLimit = checkRateLimit(`auth:firebase_login:phone:${verified.phone}`, 10, 10 * 60_000);
    if (!phoneLimit.allowed) {
      return sendRateLimitExceeded(res, phoneLimit.retryAfterSeconds);
    }

    if (db.configured) {
      const existing = await sbRequest<Array<{ phone: string; full_name: string; email: string }>>('customers', {
        query: { select: 'phone,full_name,email', phone: `eq.${verified.phone}`, limit: '1' },
      });
      if (existing.ok && existing.data && existing.data.length > 0) {
        const current = existing.data[0];
        await sbRequest('customers', {
          method: 'PATCH',
          query: { phone: `eq.${verified.phone}` },
          body: {
            full_name: fullName || current.full_name,
            email: email || current.email,
            is_verified: true,
            updated_at: new Date().toISOString(),
          },
        });
      } else {
        await sbRequest('customers', {
          method: 'POST',
          body: { phone: verified.phone, full_name: fullName, email, is_verified: true },
        });
      }
      await writeAuditLog({
        actorRole: 'CUSTOMER',
        actorSub: verified.phone,
        action: 'CUSTOMER_FIREBASE_OTP_LOGIN',
        targetId: verified.phone,
        details: { ip: clientIp, firebaseUid: verified.uid },
      });
    }

    const token = signSessionToken({ sub: verified.phone, role: 'CUSTOMER' }, 60 * 60 * 24 * 7);
    return sendJson(res, 200, {
      ok: true,
      token,
      phone: verified.phone,
      role: 'CUSTOMER',
      authProvider: 'firebase_phone',
    });
  }

  if (action === 'customer_verify_otp') {
    const phone = normalizeIndianPhone(body.phone);
    if (!isValidIndianPhone(phone)) {
      return sendJson(res, 400, { ok: false, error: 'Valid 10-digit Indian mobile required' });
    }

    const ipLimit = checkRateLimit(`auth:verify_otp:ip:${clientIp}`, 15, 10 * 60_000);
    if (!ipLimit.allowed) {
      return sendRateLimitExceeded(res, ipLimit.retryAfterSeconds);
    }
    const phoneLimit = checkRateLimit(`auth:verify_otp:phone:${phone}`, 8, 10 * 60_000);
    if (!phoneLimit.allowed) {
      return sendRateLimitExceeded(res, phoneLimit.retryAfterSeconds);
    }

    const otpCode = sanitizeText(body.otpCode, 10);
    const challengeToken = sanitizeText(body.challengeToken, 1200);
    const fullName = sanitizeText(body.name, 100);
    const email = sanitizeText(body.email, 140);

    if (!/^\d{6}$/.test(otpCode)) {
      return sendJson(res, 400, { ok: false, error: 'Enter the 6-digit OTP code.' });
    }
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please provide a valid email address.' });
    }

    const verification = verifyOtpChallengeToken(challengeToken, phone, otpCode);
    const challengeId = verification.challengeId || extractChallengeIdUnsafe(challengeToken);

    if (challengeId && (globalForOtp.__vsrConsumedChallenges as Set<string>).has(challengeId)) {
      return sendJson(res, 401, { ok: false, error: 'This OTP has already been used. Request a fresh code.' });
    }

    let dbRow: OtpChallengeRow | null = null;
    if (db.configured && challengeId && isValidUuid(challengeId)) {
      const challengeRes = await sbRequest<OtpChallengeRow[]>('otp_challenges', {
        query: {
          select: 'id,phone,otp_hash,otp_salt,attempts,max_attempts,consumed_at,expires_at',
          id: `eq.${challengeId}`,
          limit: '1',
        },
      });
      if (challengeRes.ok && challengeRes.data && challengeRes.data.length > 0) {
        dbRow = challengeRes.data[0];
        if (dbRow.phone && dbRow.phone !== phone) {
          return sendJson(res, 401, {
            ok: false,
            error: 'This OTP belongs to a different mobile number. Request a new OTP.',
          });
        }
        if (dbRow.consumed_at) {
          markChallengeConsumedLocal(challengeId);
          return sendJson(res, 401, { ok: false, error: 'This OTP has already been used. Request a fresh code.' });
        }
        if (dbRow.attempts >= dbRow.max_attempts) {
          return sendRateLimitExceeded(res, 180);
        }
      }
    }

    // Authoritative DB verification fallback when serverless cold start rotated ephemeral signing secret
    let verified = verification.valid;
    let failureReason = verification.reason || 'OTP verification failed.';
    if (
      !verified &&
      dbRow &&
      dbRow.otp_hash &&
      dbRow.otp_salt &&
      dbRow.phone === phone &&
      verification.reason === 'Verification challenge signature invalid.'
    ) {
      const expiresMs = new Date(dbRow.expires_at).getTime();
      if (Number.isNaN(expiresMs) || expiresMs < Date.now()) {
        failureReason = 'OTP expired. Request a fresh code.';
      } else if (verifyPasscodeHash(`${phone}:${otpCode.trim()}`, dbRow.otp_hash, dbRow.otp_salt)) {
        verified = true;
      } else {
        failureReason = 'Incorrect 6-digit OTP code.';
      }
    }

    if (!verified) {
      if (db.configured && dbRow && challengeId && isValidUuid(challengeId)) {
        await sbRequest('otp_challenges', {
          method: 'PATCH',
          query: { id: `eq.${challengeId}` },
          body: { attempts: dbRow.attempts + 1 },
        });
      }
      return sendJson(res, 401, { ok: false, error: failureReason });
    }

    if (challengeId) {
      markChallengeConsumedLocal(challengeId);
      if (db.configured && isValidUuid(challengeId)) {
        await sbRequest('otp_challenges', {
          method: 'PATCH',
          query: { id: `eq.${challengeId}` },
          body: { consumed_at: new Date().toISOString() },
        });
      }
    }

    if (db.configured) {
      const existing = await sbRequest<Array<{ phone: string; full_name: string; email: string }>>('customers', {
        query: { select: 'phone,full_name,email', phone: `eq.${phone}`, limit: '1' },
      });
      if (existing.ok && existing.data && existing.data.length > 0) {
        const current = existing.data[0];
        await sbRequest('customers', {
          method: 'PATCH',
          query: { phone: `eq.${phone}` },
          body: {
            full_name: fullName || current.full_name,
            email: email || current.email,
            is_verified: true,
            updated_at: new Date().toISOString(),
          },
        });
      } else {
        await sbRequest('customers', {
          method: 'POST',
          body: { phone, full_name: fullName, email, is_verified: true },
        });
      }
      await writeAuditLog({
        actorRole: 'CUSTOMER',
        actorSub: phone,
        action: 'CUSTOMER_OTP_LOGIN',
        targetId: phone,
        details: { ip: clientIp },
      });
    }

    const token = signSessionToken({ sub: phone, role: 'CUSTOMER' }, 60 * 60 * 24 * 7);
    return sendJson(res, 200, { ok: true, token, phone, role: 'CUSTOMER' });
  }

  if (action === 'admin_claim') {
    const claimLimit = checkRateLimit(`auth:admin_claim:ip:${clientIp}`, 5, 15 * 60_000);
    if (!claimLimit.allowed) {
      return sendRateLimitExceeded(res, claimLimit.retryAfterSeconds);
    }
    if (envPassConfigured) {
      return sendJson(res, 403, { ok: false, error: 'Admin passcode is managed by environment secrets.' });
    }
    const passcode = sanitizeText(body.passcode, 64);
    if (passcode.length < 4) {
      return sendJson(res, 400, { ok: false, error: 'Choose an admin passcode of at least 4 characters.' });
    }
    if (!db.configured) {
      return sendJson(res, 503, { ok: false, error: 'Database not configured' });
    }
    const existing = await sbRequest<AdminConfigRow[]>('app_admin_config', {
      query: { select: 'id', id: 'eq.primary', limit: '1' },
    });
    if (existing.ok && existing.data && existing.data.length > 0) {
      return sendJson(res, 409, { ok: false, error: 'Admin passcode already claimed. Sign in instead.' });
    }
    const { hash, salt } = hashPasscode(passcode);
    const saved = await sbRequest('app_admin_config', {
      method: 'POST',
      body: { id: 'primary', passcode_hash: hash, passcode_salt: salt },
    });
    if (!saved.ok) {
      return sendJson(res, 500, { ok: false, error: 'Failed to store admin credentials.' });
    }
    await writeAuditLog({
      actorRole: 'ADMIN',
      actorSub: 'CH. Harish',
      action: 'ADMIN_PASSCODE_CLAIMED',
      targetId: 'primary',
      details: { ip: clientIp },
    });
    const token = signSessionToken({ sub: 'CH. Harish', role: 'ADMIN' }, 60 * 60 * 12);
    return sendJson(res, 200, { ok: true, token, role: 'ADMIN' });
  }

  if (action === 'admin_login') {
    const loginLimit = checkRateLimit(`auth:admin_login:ip:${clientIp}`, 6, 10 * 60_000);
    if (!loginLimit.allowed) {
      return sendRateLimitExceeded(res, loginLimit.retryAfterSeconds);
    }

    const passcode = sanitizeText(body.passcode, 64);
    if (!passcode) {
      return sendJson(res, 400, { ok: false, error: 'Admin passcode is required.' });
    }
    let valid = verifyAdminEnvPasscode(passcode);
    if (!valid && db.configured) {
      const cfg = await sbRequest<AdminConfigRow[]>('app_admin_config', {
        query: { select: 'id,passcode_hash,passcode_salt', id: 'eq.primary', limit: '1' },
      });
      if (cfg.ok && cfg.data && cfg.data.length > 0) {
        valid = verifyPasscodeHash(passcode, cfg.data[0].passcode_hash, cfg.data[0].passcode_salt);
      }
    }
    if (!valid) {
      if (db.configured) {
        await writeAuditLog({
          actorRole: 'ANONYMOUS',
          actorSub: clientIp,
          action: 'ADMIN_LOGIN_FAILED',
          targetId: 'primary',
        });
      }
      return sendJson(res, 401, { ok: false, error: 'Invalid admin passcode.' });
    }
    if (db.configured) {
      await writeAuditLog({
        actorRole: 'ADMIN',
        actorSub: 'CH. Harish',
        action: 'ADMIN_LOGIN_SUCCESS',
        targetId: 'primary',
        details: { ip: clientIp },
      });
    }
    const token = signSessionToken({ sub: 'CH. Harish', role: 'ADMIN' }, 60 * 60 * 12);
    return sendJson(res, 200, { ok: true, token, role: 'ADMIN' });
  }

  if (action === 'admin_test_notification') {
    const auth = verifyBearerToken(req);
    if (!auth) {
      return sendJson(res, 401, { ok: false, error: 'Admin authentication required.' });
    }
    if (auth.role !== 'ADMIN') {
      return sendJson(res, 403, { ok: false, error: 'Only Owner/Admin can run live notification tests.' });
    }
    const testLimit = checkRateLimit(`auth:admin_test:${clientIp}`, 5, 10 * 60_000);
    if (!testLimit.allowed) {
      return sendRateLimitExceeded(res, testLimit.retryAfterSeconds);
    }

    const phone = normalizeIndianPhone(body.phone);
    const email = sanitizeText(body.email, 140);
    const kind = body.kind === 'OTP' ? 'OTP' : 'DELIVERY';
    if (!isValidIndianPhone(phone)) {
      return sendJson(res, 400, { ok: false, error: 'Enter a valid 10-digit Indian mobile number.' });
    }
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Enter a valid email address or leave blank.' });
    }

    if (kind === 'OTP') {
      const sampleOtp = generateCryptographicOtp();
      const dispatch = await dispatchLiveOtp(phone, sampleOtp, email);
      return sendJson(res, 200, {
        ok: true,
        kind: 'OTP',
        sent: dispatch.sent,
        mode: dispatch.mode,
        channelLabel: dispatch.channelLabel,
        note: dispatch.note,
      });
    }

    const result = await dispatchBusinessNotification({
      recipientRole: 'CUSTOMER',
      recipientContact: phone,
      recipientEmail: email || undefined,
      eventType: 'ORDER_DELIVERED',
      title: 'Test Delivery Alert — VSR Dairy Farms',
      message:
        'Test alert: Your VSR Dairy Farms Kavali delivery message pipeline is live! Morning 6:30 AM & Evening 6:00 PM batches.',
      templateParams: ['Customer', 'VSR-TEST', '150', 'VSR Rider'],
      smsTemplateVars: { var1: 'VSR-TEST', var2: '150' },
    });

    return sendJson(res, 200, {
      ok: true,
      kind: 'DELIVERY',
      sent: result.anyLiveSent,
      result,
    });
  }

  return sendJson(res, 400, { ok: false, error: 'Unsupported auth action' });
}
