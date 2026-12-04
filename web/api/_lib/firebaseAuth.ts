import crypto from 'node:crypto';
import { isValidIndianPhone, normalizeIndianPhone } from './security';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const MAX_AUTH_AGE_SECONDS = 10 * 60; // Firebase phone OTP must be verified within last 10 minutes
const CLOCK_SKEW_SECONDS = 300; // 5 minutes tolerance

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

const globalForFb = globalThis as unknown as {
  __vsrFirebaseCertCache?: CertCache;
  __vsrConsumedFirebaseTokens?: Map<string, number>;
};

if (!globalForFb.__vsrConsumedFirebaseTokens) {
  globalForFb.__vsrConsumedFirebaseTokens = new Map<string, number>();
}

export function getFirebaseProjectId(): string {
  const raw = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  // Firebase project IDs are lowercase alphanumeric with hyphens, 6-30 chars
  if (!raw || !/^[a-z0-9-]{4,48}$/.test(raw)) return '';
  return raw;
}

export function isFirebaseServerConfigured(): boolean {
  return Boolean(getFirebaseProjectId());
}

export function clearFirebaseCertCacheForTests(): void {
  globalForFb.__vsrFirebaseCertCache = undefined;
  globalForFb.__vsrConsumedFirebaseTokens?.clear();
}

function parseMaxAgeSeconds(cacheControlHeader: string | null): number {
  if (!cacheControlHeader) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControlHeader);
  if (!match) return 3600;
  const secs = Number(match[1]);
  if (!Number.isFinite(secs) || secs < 60) return 60;
  return Math.min(secs, 6 * 3600);
}

async function fetchFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string> | null> {
  const now = Date.now();
  const cached = globalForFb.__vsrFirebaseCertCache;
  if (!forceRefresh && cached && cached.expiresAtMs > now && Object.keys(cached.certs).length > 0) {
    return cached.certs;
  }

  try {
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(7000)
        : undefined;
    const resp = await fetch(FIREBASE_CERTS_URL, { method: 'GET', signal });
    if (!resp.ok) return cached?.certs ?? null;
    const json = (await resp.json()) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
    const certs: Record<string, string> = {};
    for (const [k, v] of Object.entries(json as Record<string, unknown>)) {
      if (typeof v === 'string' && v.includes('BEGIN CERTIFICATE')) {
        certs[k] = v;
      }
    }
    if (Object.keys(certs).length === 0) return null;
    const maxAgeSec = parseMaxAgeSeconds(resp.headers.get('cache-control'));
    globalForFb.__vsrFirebaseCertCache = {
      certs,
      expiresAtMs: now + maxAgeSec * 1000,
    };
    return certs;
  } catch {
    return cached?.certs ?? null;
  }
}

