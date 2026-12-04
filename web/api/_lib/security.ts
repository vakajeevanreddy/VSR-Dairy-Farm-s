import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const globalForRuntime = globalThis as unknown as {
  __vsrRuntimeSecret?: string;
  __vsrRateBuckets?: Map<string, number[]>;
};

if (!globalForRuntime.__vsrRuntimeSecret) {
  globalForRuntime.__vsrRuntimeSecret =
    process.env.SESSION_SIGNING_SECRET ||
    process.env.WEBHOOK_SIGNING_SECRET ||
    crypto.randomBytes(32).toString('hex');
}

if (!globalForRuntime.__vsrRateBuckets) {
  globalForRuntime.__vsrRateBuckets = new Map<string, number[]>();
}

function getSigningSecret(): string {
  return (
    process.env.SESSION_SIGNING_SECRET ||
    process.env.WEBHOOK_SIGNING_SECRET ||
    (globalForRuntime.__vsrRuntimeSecret as string)
  );
}

export interface SessionPayload {
  sub: string;
  role: 'CUSTOMER' | 'ADMIN' | 'RIDER';
  exp: number;
}

export interface OtpChallengePayload {
  cid: string;
  phone: string;
  salt: string;
  otpHash: string;
  exp: number;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPasscode(passcode: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPasscodeHash(passcode: string, storedHash: string, salt: string): boolean {
  if (!passcode || !storedHash || !salt) return false;
  const { hash } = hashPasscode(passcode, salt);
  return timingSafeEqualStr(hash, storedHash);
}

export function verifyAdminEnvPasscode(candidate: string): boolean {
  const expected = (process.env.ADMIN_PASSCODE || '').trim();
  if (!expected) return false;
  return timingSafeEqualStr(candidate.trim(), expected);
}

export function generateCryptographicOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function signOtpChallenge(
  challengeId: string,
  phone: string,
  otpCode: string,
  ttlSeconds = 180,
): { token: string; hash: string; salt: string; expiresAtIso: string } {
  const { hash, salt } = hashPasscode(`${phone}:${otpCode}`);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload: OtpChallengePayload = {
    cid: challengeId,
    phone,
    salt,
    otpHash: hash,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`otp:${encoded}`)
    .digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    hash,
    salt,
    expiresAtIso: new Date(exp * 1000).toISOString(),
  };
}

export function verifyOtpChallengeToken(
  token: string,
  phone: string,
  otpCode: string,
): { valid: boolean; challengeId?: string; reason?: string } {
  if (!token || !token.includes('.')) {
    return { valid: false, reason: 'Missing or malformed verification challenge.' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'Invalid verification challenge format.' };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`otp:${encoded}`)
    .digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return { valid: false, reason: 'Verification challenge signature invalid.' };
  }

  let parsed: OtpChallengePayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OtpChallengePayload;
  } catch {
    return { valid: false, reason: 'Corrupted verification challenge.' };
  }

  if (parsed.exp < Math.floor(Date.now() / 1000)) {
    return { valid: false, challengeId: parsed.cid, reason: 'OTP expired. Request a fresh code.' };
  }
  if (parsed.phone !== phone) {
    return { valid: false, challengeId: parsed.cid, reason: 'OTP does not match this mobile number.' };
  }

  const ok = verifyPasscodeHash(`${phone}:${otpCode.trim()}`, parsed.otpHash, parsed.salt);
  if (!ok) {
    return { valid: false, challengeId: parsed.cid, reason: 'Incorrect 6-digit OTP code.' };
  }
  return { valid: true, challengeId: parsed.cid };
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 86400): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyBearerToken(req: IncomingMessage): SessionPayload | null {
  const raw = req.headers.authorization || '';
  if (!raw.startsWith('Bearer ')) return null;
  const token = raw.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.sub || !parsed.role || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function verifyWebhookSignature(rawPayload: string, signatureHeader: string): boolean {
  const secret = (process.env.WEBHOOK_SIGNING_SECRET || '').trim();
  if (!secret || !signatureHeader) return false;
  const normalized = signatureHeader.replace(/^sha256=/i, '').trim();
  const expected = crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
  return timingSafeEqualStr(normalized, expected);
}

export function computeWebhookSignature(rawPayload: string): string | null {
  const secret = (process.env.WEBHOOK_SIGNING_SECRET || '').trim();
  if (!secret) return null;
  return crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
}

export function sanitizeText(value: unknown, maxLen = 300): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isValidSafeId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^[A-Za-z0-9_-]{1,80}$/.test(value.trim());
}

