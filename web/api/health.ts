import type { IncomingMessage, ServerResponse } from 'node:http';
import { isFirebaseServerConfigured } from './_lib/firebaseAuth';
import { applyApiHeaders, sendJson } from './_lib/security';
import { getConfiguredOtpSmsProviders, getConfiguredTransactionalSmsProviders } from './_lib/sms';
import { getSupabaseConfig, sbRequest } from './_lib/supabase';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (applyApiHeaders(req, res)) return;
  const db = getSupabaseConfig();
  let dbReachable = false;

  if (db.configured) {
    const ping = await sbRequest<Array<{ id: string }>>('products', {
      query: { select: 'id', limit: '1' },
    });
    dbReachable = ping.ok;
  }

  const smsProviders = getConfiguredOtpSmsProviders();
  const transactionalSmsProviders = getConfiguredTransactionalSmsProviders();
  const razorpayConfigured = Boolean(
    (process.env.RAZORPAY_KEY_ID || '').trim() && (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  );
  const firebaseAuthConfigured = isFirebaseServerConfigured();

  sendJson(res, 200, {
    ok: true,
    service: 'vsr-dairy-farms-api',
    supabaseConfigured: db.configured,
    supabaseReachable: dbReachable,
    firebaseAuthConfigured,
    firebaseProjectIdConfigured: Boolean((process.env.FIREBASE_PROJECT_ID || '').trim()),
    smsOtpConfigured: smsProviders.length > 0,
    smsOtpProviders: smsProviders,
    transactionalSmsConfigured: transactionalSmsProviders.length > 0,
    transactionalSmsProviders,
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    whatsappTemplateConfigured: Boolean((process.env.WHATSAPP_OTP_TEMPLATE_NAME || '').trim()),
    whatsappOrderTemplateConfigured: Boolean((process.env.WHATSAPP_ORDER_TEMPLATE_NAME || '').trim()),
    whatsappDeliveredTemplateConfigured: Boolean((process.env.WHATSAPP_DELIVERED_TEMPLATE_NAME || '').trim()),
    emailConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
    razorpayConfigured,
    razorpayWebhookConfigured: Boolean((process.env.RAZORPAY_WEBHOOK_SECRET || '').trim()),
    sessionSecretConfigured: Boolean((process.env.SESSION_SIGNING_SECRET || '').trim()),
    adminEnvConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
    webhookSecretConfigured: Boolean((process.env.WEBHOOK_SIGNING_SECRET || '').trim()),
    timestamp: new Date().toISOString(),
  });
}
