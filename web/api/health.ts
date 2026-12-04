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

  sendJson(res, 200, {
    ok: true,
    service: 'vsr-dairy-farms-api',
    supabaseConfigured: db.configured,
    supabaseReachable: dbReachable,
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    emailConfigured: Boolean(process.env.RESEND_API_KEY),
    adminEnvConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
    webhookSecretConfigured: Boolean((process.env.WEBHOOK_SIGNING_SECRET || '').trim()),
    timestamp: new Date().toISOString(),
  });
}