export function isValidUuid(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

export function isValidPinCode(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^\d{6}$/.test(value.trim());
}

export function isValidEmail(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true; // optional email
  return trimmed.length <= 140 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  return !Number.isNaN(new Date(`${value.trim()}T00:00:00Z`).getTime());
}

export function normalizeIndianPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(2, 12);
  return digits.slice(0, 10);
}

export function isValidIndianPhone(raw: unknown): boolean {
  const ten = normalizeIndianPhone(raw);
  return ten.length === 10 && /^[6-9]\d{9}$/.test(ten);
}

export function isValidUtr(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  return /^[A-Za-z0-9]{10,22}$/.test(raw.trim());
}

export function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const store = globalForRuntime.__vsrRateBuckets as Map<string, number[]>;
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (store.get(bucketKey) || []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(bucketKey, existing);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.push(now);
  store.set(bucketKey, existing);
  if (store.size > 5000) {
    // Bounded eviction to prevent unbounded memory growth
    const firstKey = store.keys().next().value;
    if (firstKey) store.delete(firstKey);
  }
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitForTests() {
  (globalForRuntime.__vsrRateBuckets as Map<string, number[]>).clear();
}

export function isAllowedOrigin(origin: string | undefined, host: string): boolean {
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    if (originUrl.protocol !== 'https:' && originUrl.protocol !== 'http:') {
      return false;
    }
    const configuredOrigin = (process.env.ALLOWED_ORIGIN || '').trim();
    if (configuredOrigin && originUrl.origin === configuredOrigin) {
      return true;
    }
    return (
      (Boolean(host) && originUrl.host === host) ||
      originUrl.hostname === 'localhost' ||
      originUrl.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function applyApiHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  options: { allowExternalSignedWebhook?: boolean } = {},
): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const originAllowed = isAllowedOrigin(origin, host);
  if (origin && originAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Requested-With, X-VSR-Signature, X-Razorpay-Signature',
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = origin && !originAllowed ? 403 : 204;
    res.end();
    return true;
  }

  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '');
  if (isMutation && origin && !originAllowed && !options.allowExternalSignedWebhook) {
    sendJson(res, 403, { ok: false, error: 'Cross-origin request rejected.' });
    return true;
  }

  return false;
}

export async function readJsonBody<T = Record<string, unknown>>(
  req: IncomingMessage & { body?: unknown },
): Promise<{ data: T; raw: string }> {
  if (req.body && typeof req.body === 'object') {
    const raw = JSON.stringify(req.body);
    return { data: req.body as T, raw };
  }
  if (typeof req.body === 'string') {
    const parsed = req.body.trim() ? (JSON.parse(req.body) as T) : ({} as T);
    return { data: parsed, raw: req.body };
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 512 * 1024) throw new Error('Payload too large');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return { data: {} as T, raw: '' };
  return { data: JSON.parse(raw) as T, raw };
}

export function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

export function sendRateLimitExceeded(res: ServerResponse, retryAfterSeconds: number) {
  res.setHeader('Retry-After', String(retryAfterSeconds));
  return sendJson(res, 429, {
    ok: false,
    error: `Too many attempts. Please wait ${retryAfterSeconds}s and try again.`,
  });
}
