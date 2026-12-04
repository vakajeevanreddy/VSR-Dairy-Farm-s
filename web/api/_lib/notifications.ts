import { sbRequest } from './supabase';
import { normalizeIndianPhone } from './security';
import { sendTransactionalSms, type TransactionalSmsResult } from './sms';

export interface NotificationDispatchInput {
  recipientRole: 'CUSTOMER' | 'OWNER' | 'ADMIN';
  recipientContact: string;
  recipientEmail?: string;
  eventType: string;
  title: string;
  message: string;
  templateParams?: string[];
  smsTemplateVars?: Record<string, string>;
}

export interface NotificationDispatchResult {
  smsStatus: 'SENT' | 'SKIPPED' | 'FAILED';
  smsProvider?: string;
  smsReason?: string;
  waStatus: 'SENT' | 'SKIPPED' | 'FAILED';
  waReason?: string;
  emailStatus: 'SENT' | 'SKIPPED' | 'FAILED';
  emailReason?: string;
  anyLiveSent: boolean;
}

function timeoutSignal(ms = 7000): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(ms)
    : undefined;
}

async function extractErrorDetail(resp: Response): Promise<string> {
  try {
    const text = await resp.text();
    if (!text.trim()) return `HTTP ${resp.status}`;
    const parsed = JSON.parse(text) as { error?: { message?: string }; message?: string };
    const msg = parsed?.error?.message || parsed?.message;
    return msg ? String(msg).slice(0, 140) : `HTTP ${resp.status}`;
  } catch {
    return `HTTP ${resp.status}`;
  }
}

async function sendWhatsAppCloud(
  phoneTenDigits: string,
  textBody: string,
  eventType: string,
  templateParams?: string[],
): Promise<{ status: 'SENT' | 'SKIPPED' | 'FAILED'; reason?: string }> {
  const token = (process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !phoneNumberId) return { status: 'SKIPPED' };

  const clean = normalizeIndianPhone(phoneTenDigits);
  if (clean.length !== 10) return { status: 'SKIPPED' };

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const templateLang = (process.env.WHATSAPP_OTP_TEMPLATE_LANG || 'en_US').trim();
  const deliveredTpl = (process.env.WHATSAPP_DELIVERED_TEMPLATE_NAME || '').trim();
  const orderTpl = (process.env.WHATSAPP_ORDER_TEMPLATE_NAME || '').trim();
  const chosenTemplate =
    eventType === 'ORDER_DELIVERED' || eventType === 'OWNER_DELIVERY_ALERT'
      ? deliveredTpl || orderTpl
      : eventType.startsWith('ORDER_') || eventType.startsWith('PAYMENT_')
        ? orderTpl
        : '';

  // 1) Prefer approved Meta Utility Template so business-initiated messages reach customers outside 24h chat window
  if (chosenTemplate) {
    const params = (templateParams && templateParams.length > 0 ? templateParams : [textBody.slice(0, 220)]).map(
      (p) => ({ type: 'text', text: String(p).slice(0, 220) }),
    );
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: `91${clean}`,
          type: 'template',
          template: {
            name: chosenTemplate,
            language: { code: templateLang },
            components: [{ type: 'body', parameters: params }],
          },
        }),
        signal: timeoutSignal(7000),
      });
      if (resp.ok) return { status: 'SENT' };
      const detail = await extractErrorDetail(resp);
      // Fall through to plain text attempt inside an open 24h window before reporting failure
      const fallback = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: `91${clean}`,
          type: 'text',
          text: { body: textBody.slice(0, 1000) },
        }),
        signal: timeoutSignal(7000),
      });
      if (fallback.ok) return { status: 'SENT' };
      return { status: 'FAILED', reason: `WhatsApp template: ${detail}` };
    } catch {
      return { status: 'FAILED', reason: 'WhatsApp Cloud network timeout' };
    }
  }

  // 2) Direct text message (succeeds if customer messaged business within 24 hours)
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: `91${clean}`,
        type: 'text',
        text: { body: textBody.slice(0, 1000) },
      }),
      signal: timeoutSignal(7000),
    });
    if (resp.ok) return { status: 'SENT' };
    const detail = await extractErrorDetail(resp);
    return { status: 'FAILED', reason: `WhatsApp: ${detail}` };
  } catch {
    return { status: 'FAILED', reason: 'WhatsApp Cloud network timeout' };
  }
}

