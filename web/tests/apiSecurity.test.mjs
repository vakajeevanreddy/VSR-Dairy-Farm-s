import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, '..');
const outDir = path.join('/tmp', 'vsr-api-test-build');
const require = createRequire(import.meta.url);

// Compile backend TypeScript handlers into CommonJS inside /tmp for fast execution
execSync(
  `${path.join(webRoot, 'node_modules/.bin/tsc')} --outDir ${outDir} --rootDir ${path.join(webRoot, 'api')} --target ES2022 --module CommonJS --moduleResolution node --esModuleInterop --strict --skipLibCheck --typeRoots ${path.join(webRoot, 'node_modules/@types')} --types node ${path.join(webRoot, 'api/*.ts')} ${path.join(webRoot, 'api/_lib/*.ts')}`,
  { stdio: 'pipe' },
);

const authHandler = require(path.join(outDir, 'auth.js')).default;
const catalogHandler = require(path.join(outDir, 'catalog.js')).default;
const ordersHandler = require(path.join(outDir, 'orders.js')).default;
const paymentsHandler = require(path.join(outDir, 'payments.js')).default;
const subscriptionsHandler = require(path.join(outDir, 'subscriptions.js')).default;
const customerHandler = require(path.join(outDir, 'customer.js')).default;
const securityLib = require(path.join(outDir, '_lib/security.js'));

function createMockDb() {
  return {
    failProductsQuery: false,
    products: [
      {
        id: 'prod_milk',
        slug: 'fresh-buffalo-milk',
        name: 'Fresh Buffalo Milk',
        category: 'Milk',
        half_label: '500 ml',
        half_price_inr: 37,
        full_label: '1 Litre',
        full_price_inr: 75,
        stock_qty: 10,
        low_stock_threshold: 4,
        is_available: true,
      },
      {
        id: 'prod_ghee',
        slug: 'pure-buffalo-ghee',
        name: 'Pure Ghee',
        category: 'Ghee',
        half_label: '500 g',
        half_price_inr: 425,
        full_label: '1 kg',
        full_price_inr: 850,
        stock_qty: 5,
        low_stock_threshold: 2,
        is_available: true,
      },
    ],
    customers: [],
    otp_challenges: [],
    orders: [],
    order_items: [],
    order_timeline: [],
    payment_transactions: [],
    refund_requests: [],
    subscriptions: [],
    product_reviews: [],
    customer_addresses: [],
    wishlist_items: [],
    notifications_log: [],
    enquiries: [],
    app_admin_config: [],
    audit_logs: [],
  };
}

let dbState = createMockDb();
let externalFetchHandler = null;
const originalFetch = globalThis.fetch;

const OTP_ENV_KEYS = [
  'FAST2SMS_API_KEY',
  'FAST2SMS_ROUTE',
  'FAST2SMS_SENDER_ID',
  'FAST2SMS_TEMPLATE_ID',
  'MSG91_AUTH_KEY',
  'MSG91_TEMPLATE_ID',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_FROM_NUMBER',
  'WHATSAPP_CLOUD_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_OTP_TEMPLATE_NAME',
  'WHATSAPP_OTP_TEMPLATE_LANG',
  'RESEND_API_KEY',
  'RESEND_FROM_EMAIL',
];

function clearOtpEnv() {
  for (const key of OTP_ENV_KEYS) {
    delete process.env[key];
  }
}

function matchesFilter(row, key, expr) {
  if (expr.startsWith('eq.')) {
    const val = expr.slice(3);
    return String(row[key]) === val;
  }
  if (expr.startsWith('gte.')) {
    const num = Number(expr.slice(4));
    return Number(row[key]) >= num;
  }
  if (expr.startsWith('in.(') && expr.endsWith(')')) {
    const items = expr.slice(4, -1).split(',');
    return items.includes(String(row[key]));
  }
  if (expr === 'is.null') {
    return row[key] === null || row[key] === undefined;
  }
  return true;
}

function applyQuery(rows, searchParams) {
  let out = [...rows];
  for (const [k, v] of searchParams.entries()) {
    if (k === 'select' || k === 'order' || k === 'limit') continue;
    out = out.filter((r) => matchesFilter(r, k, v));
  }
  const limit = Number(searchParams.get('limit'));
  if (Number.isFinite(limit) && limit > 0) {
    out = out.slice(0, limit);
  }
  return out;
}

