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

async function sendFast2SmsOtp(phoneTenDigits: string, otpCode: string): Promise<{ ok: boolean; reason?: string }> {
  const apiKey = (process.env.FAST2SMS_API_KEY || '').trim();
  if (!apiKey) return { ok: false };
  const route = (process.env.FAST2SMS_ROUTE || 'otp').trim().toLowerCase();
  const senderId = (process.env.FAST2SMS_SENDER_ID || '').trim();
  const templateId = (process.env.FAST2SMS_TEMPLATE_ID || '').trim();
  const payload: Record<string, string> =
    route === 'dlt' && senderId && templateId
      ? {
          route: 'dlt',
          sender_id: senderId,
          message: templateId,
          variables_values: otpCode,
          numbers: phoneTenDigits,
        }
      : route === 'q'
        ? {
            route: 'q',
            message: `VSR Dairy Farms OTP is ${otpCode}. Valid for 3 minutes. Do not share this code.`,
            numbers: phoneTenDigits,
          }
        : {
            route: 'otp',
            variables_values: otpCode,
            numbers: phoneTenDigits,
          };
  try {
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(7000) : undefined,
    });
    if (resp.ok) return { ok: true };
    return { ok: false, reason: `Fast2SMS HTTP ${resp.status}` };
  } catch {
    return { ok: false, reason: 'Fast2SMS network timeout' };
  }
}

async function sendMsg91Otp(phoneTenDigits: string, otpCode: string): Promise<{ ok: boolean; reason?: string }> {
  const authKey = (process.env.MSG91_AUTH_KEY || '').trim();
  const templateId = (process.env.MSG91_TEMPLATE_ID || '').trim();
  if (!authKey || !templateId) return { ok: false };
  try {
    const resp = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: templateId,
        mobile: `91${phoneTenDigits}`,
        otp: otpCode,
        otp_expiry: 3,
      }),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(7000) : undefined,
    });
    if (resp.ok) return { ok: true };
    return { ok: false, reason: `MSG91 HTTP ${resp.status}` };
  } catch {
    return { ok: false, reason: 'MSG91 network timeout' };
  }
}

async function sendTwilioSmsOtp(phoneTenDigits: string, otpCode: string): Promise<{ ok: boolean; reason?: string }> {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const fromNumber = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (!accountSid || !authToken || !fromNumber) return { ok: false };
  try {
    const form = new URLSearchParams({
      To: `+91${phoneTenDigits}`,
      From: fromNumber,
      Body: `VSR Dairy Farms login OTP: ${otpCode}. Valid for 3 minutes. Do not share this code.`,
    });
    const basicAuth = Buffer.from(`${accountSid}:${authToken}`, 'utf8').toString('base64');
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(7000) : undefined,
      },
    );
    if (resp.ok) return { ok: true };
    return { ok: false, reason: `Twilio HTTP ${resp.status}` };
  } catch {
    return { ok: false, reason: 'Twilio network timeout' };
  }
}

async function sendWhatsAppOtp(phoneTenDigits: string, otpCode: string): Promise<{ ok: boolean; reason?: string }> {
  const token = (process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !phoneNumberId) return { ok: false };

  const templateName = (process.env.WHATSAPP_OTP_TEMPLATE_NAME || '').trim();
  const templateLang = (process.env.WHATSAPP_OTP_TEMPLATE_LANG || 'en_US').trim();

  // Meta WhatsApp Cloud API requires an approved Authentication Template for business-initiated OTPs.
  const bodyPayload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: `91${phoneTenDigits}`,
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLang },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: otpCode }],
            },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [{ type: 'text', text: otpCode }],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: `91${phoneTenDigits}`,
        type: 'text',
        text: {
          body: `VSR Dairy Farms login OTP: ${otpCode}. Valid for 3 minutes. Do not share this code with anyone.`,
        },
      };

  try {
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined,
    });
    if (resp.ok) return { ok: true };
    return {
      ok: false,
      reason: templateName
        ? `WhatsApp template rejected (HTTP ${resp.status})`
        : `WhatsApp HTTP ${resp.status} — set WHATSAPP_OTP_TEMPLATE_NAME for new customers`,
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
  const failures: string[] = [];

  if ((process.env.FAST2SMS_API_KEY || '').trim()) {
    const r = await sendFast2SmsOtp(phoneTenDigits, otpCode);
    if (r.ok) {
      return {
        sent: true,
        mode: 'SMS_FAST2SMS',
        channelLabel: 'Live SMS',
        note: `OTP sent via SMS to +91 ${phoneTenDigits}. Valid for 3 minutes.`,
      };
    }
    if (r.reason) failures.push(r.reason);
  }

  if ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_TEMPLATE_ID || '').trim()) {
    const r = await sendMsg91Otp(phoneTenDigits, otpCode);
    if (r.ok) {
      return {
        sent: true,
        mode: 'SMS_MSG91',
        channelLabel: 'Live SMS',
        note: `OTP sent via SMS to +91 ${phoneTenDigits}. Valid for 3 minutes.`,
      };
    }
    if (r.reason) failures.push(r.reason);
  }

  if (
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
    (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
    (process.env.TWILIO_FROM_NUMBER || '').trim()
  ) {
    const r = await sendTwilioSmsOtp(phoneTenDigits, otpCode);
    if (r.ok) {
      return {
        sent: true,
        mode: 'SMS_TWILIO',
        channelLabel: 'Live SMS',
        note: `OTP sent via SMS to +91 ${phoneTenDigits}. Valid for 3 minutes.`,
      };
    }
    if (r.reason) failures.push(r.reason);
  }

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
    const smsOtpConfigured = Boolean(
      (process.env.FAST2SMS_API_KEY || '').trim() ||
        ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_TEMPLATE_ID || '').trim()) ||
        ((process.env.TWILIO_ACCOUNT_SID || '').trim() &&
          (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
          (process.env.TWILIO_FROM_NUMBER || '').trim()),
    );
    return sendJson(res, 200, {
      ok: true,
      authenticated: Boolean(auth),
      role: auth?.role ?? null,
      sub: auth?.sub ?? null,
      adminConfigured: adminClaimed,
      supabaseConfigured: db.configured,
      smsOtpConfigured,
      whatsappConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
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

    return sendJson(res, 200, {
      ok: true,
      phone,
      challengeToken: signed.token,
      expiresInSeconds: 180,
      deliveryMode: dispatch.mode,
      deliveryChannelLabel: dispatch.channelLabel,
      deliveryNote: dispatch.note,
      // Only surface preview OTP when no live SMS/WhatsApp/Email provider delivered it
      previewOtp: dispatch.sent ? undefined : otpCode,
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

  return sendJson(res, 400, { ok: false, error: 'Unsupported auth action' });
}
