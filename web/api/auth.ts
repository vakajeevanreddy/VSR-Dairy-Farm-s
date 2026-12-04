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
  attempts: number;
  max_attempts: number;
  consumed_at: string | null;
  expires_at: string;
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

async function sendWhatsAppOtp(phoneTenDigits: string, otpCode: string): Promise<boolean> {
  const token = (process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !phoneNumberId) return false;
  try {
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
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
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined,
    });
    return resp.ok;
  } catch {
    return false;
  }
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
    return sendJson(res, 200, {
      ok: true,
      authenticated: Boolean(auth),
      role: auth?.role ?? null,
      sub: auth?.sub ?? null,
      adminConfigured: adminClaimed,
      supabaseConfigured: db.configured,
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
    if (!isValidIndianPhone(phone)) {
      return sendJson(res, 400, { ok: false, error: 'Valid 10-digit Indian mobile required' });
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

    const waSent = await sendWhatsAppOtp(phone, otpCode);
    const waConfigured = Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

    return sendJson(res, 200, {
      ok: true,
      phone,
      challengeToken: signed.token,
      expiresInSeconds: 180,
      deliveryMode: waSent ? 'WHATSAPP_CLOUD' : 'PREVIEW',
      // Only surface preview OTP when live WhatsApp OTP delivery is not configured
      previewOtp: !waConfigured || !waSent ? otpCode : undefined,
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
    const challengeId = verification.challengeId;

    if (challengeId && (globalForOtp.__vsrConsumedChallenges as Set<string>).has(challengeId)) {
      return sendJson(res, 401, { ok: false, error: 'This OTP has already been used. Request a fresh code.' });
    }

    let dbRow: OtpChallengeRow | null = null;
    if (db.configured && challengeId && isValidUuid(challengeId)) {
      const challengeRes = await sbRequest<OtpChallengeRow[]>('otp_challenges', {
        query: {
          select: 'id,attempts,max_attempts,consumed_at,expires_at',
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

    if (!verification.valid) {
      if (db.configured && dbRow && challengeId && isValidUuid(challengeId)) {
        await sbRequest('otp_challenges', {
          method: 'PATCH',
          query: { id: `eq.${challengeId}` },
          body: { attempts: dbRow.attempts + 1 },
        });
      }
      return sendJson(res, 401, { ok: false, error: verification.reason || 'OTP verification failed.' });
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