function installFetchMock() {
  globalThis.fetch = async (urlInput, init = {}) => {
    const urlStr = String(urlInput);
    const url = new URL(urlStr);
    const method = (init.method || 'GET').toUpperCase();
    let parsedBody;
    if (init.body) {
      try {
        parsedBody = JSON.parse(String(init.body));
      } catch {
        parsedBody = String(init.body);
      }
    }

    if (url.origin !== 'https://mock.supabase.co' && typeof externalFetchHandler === 'function') {
      return externalFetchHandler(urlStr, init, parsedBody);
    }

    // Handle RPC calls
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const fn = url.pathname.replace('/rest/v1/rpc/', '');
      if (fn === 'decrement_product_stock') {
        const { p_product_id, p_qty } = parsedBody;
        const prod = dbState.products.find(
          (p) => p.id === p_product_id && p.is_available && p.stock_qty >= p_qty,
        );
        if (!prod) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        prod.stock_qty -= p_qty;
        return new Response(JSON.stringify([prod]), { status: 200 });
      }
      if (fn === 'restore_product_stock') {
        const { p_product_id, p_qty } = parsedBody;
        const prod = dbState.products.find((p) => p.id === p_product_id);
        if (prod) prod.stock_qty += p_qty;
        return new Response(JSON.stringify(prod ? [prod] : []), { status: 200 });
      }
      return new Response(JSON.stringify({ message: 'RPC not found' }), { status: 404 });
    }

    // Handle PostgREST table requests
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.replace('/rest/v1/', '');
      if (table === 'products' && dbState.failProductsQuery && method === 'GET') {
        return new Response(JSON.stringify({ message: 'DB outage simulated' }), { status: 500 });
      }

      const tableRows = dbState[table];
      if (!Array.isArray(tableRows)) {
        return new Response(JSON.stringify({ message: `Unknown table ${table}` }), { status: 404 });
      }

      if (method === 'GET') {
        const matched = applyQuery(tableRows, url.searchParams);
        return new Response(JSON.stringify(matched), { status: 200 });
      }

      if (method === 'POST') {
        const inputArr = Array.isArray(parsedBody) ? parsedBody : [parsedBody];
        const inserted = [];
        for (const item of inputArr) {
          if (table === 'orders' && dbState.orders.some((o) => o.idempotency_key === item.idempotency_key)) {
            return new Response(JSON.stringify({ message: 'Duplicate idempotency_key' }), { status: 409 });
          }
          const row = {
            id: item.id || crypto.randomUUID(),
            created_at: item.created_at || new Date().toISOString(),
            ...item,
          };
          tableRows.push(row);
          inserted.push(row);
        }
        return new Response(JSON.stringify(inserted), { status: 201 });
      }

      if (method === 'PATCH') {
        const matched = applyQuery(tableRows, url.searchParams);
        if (table === 'payment_transactions' && parsedBody && parsedBody.utr_number) {
          const nextUtr = String(parsedBody.utr_number);
          const conflict = tableRows.find(
            (r) => r.utr_number === nextUtr && !matched.includes(r),
          );
          if (conflict) {
            return new Response(JSON.stringify({ message: 'Duplicate utr_number' }), { status: 409 });
          }
        }
        for (const row of matched) {
          for (const [k, v] of Object.entries(parsedBody || {})) {
            if (v !== undefined) row[k] = v;
          }
        }
        return new Response(JSON.stringify(matched), { status: 200 });
      }

      if (method === 'DELETE') {
        const matched = applyQuery(tableRows, url.searchParams);
        const ids = new Set(matched);
        dbState[table] = tableRows.filter((r) => !ids.has(r));
        return new Response(JSON.stringify(matched), { status: 200 });
      }
    }

    return new Response(JSON.stringify({ message: 'Not mocked' }), { status: 404 });
  };
}

async function invokeHandler(handlerFn, { method = 'GET', url = '/', headers = {}, body } = {}) {
  const rawBody =
    body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  const req = Readable.from(rawBody ? [Buffer.from(rawBody)] : []);
  req.method = method;
  req.url = url;
  req.headers = {
    host: 'vsrdairy.vercel.app',
    ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
  };
  req.socket = { remoteAddress: '203.0.113.10' };

  let statusCode = 200;
  const resHeaders = {};
  const chunks = [];
  let resolveEnd;
  const done = new Promise((resolve) => {
    resolveEnd = resolve;
  });

  const res = {
    setHeader(k, v) {
      resHeaders[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return resHeaders[k.toLowerCase()];
    },
    set statusCode(code) {
      statusCode = code;
    },
    get statusCode() {
      return statusCode;
    },
    end(chunk) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      resolveEnd();
    },
  };

  await handlerFn(req, res);
  await done;

  const text = Buffer.concat(chunks).toString('utf8');
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: statusCode, headers: resHeaders, text, json };
}

async function loginCustomer(phone = '9876543210') {
  const sendRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone },
  });
  assert.equal(sendRes.status, 200);
  const verifyRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone,
      otpCode: sendRes.json.previewOtp,
      challengeToken: sendRes.json.challengeToken,
      name: 'Ravi Kumar',
    },
  });
  assert.equal(verifyRes.status, 200);
  return verifyRes.json.token;
}

async function loginAdmin() {
  const res = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'admin_login', passcode: process.env.ADMIN_PASSCODE },
  });
  assert.equal(res.status, 200);
  return res.json.token;
}

before(() => {
  process.env.SUPABASE_URL = 'https://mock.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-role-key';
  process.env.ADMIN_PASSCODE = 'HarishTest#1980';
  process.env.WEBHOOK_SIGNING_SECRET = 'webhook-secret-vsr-test';
  process.env.SESSION_SIGNING_SECRET = 'session-secret-vsr-test';
  delete process.env.WHATSAPP_CLOUD_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  installFetchMock();
});

beforeEach(() => {
  dbState = createMockDb();
  externalFetchHandler = null;
  clearOtpEnv();
  process.env.SESSION_SIGNING_SECRET = 'session-secret-vsr-test';
  securityLib.resetRateLimitForTests();
});

after(() => {
  globalThis.fetch = originalFetch;
  fs.rmSync(outDir, { recursive: true, force: true });
});

test('Auth blocks legacy unverified customer_login bypass & enforces OTP challenge + replay protection', async () => {
  const bypass = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_login', phone: '9876543210' },
  });
  assert.equal(bypass.status, 400);

  const send = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543210' },
  });
  assert.equal(send.status, 200);
  assert.match(send.json.previewOtp, /^\d{6}$/);
  assert.equal(dbState.otp_challenges.length, 1);

  const wrongOtp = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9876543210',
      otpCode: send.json.previewOtp === '000000' ? '111111' : '000000',
      challengeToken: send.json.challengeToken,
    },
  });
  assert.equal(wrongOtp.status, 401);

  const okVerify = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9876543210',
      otpCode: send.json.previewOtp,
      challengeToken: send.json.challengeToken,
    },
  });
  assert.equal(okVerify.status, 200);
  assert.ok(okVerify.json.token);

  // Replay with same OTP & challengeToken must fail
  const replay = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9876543210',
      otpCode: send.json.previewOtp,
      challengeToken: send.json.challengeToken,
    },
  });
  assert.equal(replay.status, 401);
});

