import type { IncomingMessage, ServerResponse } from 'node:http';
import { applyApiHeaders, sendJson } from './_lib/security';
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

  const smsProviders: string[] = [];
  if ((process.env.FAST2SMS_API_KEY || '').trim()) smsProviders.push('fast2sms');
  if ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_TEMPLATE_ID || '').trim()) {
    smsProviders.push('msg91');
  }
  if (
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
    (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
    (process.env.TWILIO_FROM_NUMBER || '').trim()
  ) {
    smsProviders.push('twilio');
  }

  sendJson(res, 200, {
    ok: true,
    service: 'vsr-dairy-farms-api',
    supabaseConfigured: db.configured,
    supabaseReachable: dbReachable,
    smsOtpConfigured: smsProviders.length > 0,
    smsOtpProviders: smsProviders,
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    whatsappTemplateConfigured: Boolean((process.env.WHATSAPP_OTP_TEMPLATE_NAME || '').trim()),
    emailConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
    sessionSecretConfigured: Boolean((process.env.SESSION_SIGNING_SECRET || '').trim()),
    adminEnvConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
    webhookSecretConfigured: Boolean((process.env.WEBHOOK_SIGNING_SECRET || '').trim()),
    timestamp: new Date().toISOString(),
  });
}