async function sendTransactionalEmail(
  toEmail: string | undefined,
  subject: string,
  textBody: string,
): Promise<{ status: 'SENT' | 'SKIPPED' | 'FAILED'; reason?: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'VSR Dairy Farms <orders@vsrdairyfarms.in>').trim();
  const target = (toEmail || '').trim();
  if (!apiKey || !target || !target.includes('@')) return { status: 'SKIPPED' };

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [target],
        subject,
        text: textBody,
      }),
      signal: timeoutSignal(7000),
    });
    if (resp.ok) return { status: 'SENT' };
    const detail = await extractErrorDetail(resp);
    return { status: 'FAILED', reason: `Email: ${detail}` };
  } catch {
    return { status: 'FAILED', reason: 'Email network timeout' };
  }
}

export async function dispatchBusinessNotification(
  input: NotificationDispatchInput,
): Promise<NotificationDispatchResult> {
  const ownerPhone = '8143713538';
  const ownerEmail = (process.env.OWNER_EMAIL || '').trim();
  const targetPhone = normalizeIndianPhone(
    input.recipientRole === 'CUSTOMER' ? input.recipientContact : ownerPhone,
  );
  const targetEmail =
    input.recipientRole === 'CUSTOMER' ? input.recipientEmail : ownerEmail || input.recipientEmail;

  const smsBody = `VSR Dairy Farms: ${input.message}`.slice(0, 320);

  const [smsRes, waRes, emailRes] = await Promise.all([
    targetPhone.length === 10
      ? sendTransactionalSms(targetPhone, smsBody, input.smsTemplateVars)
      : Promise.resolve<TransactionalSmsResult>({ status: 'SKIPPED' }),
    sendWhatsAppCloud(
      targetPhone,
      `${input.title}\n\n${input.message}`,
      input.eventType,
      input.templateParams,
    ),
    sendTransactionalEmail(targetEmail, `VSR Dairy Farms • ${input.title}`, input.message),
  ]);

  const anyLiveSent =
    smsRes.status === 'SENT' || waRes.status === 'SENT' || emailRes.status === 'SENT';

  const baseRecords = [
    {
      recipient_role: input.recipientRole,
      recipient_contact: targetPhone || input.recipientContact,
      channel: 'IN_APP',
      event_type: input.eventType,
      title: input.title,
      message: input.message,
      delivery_status: anyLiveSent ? 'DELIVERED' : 'IN_APP_ONLY',
      is_read: false,
    },
  ];

  if (waRes.status !== 'SKIPPED') {
    baseRecords.push({
      recipient_role: input.recipientRole,
      recipient_contact: targetPhone || input.recipientContact,
      channel: 'WHATSAPP_CLOUD',
      event_type: input.eventType,
      title: input.title,
      message: waRes.reason ? `${input.message} [${waRes.reason}]` : input.message,
      delivery_status: waRes.status,
      is_read: false,
    });
  }

  if (emailRes.status !== 'SKIPPED') {
    baseRecords.push({
      recipient_role: input.recipientRole,
      recipient_contact: targetEmail || targetPhone || input.recipientContact,
      channel: 'EMAIL',
      event_type: input.eventType,
      title: input.title,
      message: emailRes.reason ? `${input.message} [${emailRes.reason}]` : input.message,
      delivery_status: emailRes.status,
      is_read: false,
    });
  }

  const allRecords =
    smsRes.status !== 'SKIPPED'
      ? [
          ...baseRecords,
          {
            recipient_role: input.recipientRole,
            recipient_contact: targetPhone || input.recipientContact,
            channel: 'SMS',
            event_type: input.eventType,
            title: input.title,
            message: smsRes.reason
              ? `${input.message} [${smsRes.reason}]`
              : smsRes.provider
                ? `${input.message} [via ${smsRes.provider}]`
                : input.message,
            delivery_status: smsRes.status,
            is_read: false,
          },
        ]
      : baseRecords;

  const insertRes = await sbRequest('notifications_log', {
    method: 'POST',
    body: allRecords,
    prefer: 'return=minimal',
  });

  // Backwards compatibility: if migration 003 hasn't expanded channel CHECK constraint yet, retry without SMS row
  if (!insertRes.ok && smsRes.status !== 'SKIPPED' && (insertRes.status === 400 || insertRes.status === 409)) {
    const fallbackRecords = baseRecords.map((r, i) =>
      i === 0 ? { ...r, delivery_status: `SMS_${smsRes.status}` } : r,
    );
    await sbRequest('notifications_log', {
      method: 'POST',
      body: fallbackRecords,
      prefer: 'return=minimal',
    });
  }

  return {
    smsStatus: smsRes.status,
    smsProvider: smsRes.provider,
    smsReason: smsRes.reason,
    waStatus: waRes.status,
    waReason: waRes.reason,
    emailStatus: emailRes.status,
    emailReason: emailRes.reason,
    anyLiveSent,
  };
}