test('Auth rate limits repeated admin login brute-force attempts with 429', async () => {
  for (let i = 0; i < 6; i++) {
    const attempt = await invokeHandler(authHandler, {
      method: 'POST',
      body: { action: 'admin_login', passcode: 'wrongpass' },
    });
    assert.equal(attempt.status, 401);
  }
  const blocked = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'admin_login', passcode: process.env.ADMIN_PASSCODE },
  });
  assert.equal(blocked.status, 429);
  assert.ok(blocked.headers['retry-after']);
});

test('RBAC & Origin checks block unauthenticated access, cross-origin mutations, and customer escalation to admin actions', async () => {
  const unauthOrders = await invokeHandler(ordersHandler, { method: 'GET' });
  assert.equal(unauthOrders.status, 401);

  const customerToken = await loginCustomer('9876543210');

  // Disallowed cross-origin mutation rejected
  const csrfAttempt = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${customerToken}`,
      origin: 'https://evil-attacker.example',
    },
    body: { idempotencyKey: 'csrf_test_1' },
  });
  assert.equal(csrfAttempt.status, 403);

  // Customer cannot modify product prices/stock
  const custPatchCatalog = await invokeHandler(catalogHandler, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      productId: 'prod_milk',
      halfPriceInr: 1,
      fullPriceInr: 1,
      stockQty: 999,
      isAvailable: true,
    },
  });
  assert.equal(custPatchCatalog.status, 403);

  // Customer cannot list all customers
  const custDump = await invokeHandler(customerHandler, {
    method: 'GET',
    url: '/api/customer?mode=all_customers',
    headers: { authorization: `Bearer ${customerToken}` },
  });
  assert.equal(custDump.status, 403);
});

test('PostgREST filter injection payloads are rejected cleanly across APIs', async () => {
  const customerToken = await loginCustomer('9876543210');

  const injCatalog = await invokeHandler(catalogHandler, {
    method: 'PUT',
    body: {
      items: [{ productId: 'prod_milk,id.neq.null', variantType: 'FULL', quantity: 1 }],
    },
  });
  assert.equal(injCatalog.status, 400);

  const injWishlist = await invokeHandler(customerHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'toggle_wishlist', productId: 'prod_milk,id.neq.null' },
  });
  assert.equal(injWishlist.status, 400);
});

test('Cart quote computes server-authoritative pricing & Orders aggregate split HALF/FULL lines atomically', async () => {
  const quote = await invokeHandler(catalogHandler, {
    method: 'PUT',
    body: {
      pinCode: '524202',
      couponCode: 'KAVALI10',
      items: [
        { productId: 'prod_milk', variantType: 'FULL', quantity: 6 },
        { productId: 'prod_milk', variantType: 'HALF', quantity: 5 },
      ],
    },
  });
  assert.equal(quote.status, 200);
  // 6*75 + 5*37 = 450 + 185 = 635; stock is 10 so combined 11 exceeds stock
  assert.equal(quote.json.subtotalInr, 635);
  assert.equal(quote.json.discountInr, 64);
  assert.equal(quote.json.deliveryFeeInr, 0);
  assert.equal(quote.json.totalInr, 571);
  assert.equal(quote.json.stockWarnings.length, 1);

  const customerToken = await loginCustomer('9876543210');

  // Split HALF + FULL line oversell attempt (6 + 5 > 10) must be blocked
  const oversell = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'order_split_oversell_1',
      customerName: 'Ravi Kumar',
      houseNo: '12-4',
      streetLocality: 'Trunk Road',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [
        { productId: 'prod_milk', variantType: 'FULL', quantity: 6 },
        { productId: 'prod_milk', variantType: 'HALF', quantity: 5 },
      ],
    },
  });
  assert.equal(oversell.status, 409);
  assert.equal(dbState.products[0].stock_qty, 10);

  // DB outage fails closed (503) instead of stale static fallback prices
  dbState.failProductsQuery = true;
  const outageOrder = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'order_db_outage_1',
      customerName: 'Ravi Kumar',
      houseNo: '12-4',
      pinCode: '524201',
      paymentMethod: 'COD',
      items: [{ productId: 'prod_milk', variantType: 'FULL', quantity: 1 }],
    },
  });
  assert.equal(outageOrder.status, 503);
  dbState.failProductsQuery = false;

  // Valid order succeeds, merges duplicate lines, decrements stock, and deduplicates repeat submissions
  const validOrder = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'order_valid_1',
      customerName: 'Ravi Kumar',
      houseNo: '12-4',
      streetLocality: 'Trunk Road',
      pinCode: '524202',
      paymentMethod: 'UPI',
      couponCode: 'KAVALI10',
      items: [
        { productId: 'prod_milk', variantType: 'FULL', quantity: 2 },
        { productId: 'prod_milk', variantType: 'FULL', quantity: 2 },
      ],
    },
  });
  assert.equal(validOrder.status, 201);
  assert.equal(dbState.products[0].stock_qty, 6);
  assert.equal(dbState.order_items.length, 1);
  assert.equal(dbState.order_items[0].quantity, 4);
  assert.equal(validOrder.json.totalInr, 295); // 4*75=300 - 30 (KAVALI10) = 270 < 300 free-delivery threshold => +25 delivery = 295
});

test('Order pricing exact check, state machine enforcement, and payment verification/refund integrity', async () => {
  const customerToken = await loginCustomer('9876543210');
  const otherCustomerToken = await loginCustomer('9123456789');
  const adminToken = await loginAdmin();

  const createRes = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'order_pay_flow_1',
      customerName: 'Ravi Kumar',
      houseNo: '14-8',
      streetLocality: 'Sai Baba Temple Road',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_milk', variantType: 'FULL', quantity: 3 }],
    },
  });
  assert.equal(createRes.status, 201);
  const orderNumber = createRes.json.orderNumber;
  assert.equal(createRes.json.totalInr, 225);

  // Deduplication on same idempotencyKey
  const dupRes = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'order_pay_flow_1',
      customerName: 'Ravi Kumar',
      houseNo: '14-8',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_milk', variantType: 'FULL', quantity: 3 }],
    },
  });
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.json.deduplicated, true);

  // Customer B cannot submit UTR for Customer A's order
  const crossUserUtr = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${otherCustomerToken}` },
    body: { action: 'verify_upi_utr', orderNumber, utrNumber: 'UTR4291882019' },
  });
  assert.equal(crossUserUtr.status, 403);

  // Customer submitting UTR marks UTR_SUBMITTED (signatureVerified: false), NOT VERIFIED!
  const custUtr = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'verify_upi_utr', orderNumber, utrNumber: 'UTR4291882019' },
  });
  assert.equal(custUtr.status, 200);
  assert.equal(custUtr.json.status, 'UTR_SUBMITTED');
  assert.equal(custUtr.json.signatureVerified, false);
  assert.equal(dbState.payment_transactions[0].status, 'UTR_SUBMITTED');
  assert.equal(dbState.payment_transactions[0].signature_verified, false);

  // Cancelling an UNVERIFIED (UTR_SUBMITTED) order restores stock and does NOT create refund_requests
  const cancelUnpaid = await invokeHandler(ordersHandler, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'request_cancellation', orderNumber, reason: 'Changed mind before verification' },
  });
  assert.equal(cancelUnpaid.status, 200);
  assert.equal(cancelUnpaid.json.refundStatus, 'NONE');
  assert.equal(dbState.refund_requests.length, 0);
  assert.equal(dbState.products[0].stock_qty, 10);

  // Cancelled order cannot transition to DELIVERED
  const badTransition = await invokeHandler(ordersHandler, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${adminToken}` },
    body: { action: 'advance_status', orderNumber, nextStatus: 'DELIVERED' },
  });
  assert.equal(badTransition.status, 409);

  // Second order: Verified via signed HMAC webhook, then cancelled -> creates refund_requests
  const createRes2 = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'order_pay_flow_2',
      customerName: 'Ravi Kumar',
      houseNo: '14-8',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_ghee', variantType: 'FULL', quantity: 1 }],
    },
  });
  assert.equal(createRes2.status, 201);
  const order2 = createRes2.json.orderNumber;

  // Reject webhook with bad HMAC signature
  const badWebhookPayload = JSON.stringify({
    orderNumber: order2,
    utrNumber: 'UTR9988776655',
    amountInr: 850,
    status: 'VERIFIED',
  });
  const badSigRes = await invokeHandler(paymentsHandler, {
    method: 'PUT',
    headers: {
      origin: 'https://gateway.webhook.provider',
      'x-vsr-signature': 'deadbeef',
    },
    body: badWebhookPayload,
  });
  assert.equal(badSigRes.status, 401);

  // Reject webhook with mismatched amount even with valid HMAC
  const mismatchPayload = JSON.stringify({
    orderNumber: order2,
    utrNumber: 'UTR9988776655',
    amountInr: 1,
    status: 'VERIFIED',
  });
  const mismatchSig = crypto
    .createHmac('sha256', process.env.WEBHOOK_SIGNING_SECRET)
    .update(mismatchPayload)
    .digest('hex');
  const mismatchRes = await invokeHandler(paymentsHandler, {
    method: 'PUT',
    headers: { 'x-vsr-signature': mismatchSig },
    body: mismatchPayload,
  });
  assert.equal(mismatchRes.status, 400);

  // Valid signed webhook reconciles payment
  const okPayload = JSON.stringify({
    orderNumber: order2,
    utrNumber: 'UTR9988776655',
    amountInr: 850,
    status: 'VERIFIED',
  });
  const okSig = crypto
    .createHmac('sha256', process.env.WEBHOOK_SIGNING_SECRET)
    .update(okPayload)
    .digest('hex');
  const okWebhook = await invokeHandler(paymentsHandler, {
    method: 'PUT',
    headers: {
      origin: 'https://gateway.webhook.provider',
      'x-vsr-signature': okSig,
    },
    body: okPayload,
  });
  assert.equal(okWebhook.status, 200);
  assert.equal(okWebhook.json.signatureVerified, true);

  // Cancelling VERIFIED order logs refund_requests
  const cancelPaid = await invokeHandler(ordersHandler, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'request_cancellation', orderNumber: order2, reason: 'Travelling out of town' },
  });
  assert.equal(cancelPaid.status, 200);
  assert.equal(cancelPaid.json.refundStatus, 'REQUESTED');
  assert.equal(dbState.refund_requests.length, 1);

  // Admin processes refund; double-refund blocked
  const processRefund = await invokeHandler(ordersHandler, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${adminToken}` },
    body: {
      action: 'decide_refund',
      orderNumber: order2,
      decision: 'PROCESSED',
      adminNote: 'Sent back via UPI',
    },
  });
  assert.equal(processRefund.status, 200);

  const doubleRefund = await invokeHandler(ordersHandler, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${adminToken}` },
    body: {
      action: 'decide_refund',
      orderNumber: order2,
      decision: 'PROCESSED',
      adminNote: 'Duplicate attempt',
    },
  });
  assert.equal(doubleRefund.status, 409);
});

test('Subscriptions validate live pricing/PIN zones and customer enquiries enforce rate limits + admin resolution', async () => {
  const customerToken = await loginCustomer('9876543210');
  const adminToken = await loginAdmin();

  const badSub = await invokeHandler(subscriptionsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      productId: 'prod_milk',
      variantType: 'FULL',
      quantity: 2,
      frequency: 'DAILY',
      slot: 'MORNING',
      customerName: 'Ravi',
      houseNo: '12-1',
      pinCode: '500001',
      startDate: '2026-12-10',
    },
  });
  assert.equal(badSub.status, 400);

  const okSub = await invokeHandler(subscriptionsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      productId: 'prod_milk',
      variantType: 'HALF',
      quantity: 2,
      frequency: 'DAILY',
      slot: 'MORNING',
      customerName: 'Ravi',
      houseNo: '12-1',
      streetLocality: 'Trunk Road',
      pinCode: '524201',
      startDate: '2026-12-10',
    },
  });
  assert.equal(okSub.status, 201);
  assert.equal(okSub.json.subscription.unit_price_inr, 37);

  // Public enquiry submission works and is persisted; admin can resolve
  const enqRes = await invokeHandler(customerHandler, {
    method: 'POST',
    body: {
      action: 'submit_enquiry',
      customerName: 'Sita',
      phone: '9876543211',
      category: 'Bulk Order',
      message: 'Need 20L buffalo milk for function',
    },
  });
  assert.equal(enqRes.status, 201);
  const enqId = enqRes.json.enquiry.id;

  const custResolve = await invokeHandler(customerHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'resolve_enquiry', id: enqId },
  });
  assert.equal(custResolve.status, 403);

  const adminResolve = await invokeHandler(customerHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${adminToken}` },
    body: { action: 'resolve_enquiry', id: enqId },
  });
  assert.equal(adminResolve.status, 200);
  assert.equal(dbState.enquiries[0].status, 'Resolved');
});

