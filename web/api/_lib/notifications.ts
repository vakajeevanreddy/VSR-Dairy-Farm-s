import { sbRequest } from './supabase';
import { normalizeIndianPhone } from './security';

export interface NotificationDispatchInput {
  recipientRole: 'CUSTOMER' | 'OWNER' | 'ADMIN';
  recipientContact: string;
  recipientEmail?: string;
  eventType: string;
  title: string;
  message: string;
}

async function sendWhatsAppCloud(phoneTenDigits: string, textBody: string): Promise<'SENT' | 'SKIPPED' | 'FAILED'> {
  const token = (process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !phoneNumberId) return 'SKIPPED';

  const clean = normalizeIndianPhone(phoneTenDigits);
  if (clean.length !== 10) return 'SKIPPED';

  try {
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: `91${clean}`,
        type: 'text',
        text: { body: textBody },
      }),
    });
    return resp.ok ? 'SENT' : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

async function sendTransactionalEmail(
  toEmail: string | undefined,
  subject: string,
  textBody: string,
): Promise<'SENT' | 'SKIPPED' | 'FAILED'> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'VSR Dairy Farms <orders@vsrdairyfarms.in>').trim();
  const target = (toEmail || '').trim();
  if (!apiKey || !target || !target.includes('@')) return 'SKIPPED';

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
    });
    return resp.ok ? 'SENT' : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

export async function dispatchBusinessNotification(input: NotificationDispatchInput) {
  const ownerPhone = '8143713538';
  const ownerEmail = (process.env.OWNER_EMAIL || '').trim();
  const targetPhone = input.recipientRole === 'CUSTOMER' ? input.recipientContact : ownerPhone;
  const targetEmail = input.recipientRole === 'CUSTOMER' ? input.recipientEmail : ownerEmail || input.recipientEmail;

  const [waStatus, emailStatus] = await Promise.all([
    sendWhatsAppCloud(targetPhone, `${input.title}\n\n${input.message}`),
    sendTransactionalEmail(targetEmail, `VSR Dairy Farms • ${input.title}`, input.message),
  ]);

  const records = [
    {
      recipient_role: input.recipientRole,
      recipient_contact: targetPhone,
      channel: 'IN_APP',
      event_type: input.eventType,
      title: input.title,
      message: input.message,
      delivery_status: 'DELIVERED',
      is_read: false,
    },
  ];

  if (waStatus !== 'SKIPPED') {
    records.push({
      recipient_role: input.recipientRole,
      recipient_contact: targetPhone,
      channel: 'WHATSAPP_CLOUD',
      event_type: input.eventType,
      title: input.title,
      message: input.message,
      delivery_status: waStatus,
      is_read: false,
    });
  }

  if (emailStatus !== 'SKIPPED') {
    records.push({
      recipient_role: input.recipientRole,
      recipient_contact: targetEmail || targetPhone,
      channel: 'EMAIL',
      event_type: input.eventType,
      title: input.title,
      message: input.message,
      delivery_status: emailStatus,
      is_read: false,
    });
  }

  await sbRequest('notifications_log', {
    method: 'POST',
    body: records,
    prefer: 'return=minimal',
  });

  return { waStatus, emailStatus };
}