function decodeJwtSegment<T>(segment: string): T | null {
  try {
    const text = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

function isTokenReplayedAndMark(idToken: string, expSeconds: number): boolean {
  const store = globalForFb.__vsrConsumedFirebaseTokens as Map<string, number>;
  const nowSec = Math.floor(Date.now() / 1000);
  if (store.size > 4000) {
    for (const [k, exp] of store.entries()) {
      if (exp <= nowSec) store.delete(k);
    }
    if (store.size > 4000) {
      const oldest = store.keys().next().value;
      if (oldest) store.delete(oldest);
    }
  }
  const digest = crypto.createHash('sha256').update(idToken).digest('hex');
  if (store.has(digest)) return true;
  store.set(digest, Math.max(expSeconds, nowSec + 300));
  return false;
}

export type FirebasePhoneVerifyResult =
  | {
      ok: true;
      uid: string;
      phone: string;
      phoneE164: string;
      authTime: number;
    }
  | {
      ok: false;
      status: 400 | 401 | 403 | 503;
      error: string;
    };

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
  typ?: unknown;
}

interface FirebaseJwtPayload {
  aud?: unknown;
  iss?: unknown;
  sub?: unknown;
  exp?: unknown;
  iat?: unknown;
  auth_time?: unknown;
  phone_number?: unknown;
  firebase?: {
    sign_in_provider?: unknown;
  };
}

export async function verifyFirebasePhoneIdToken(idToken: string): Promise<FirebasePhoneVerifyResult> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    return {
      ok: false,
      status: 503,
      error: 'Firebase server verification is not configured (set FIREBASE_PROJECT_ID on the server).',
    };
  }

  const trimmed = typeof idToken === 'string' ? idToken.trim() : '';
  if (!trimmed || trimmed.length > 8192) {
    return { ok: false, status: 400, error: 'Missing or invalid Firebase ID token.' };
  }

  const parts = trimmed.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return { ok: false, status: 401, error: 'Malformed Firebase ID token.' };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeJwtSegment<JwtHeader>(headerB64);
  const payload = decodeJwtSegment<FirebaseJwtPayload>(payloadB64);
  if (!header || !payload) {
    return { ok: false, status: 401, error: 'Unable to parse Firebase ID token.' };
  }

  if (header.alg !== 'RS256') {
    return { ok: false, status: 401, error: 'Unsupported Firebase token algorithm.' };
  }
  const kid = typeof header.kid === 'string' ? header.kid.trim() : '';
  if (!kid || kid.length > 128) {
    return { ok: false, status: 401, error: 'Firebase token missing signing key ID.' };
  }

  let certs = await fetchFirebasePublicCerts(false);
  if (!certs || !certs[kid]) {
    certs = await fetchFirebasePublicCerts(true);
  }
  const certPem = certs?.[kid];
  if (!certPem) {
    return {
      ok: false,
      status: 401,
      error: 'Could not find matching Google public certificate to verify Firebase OTP token.',
    };
  }

  let signatureValid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureBytes = Buffer.from(sigB64, 'base64url');
    signatureValid = verifier.verify(certPem, signatureBytes);
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    return { ok: false, status: 401, error: 'Firebase ID token signature verification failed.' };
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId || payload.iss !== expectedIssuer) {
    return { ok: false, status: 401, error: 'Firebase token does not belong to this VSR Dairy project.' };
  }

  const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!uid || uid.length > 128) {
    return { ok: false, status: 401, error: 'Firebase token missing subject UID.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const exp = typeof payload.exp === 'number' ? payload.exp : Number.NaN;
  const iat = typeof payload.iat === 'number' ? payload.iat : Number.NaN;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : Number.NaN;

  if (!Number.isFinite(exp) || exp <= nowSec) {
    return { ok: false, status: 401, error: 'Firebase OTP session expired. Please request a fresh OTP.' };
  }
  if (!Number.isFinite(iat) || iat > nowSec + CLOCK_SKEW_SECONDS) {
    return { ok: false, status: 401, error: 'Firebase token issue timestamp is invalid.' };
  }
  if (
    !Number.isFinite(authTime) ||
    authTime > nowSec + CLOCK_SKEW_SECONDS ||
    nowSec - authTime > MAX_AUTH_AGE_SECONDS
  ) {
    return {
      ok: false,
      status: 401,
      error: 'Firebase phone verification is too old. Please verify a fresh 6-digit OTP.',
    };
  }

  const provider = payload.firebase?.sign_in_provider;
  if (provider !== 'phone') {
    return {
      ok: false,
      status: 403,
      error: 'Only Firebase Phone OTP sign-in tokens are accepted for mobile verification.',
    };
  }

  const rawPhone = typeof payload.phone_number === 'string' ? payload.phone_number.trim() : '';
  const phone = normalizeIndianPhone(rawPhone);
  if (!rawPhone.startsWith('+91') || !isValidIndianPhone(phone)) {
    return {
      ok: false,
      status: 403,
      error: 'Verified Firebase account must use a valid 10-digit Indian (+91) mobile number.',
    };
  }

  if (isTokenReplayedAndMark(trimmed, Math.floor(exp))) {
    return {
      ok: false,
      status: 401,
      error: 'This Firebase OTP verification token was already used. Request a fresh OTP.',
    };
  }

  return {
    ok: true,
    uid,
    phone,
    phoneE164: `+91${phone}`,
    authTime: Math.floor(authTime),
  };
}