test('Multi-channel live OTP: Fast2SMS, WhatsApp template fallback, Resend email fallback, and preview fallback', async () => {
  // 1) Fast2SMS success omits previewOtp and reports SMS_FAST2SMS
  process.env.FAST2SMS_API_KEY = 'test-fast2sms-key';
  const calls = [];
  externalFetchHandler = async (urlStr, _init, body) => {
    calls.push({ urlStr, body });
    if (urlStr.includes('fast2sms.com')) {
      return new Response(JSON.stringify({ return: true, request_id: 'f2s_1' }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false }), { status: 500 });
  };
  const smsRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543210' },
  });
  assert.equal(smsRes.status, 200);
  assert.equal(smsRes.json.deliveryMode, 'SMS_FAST2SMS');
  assert.equal(smsRes.json.previewOtp, undefined);
  assert.equal(calls.length, 1);

  // 2) Fast2SMS failure falls back to WhatsApp Authentication Template
  process.env.WHATSAPP_CLOUD_TOKEN = 'wa-token';
  process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
  process.env.WHATSAPP_OTP_TEMPLATE_NAME = 'vsr_login_otp';
  const waPayloads = [];
  externalFetchHandler = async (urlStr, _init, body) => {
    if (urlStr.includes('fast2sms.com')) {
      return new Response(JSON.stringify({ return: false, message: 'Quota exceeded' }), { status: 429 });
    }
    if (urlStr.includes('graph.facebook.com')) {
      waPayloads.push(body);
      return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 });
    }
    return new Response('{}', { status: 500 });
  };
  const waRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543212' },
  });
  assert.equal(waRes.status, 200);
  assert.equal(waRes.json.deliveryMode, 'WHATSAPP_CLOUD');
  assert.equal(waRes.json.previewOtp, undefined);
  assert.equal(waPayloads.length, 1);
  assert.equal(waPayloads[0].type, 'template');
  assert.equal(waPayloads[0].template.name, 'vsr_login_otp');

  // 3) No SMS/WhatsApp configured + email & RESEND_API_KEY sends Email OTP
  clearOtpEnv();
  process.env.RESEND_API_KEY = 're_test_key';
  externalFetchHandler = async (urlStr) => {
    if (urlStr.includes('api.resend.com')) {
      return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 });
    }
    return new Response('{}', { status: 500 });
  };
  const emailRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543213', email: 'ravi@example.com' },
  });
  assert.equal(emailRes.status, 200);
  assert.equal(emailRes.json.deliveryMode, 'EMAIL');
  assert.equal(emailRes.json.previewOtp, undefined);

  // 4) All configured providers fail -> returns previewOtp and diagnostic deliveryNote
  process.env.FAST2SMS_API_KEY = 'test-fast2sms-key';
  externalFetchHandler = async () => new Response(JSON.stringify({ return: false }), { status: 502 });
  const failRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543214', email: 'ravi@example.com' },
  });
  assert.equal(failRes.status, 200);
  assert.equal(failRes.json.deliveryMode, 'PREVIEW');
  assert.match(failRes.json.previewOtp, /^\d{6}$/);
  assert.match(failRes.json.deliveryNote, /error/i);
});

test('OTP verification falls back to otp_challenges DB row if signing secret rotates across cold starts', async () => {
  process.env.SESSION_SIGNING_SECRET = 'secret-cold-start-A';
  const sendRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543215' },
  });
  assert.equal(sendRes.status, 200);
  assert.match(sendRes.json.previewOtp, /^\d{6}$/);

  // Simulate another serverless instance with a rotated ephemeral secret
  process.env.SESSION_SIGNING_SECRET = 'secret-cold-start-B';
  const verifyRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9876543215',
      otpCode: sendRes.json.previewOtp,
      challengeToken: sendRes.json.challengeToken,
      name: 'Cold Start User',
    },
  });
  assert.equal(verifyRes.status, 200);
  assert.ok(verifyRes.json.token);
  assert.ok(dbState.otp_challenges[0].consumed_at);
});

test('Payment switch_to_cod, admin_verify_upi on PENDING + duplicate UTR 409, delivery settlement & multi-item compact idempotencyKey', async () => {
  const customerToken = await loginCustomer('9876543210');
  const adminToken = await loginAdmin();

  // Multi-item order with compact alphanumeric idempotencyKey matching StoreContext format
  const multiRes = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'idem_9876543210_524201_a1b2c3d4e5f6_123456',
      customerName: 'Ravi Kumar',
      houseNo: '10-2',
      streetLocality: 'Trunk Road',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [
        { productId: 'prod_milk', variantType: 'FULL', quantity: 2 },
        { productId: 'prod_ghee', variantType: 'HALF', quantity: 1 },
      ],
    },
  });
  assert.equal(multiRes.status, 201);
  const upiOrder1 = multiRes.json.orderNumber;
  assert.equal(multiRes.json.totalInr, 575); // 2*75 + 425

  // Switch PENDING UPI order to COD
  const toCod = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'switch_to_cod', orderNumber: upiOrder1 },
  });
  assert.equal(toCod.status, 200);
  assert.equal(toCod.json.method, 'COD');
  assert.equal(toCod.json.status, 'PENDING');
  assert.equal(dbState.orders.find((o) => o.order_number === upiOrder1).payment_method, 'COD');
  assert.ok(
    dbState.order_timeline.some(
      (t) => t.order_number === upiOrder1 && /Cash on Delivery/i.test(t.note),
    ),
  );

  // Advance COD order to DELIVERED -> auto-settles as Paid / Settled
  for (const nextStatus of ['CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
    const adv = await invokeHandler(ordersHandler, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { action: 'advance_status', orderNumber: upiOrder1, nextStatus },
    });
    assert.equal(adv.status, 200);
  }
  const deliveredCod = dbState.orders.find((o) => o.order_number === upiOrder1);
  assert.equal(deliveredCod.payment_status, 'Paid / Settled');
  assert.equal(deliveredCod.delivery_progress, 1);
  assert.match(deliveredCod.tracking_checkpoint, /Delivered fresh/i);

  // Create second UPI order: deliver WITHOUT verifying UPI -> must NOT mark Paid / Settled
  const upiRes2 = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'idem_9876543210_524201_b2c3d4e5f6a1_123457',
      customerName: 'Ravi Kumar',
      houseNo: '10-2',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_milk', variantType: 'FULL', quantity: 1 }],
    },
  });
  assert.equal(upiRes2.status, 201);
  const upiOrder2 = upiRes2.json.orderNumber;

  let lastAdv;
  for (const nextStatus of ['CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
    lastAdv = await invokeHandler(ordersHandler, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { action: 'advance_status', orderNumber: upiOrder2, nextStatus },
    });
    assert.equal(lastAdv.status, 200);
  }
  assert.equal(lastAdv.json.paymentUnverifiedWarning, true);
  const deliveredUnpaidUpi = dbState.orders.find((o) => o.order_number === upiOrder2);
  assert.notEqual(deliveredUnpaidUpi.payment_status, 'Paid / Settled');
  assert.equal(deliveredUnpaidUpi.delivery_progress, 1);

  // Admin can directly verify a PENDING UPI order with a UTR
  const adminVerify1 = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${adminToken}` },
    body: { action: 'admin_verify_upi', orderNumber: upiOrder2, utrNumber: 'UTR554433221100' },
  });
  assert.equal(adminVerify1.status, 200);
  assert.equal(adminVerify1.json.status, 'VERIFIED');

  // Cannot switch an already-VERIFIED UPI order to COD
  const verifiedToCod = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'switch_to_cod', orderNumber: upiOrder2 },
  });
  assert.equal(verifiedToCod.status, 409);

  // Third UPI order: reusing same UTR in admin_verify_upi must return 409
  const upiRes3 = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'idem_9876543210_524201_c3d4e5f6a1b2_123458',
      customerName: 'Ravi Kumar',
      houseNo: '10-2',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_milk', variantType: 'HALF', quantity: 1 }],
    },
  });
  assert.equal(upiRes3.status, 201);
  const dupUtrAdmin = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${adminToken}` },
    body: {
      action: 'admin_verify_upi',
      orderNumber: upiRes3.json.orderNumber,
      utrNumber: 'UTR554433221100',
    },
  });
  assert.equal(dupUtrAdmin.status, 409);
});

test('2Factor.in SMS OTP and Razorpay live order verification + HTTP POST webhook reconciliation', async () => {
  // 1) 2Factor.in SMS OTP dispatch
  process.env.TWOFACTOR_API_KEY = 'tf-test-key';
  externalFetchHandler = async (urlStr) => {
    if (urlStr.includes('2factor.in')) {
      return new Response(JSON.stringify({ Status: 'Success', Details: 'sess-123' }), { status: 200 });
    }
    return new Response('{}', { status: 500 });
  };
  const tfRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543219' },
  });
  assert.equal(tfRes.status, 200);
  assert.equal(tfRes.json.deliveryMode, 'SMS_TWOFACTOR');
  assert.equal(tfRes.json.previewOtp, undefined);

  delete process.env.TWOFACTOR_API_KEY;
  externalFetchHandler = null;

  // 2) Razorpay create order + verify_razorpay_payment HMAC
  process.env.RAZORPAY_KEY_ID = 'rzp_live_testkey';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_secret_vsr_test';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_secret_vsr_test';

  const customerToken = await loginCustomer('9876543210');
  const ordRes = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'idem_9876543210_524201_rzporder0001_999',
      customerName: 'Ravi Kumar',
      houseNo: '14-8',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_milk', variantType: 'FULL', quantity: 2 }],
    },
  });
  assert.equal(ordRes.status, 201);
  const orderNum1 = ordRes.json.orderNumber;

  externalFetchHandler = async (urlStr) => {
    if (urlStr === 'https://api.razorpay.com/v1/orders') {
      return new Response(
        JSON.stringify({ id: 'order_TestRzp12345', amount: 15000, currency: 'INR' }),
        { status: 200 },
      );
    }
    if (urlStr.startsWith('https://api.razorpay.com/v1/payments/pay_TestPay12345')) {
      return new Response(
        JSON.stringify({
          id: 'pay_TestPay12345',
          order_id: 'order_TestRzp12345',
          amount: 15000,
          status: 'captured',
          notes: { orderNumber: orderNum1 },
        }),
        { status: 200 },
      );
    }
    return new Response('{}', { status: 404 });
  };

  const createRzp = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: { action: 'create_razorpay_order', orderNumber: orderNum1 },
  });
  assert.equal(createRzp.status, 200);
  assert.equal(createRzp.json.razorpayOrderId, 'order_TestRzp12345');
  assert.equal(createRzp.json.amountPaise, 15000);

  const validSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update('order_TestRzp12345|pay_TestPay12345')
    .digest('hex');

  const verifyRzp = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      action: 'verify_razorpay_payment',
      orderNumber: orderNum1,
      razorpayOrderId: 'order_TestRzp12345',
      razorpayPaymentId: 'pay_TestPay12345',
      razorpaySignature: validSig,
    },
  });
  assert.equal(verifyRzp.status, 200);
  assert.equal(verifyRzp.json.status, 'VERIFIED');
  assert.equal(verifyRzp.json.signatureVerified, true);

  // 3) Real Razorpay webhook delivered via HTTP POST (Razorpay standard)
  const ordRes2 = await invokeHandler(ordersHandler, {
    method: 'POST',
    headers: { authorization: `Bearer ${customerToken}` },
    body: {
      idempotencyKey: 'idem_9876543210_524201_rzporder0002_999',
      customerName: 'Ravi Kumar',
      houseNo: '14-8',
      pinCode: '524201',
      paymentMethod: 'UPI',
      items: [{ productId: 'prod_ghee', variantType: 'HALF', quantity: 1 }],
    },
  });
  assert.equal(ordRes2.status, 201);
  const orderNum2 = ordRes2.json.orderNumber;

  const webhookRaw = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_PostHook98765',
          amount: 42500,
          notes: { orderNumber: orderNum2 },
        },
      },
    },
  });

  // Invalid POST webhook signature rejected with 401
  const badHook = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: {
      origin: 'https://api.razorpay.com',
      'x-razorpay-signature': '0000000000000000000000000000000000000000000000000000000000000000',
    },
    body: webhookRaw,
  });
  assert.equal(badHook.status, 401);

  // Valid POST webhook reconciles order payment automatically
  const hookSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(webhookRaw)
    .digest('hex');
  const okHook = await invokeHandler(paymentsHandler, {
    method: 'POST',
    headers: {
      origin: 'https://api.razorpay.com',
      'x-razorpay-signature': hookSig,
    },
    body: webhookRaw,
  });
  assert.equal(okHook.status, 200);
  assert.equal(okHook.json.status, 'VERIFIED');
  assert.equal(okHook.json.paymentId, 'pay_PostHook98765');

  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
});

function buildSelfSignedTestCertPem(publicKey, privateKey) {
  // Minimal valid ASN.1 DER X.509 v1 certificate signed with SHA256withRSA (zero external binaries)
  const derLen = (len) => {
    if (len < 0x80) return Buffer.from([len]);
    const bytes = [];
    let n = len;
    while (n > 0) {
      bytes.unshift(n & 0xff);
      n >>= 8;
    }
    return Buffer.from([0x80 | bytes.length, ...bytes]);
  };
  const wrap = (tag, buf) => Buffer.concat([Buffer.from([tag]), derLen(buf.length), buf]);
  const seq = (...parts) => wrap(0x30, Buffer.concat(parts));
  const set = (...parts) => wrap(0x31, Buffer.concat(parts));
  const int = (bytes) => wrap(0x02, Buffer.from(bytes));
  const oid = (bytes) => wrap(0x06, Buffer.from(bytes));
  const utf8 = (str) => wrap(0x0c, Buffer.from(str, 'utf8'));
  const utcTime = (str) => wrap(0x17, Buffer.from(str, 'ascii'));
  const bitStr = (buf) => wrap(0x03, Buffer.concat([Buffer.from([0x00]), buf]));

  const sha256WithRsaAlg = seq(
    oid([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b]),
    Buffer.from([0x05, 0x00]),
  );
  const cn = seq(set(seq(oid([0x55, 0x04, 0x03]), utf8('securetoken.system.gserviceaccount.com'))));
  const validity = seq(utcTime('240101000000Z'), utcTime('351231235959Z'));
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' });

  const tbs = seq(int([0x01]), sha256WithRsaAlg, cn, validity, cn, spkiDer);
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(tbs);
  signer.end();
  const sig = signer.sign(privateKey);

  const certDer = seq(tbs, sha256WithRsaAlg, bitStr(sig));
  const b64 = certDer.toString('base64').match(/.{1,64}/g).join('\n');
  return `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----\n`;
}

function signTestRs256Jwt(privateKey, kid, payload) {
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${headerB64}.${payloadB64}`);
  signer.end();
  const sigB64 = signer.sign(privateKey).toString('base64url');
  return `${headerB64}.${payloadB64}.${sigB64}`;
}

test('Firebase Phone Auth RS256 ID token login verifies signature, audience, provider, recency, phone match, and blocks replay', async () => {
  const firebaseAuthLib = require(path.join(outDir, '_lib/firebaseAuth.js'));
  firebaseAuthLib.clearFirebaseCertCacheForTests();
  process.env.FIREBASE_PROJECT_ID = 'gen-lang-client-0673604503';

  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const { privateKey: wrongPrivateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const certPem = buildSelfSignedTestCertPem(publicKey, privateKey);
  const kid = 'test-firebase-kid-1';

  externalFetchHandler = async (urlStr) => {
    if (urlStr.startsWith('https://www.googleapis.com/robot/v1/metadata/x509/securetoken')) {
      return new Response(JSON.stringify({ [kid]: certPem }), {
        status: 200,
        headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' },
      });
    }
    return new Response(JSON.stringify({ error: 'unexpected_url' }), { status: 500 });
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const basePayload = {
    aud: 'gen-lang-client-0673604503',
    iss: 'https://securetoken.google.com/gen-lang-client-0673604503',
    sub: 'fb_uid_kiran_001',
    iat: nowSec - 10,
    exp: nowSec + 3600,
    auth_time: nowSec - 15,
    phone_number: '+919876543210',
    firebase: { sign_in_provider: 'phone' },
  };

  // GET /api/auth reports firebaseAuthConfigured = true
  const statusRes = await invokeHandler(authHandler, { method: 'GET' });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.json.firebaseAuthConfigured, true);

  // Forged signature rejected (401)
  const forgedJwt = signTestRs256Jwt(wrongPrivateKey, kid, basePayload);
  const forgedRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: forgedJwt, phone: '9876543210' },
  });
  assert.equal(forgedRes.status, 401);

  // Wrong aud / project ID rejected (401)
  const wrongAudJwt = signTestRs256Jwt(privateKey, kid, { ...basePayload, aud: 'other-project', iss: 'https://securetoken.google.com/other-project' });
  const wrongAudRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: wrongAudJwt, phone: '9876543210' },
  });
  assert.equal(wrongAudRes.status, 401);

  // Non-phone provider (anonymous) rejected (403)
  const anonJwt = signTestRs256Jwt(privateKey, kid, { ...basePayload, firebase: { sign_in_provider: 'anonymous' } });
  const anonRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: anonJwt, phone: '9876543210' },
  });
  assert.equal(anonRes.status, 403);

  // Stale auth_time (>10 min old) rejected (401)
  const staleJwt = signTestRs256Jwt(privateKey, kid, { ...basePayload, auth_time: nowSec - 900 });
  const staleRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: staleJwt, phone: '9876543210' },
  });
  assert.equal(staleRes.status, 401);

  // Cross-number spoof (body.phone !== token phone_number) rejected (403)
  const mismatchJwt = signTestRs256Jwt(privateKey, kid, { ...basePayload, iat: nowSec - 8 });
  const mismatchRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: mismatchJwt, phone: '9123456789' },
  });
  assert.equal(mismatchRes.status, 403);

  // Valid token mints VSR customer session token strictly for verified phone
  const validJwt = signTestRs256Jwt(privateKey, kid, { ...basePayload, iat: nowSec - 5 });
  const okRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: validJwt, phone: '9876543210', name: 'Kiran' },
  });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.json.ok, true);
  assert.equal(okRes.json.phone, '9876543210');
  assert.equal(okRes.json.authProvider, 'firebase_phone');
  assert.ok(okRes.json.token);

  // Exact same Firebase ID token cannot be replayed (401)
  const replayRes = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_firebase_login', idToken: validJwt, phone: '9876543210' },
  });
  assert.equal(replayRes.status, 401);

  delete process.env.FIREBASE_PROJECT_ID;
  firebaseAuthLib.clearFirebaseCertCacheForTests();
});

test('OTP challenges strictly bind to one phone number, supersede older OTPs on resend, and respect ALLOW_PREVIEW_OTP=false', async () => {
  // Send first OTP to Phone A
  const first = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543210' },
  });
  assert.equal(first.status, 200);

  // Cross-phone verification using Phone A's challengeToken for Phone B is rejected (401)
  const crossPhone = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9123456789',
      otpCode: first.json.previewOtp,
      challengeToken: first.json.challengeToken,
    },
  });
  assert.equal(crossPhone.status, 401);

  // Resending OTP for Phone A supersedes the earlier OTP challenge
  const second = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9876543210' },
  });
  assert.equal(second.status, 200);

  const staleFirstVerify = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9876543210',
      otpCode: first.json.previewOtp,
      challengeToken: first.json.challengeToken,
    },
  });
  assert.equal(staleFirstVerify.status, 401);

  const latestVerify = await invokeHandler(authHandler, {
    method: 'POST',
    body: {
      action: 'customer_verify_otp',
      phone: '9876543210',
      otpCode: second.json.previewOtp,
      challengeToken: second.json.challengeToken,
    },
  });
  assert.equal(latestVerify.status, 200);

  // ALLOW_PREVIEW_OTP=false blocks preview OTP response when no live gateway is configured
  process.env.ALLOW_PREVIEW_OTP = 'false';
  const blockedPreview = await invokeHandler(authHandler, {
    method: 'POST',
    body: { action: 'customer_send_otp', phone: '9123456789' },
  });
  assert.equal(blockedPreview.status, 503);
  assert.equal(blockedPreview.json.previewOtp, undefined);
  delete process.env.ALLOW_PREVIEW_OTP;
});


