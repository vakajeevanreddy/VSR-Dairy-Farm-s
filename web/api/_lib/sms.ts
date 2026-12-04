export type SmsOtpMode = 'SMS_FAST2SMS' | 'SMS_TWOFACTOR' | 'SMS_MSG91' | 'SMS_TWILIO';

export interface SmsOtpDispatchResult {
  sent: boolean;
  mode?: SmsOtpMode;
  provider?: string;
  failures: string[];
}

export interface TransactionalSmsResult {
  status: 'SENT' | 'SKIPPED' | 'FAILED';
  provider?: string;
  reason?: string;
}

function timeoutSignal(ms = 7000): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(ms)
    : undefined;
}

async function readJsonSafe(resp: Response): Promise<Record<string, unknown> | null> {
  try {
    const text = await resp.text();
    if (!text.trim()) return null;
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function formatMessageField(val: unknown): string {
  if (typeof val === 'string') return val.trim().slice(0, 140);
  if (Array.isArray(val)) return val.map((v) => String(v)).join(', ').slice(0, 140);
  return '';
}

export function getConfiguredOtpSmsProviders(): string[] {
  const providers: string[] = [];
  if ((process.env.FAST2SMS_API_KEY || '').trim()) providers.push('fast2sms');
  if ((process.env.TWOFACTOR_API_KEY || '').trim()) providers.push('2factor');
  if ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_TEMPLATE_ID || '').trim()) {
    providers.push('msg91');
  }
  if (
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
    (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
    (process.env.TWILIO_FROM_NUMBER || '').trim()
  ) {
    providers.push('twilio');
  }
  return providers;
}

export function getConfiguredTransactionalSmsProviders(): string[] {
  const providers: string[] = [];
  if ((process.env.FAST2SMS_API_KEY || '').trim()) providers.push('fast2sms');
  if ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_FLOW_ID || '').trim()) {
    providers.push('msg91');
  }
  if (
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
    (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
    (process.env.TWILIO_FROM_NUMBER || '').trim()
  ) {
    providers.push('twilio');
  }
  return providers;
}

async function sendFast2SmsRaw(
  payload: Record<string, string>,
): Promise<{ ok: boolean; reason?: string }> {
  const apiKey = (process.env.FAST2SMS_API_KEY || '').trim();
  if (!apiKey) return { ok: false };
  try {
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: timeoutSignal(7000),
    });
    const data = await readJsonSafe(resp);
    // Fast2SMS returns HTTP 200 even on rejected requests with { return: false, message: "..." }
    if (resp.ok && data?.return === true) {
      return { ok: true };
    }
    const detail = formatMessageField(data?.message);
    return {
      ok: false,
      reason: detail ? `Fast2SMS: ${detail}` : `Fast2SMS HTTP ${resp.status}`,
    };
  } catch {
    return { ok: false, reason: 'Fast2SMS network timeout' };
  }
}

async function sendTwoFactorOtp(
  phoneTenDigits: string,
  otpCode: string,
): Promise<{ ok: boolean; reason?: string }> {
  const apiKey = (process.env.TWOFACTOR_API_KEY || '').trim();
  if (!apiKey) return { ok: false };
  const templateName = (process.env.TWOFACTOR_TEMPLATE_NAME || '').trim();
  const baseUrl = `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/${encodeURIComponent(
    `+91${phoneTenDigits}`,
  )}/${encodeURIComponent(otpCode)}`;
  const url = templateName ? `${baseUrl}/${encodeURIComponent(templateName)}` : baseUrl;

  try {
    const resp = await fetch(url, {
      method: 'GET',
      signal: timeoutSignal(7000),
    });
    const data = await readJsonSafe(resp);
    if (resp.ok && String(data?.Status || '').toLowerCase() === 'success') {
      return { ok: true };
    }
    const detail = formatMessageField(data?.Details || data?.message);
    return {
      ok: false,
      reason: detail ? `2Factor: ${detail}` : `2Factor HTTP ${resp.status}`,
    };
  } catch {
    return { ok: false, reason: '2Factor network timeout' };
  }
}

async function sendMsg91Otp(
  phoneTenDigits: string,
  otpCode: string,
): Promise<{ ok: boolean; reason?: string }> {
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
      signal: timeoutSignal(7000),
    });
    const data = await readJsonSafe(resp);
    // MSG91 returns HTTP 200 with { type: "error", message: "..." } on invalid auth/template/balance
    const msgType = String(data?.type || '').toLowerCase();
    if (resp.ok && msgType !== 'error') {
      return { ok: true };
    }
    const detail = formatMessageField(data?.message);
    return {
      ok: false,
      reason: detail ? `MSG91: ${detail}` : `MSG91 HTTP ${resp.status}`,
    };
  } catch {
    return { ok: false, reason: 'MSG91 network timeout' };
  }
}

async function sendMsg91FlowSms(
  phoneTenDigits: string,
  messageText: string,
  templateVars: Record<string, string> = {},
): Promise<{ ok: boolean; reason?: string }> {
  const authKey = (process.env.MSG91_AUTH_KEY || '').trim();
  const flowId = (process.env.MSG91_FLOW_ID || '').trim();
  if (!authKey || !flowId) return { ok: false };
  try {
    const resp = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: flowId,
        short_url: '0',
        recipients: [
          {
            mobiles: `91${phoneTenDigits}`,
            message: messageText.slice(0, 300),
            ...templateVars,
          },
        ],
      }),
      signal: timeoutSignal(7000),
    });
    const data = await readJsonSafe(resp);
    const msgType = String(data?.type || '').toLowerCase();
    if (resp.ok && msgType !== 'error') {
      return { ok: true };
    }
    const detail = formatMessageField(data?.message);
    return {
      ok: false,
      reason: detail ? `MSG91 Flow: ${detail}` : `MSG91 Flow HTTP ${resp.status}`,
    };
  } catch {
    return { ok: false, reason: 'MSG91 Flow network timeout' };
  }
}

async function sendTwilioSms(
  phoneTenDigits: string,
  bodyText: string,
): Promise<{ ok: boolean; reason?: string }> {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const fromNumber = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (!accountSid || !authToken || !fromNumber) return { ok: false };
  try {
    const form = new URLSearchParams({
      To: `+91${phoneTenDigits}`,
      From: fromNumber,
      Body: bodyText.slice(0, 480),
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
        signal: timeoutSignal(7000),
      },
    );
    if (resp.ok) return { ok: true };
    const data = await readJsonSafe(resp);
    const detail = formatMessageField(data?.message);
    return {
      ok: false,
      reason: detail ? `Twilio: ${detail}` : `Twilio HTTP ${resp.status}`,
    };
  } catch {
    return { ok: false, reason: 'Twilio network timeout' };
  }
}

export async function sendOtpSms(
  phoneTenDigits: string,
  otpCode: string,
): Promise<SmsOtpDispatchResult> {
  const failures: string[] = [];

  if ((process.env.FAST2SMS_API_KEY || '').trim()) {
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

    const r = await sendFast2SmsRaw(payload);
    if (r.ok) {
      return { sent: true, mode: 'SMS_FAST2SMS', provider: 'Fast2SMS', failures };
    }
    if (r.reason) failures.push(r.reason);
  }

  if ((process.env.TWOFACTOR_API_KEY || '').trim()) {
    const r = await sendTwoFactorOtp(phoneTenDigits, otpCode);
    if (r.ok) {
      return { sent: true, mode: 'SMS_TWOFACTOR', provider: '2Factor', failures };
    }
    if (r.reason) failures.push(r.reason);
  }

  if ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_TEMPLATE_ID || '').trim()) {
    const r = await sendMsg91Otp(phoneTenDigits, otpCode);
    if (r.ok) {
      return { sent: true, mode: 'SMS_MSG91', provider: 'MSG91', failures };
    }
    if (r.reason) failures.push(r.reason);
  }

  if (
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
    (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
    (process.env.TWILIO_FROM_NUMBER || '').trim()
  ) {
    const r = await sendTwilioSms(
      phoneTenDigits,
      `VSR Dairy Farms login OTP: ${otpCode}. Valid for 3 minutes. Do not share this code.`,
    );
    if (r.ok) {
      return { sent: true, mode: 'SMS_TWILIO', provider: 'Twilio', failures };
    }
    if (r.reason) failures.push(r.reason);
  }

  return { sent: false, failures };
}

export async function sendTransactionalSms(
  phoneTenDigits: string,
  messageText: string,
  templateVars: Record<string, string> = {},
): Promise<TransactionalSmsResult> {
  const failures: string[] = [];
  let attempted = false;

  if ((process.env.FAST2SMS_API_KEY || '').trim()) {
    attempted = true;
    const notifyRoute = (process.env.FAST2SMS_NOTIFY_ROUTE || 'q').trim().toLowerCase();
    const senderId = (process.env.FAST2SMS_SENDER_ID || '').trim();
    const notifyTemplateId = (process.env.FAST2SMS_NOTIFY_TEMPLATE_ID || '').trim();
    const dltVars = Object.values(templateVars).filter(Boolean).join('|') || messageText.slice(0, 120);
    const payload: Record<string, string> =
      notifyRoute === 'dlt' && senderId && notifyTemplateId
        ? {
            route: 'dlt',
            sender_id: senderId,
            message: notifyTemplateId,
            variables_values: dltVars,
            numbers: phoneTenDigits,
          }
        : {
            route: 'q',
            message: messageText.slice(0, 320),
            numbers: phoneTenDigits,
          };

    const r = await sendFast2SmsRaw(payload);
    if (r.ok) return { status: 'SENT', provider: 'Fast2SMS' };
    if (r.reason) failures.push(r.reason);
  }

  if ((process.env.MSG91_AUTH_KEY || '').trim() && (process.env.MSG91_FLOW_ID || '').trim()) {
    attempted = true;
    const r = await sendMsg91FlowSms(phoneTenDigits, messageText, templateVars);
    if (r.ok) return { status: 'SENT', provider: 'MSG91' };
    if (r.reason) failures.push(r.reason);
  }

  if (
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
    (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
    (process.env.TWILIO_FROM_NUMBER || '').trim()
  ) {
    attempted = true;
    const r = await sendTwilioSms(phoneTenDigits, messageText);
    if (r.ok) return { status: 'SENT', provider: 'Twilio' };
    if (r.reason) failures.push(r.reason);
  }

  if (!attempted) {
    return { status: 'SKIPPED' };
  }
  return { status: 'FAILED', reason: failures.join('; ') || 'SMS gateway failed' };
}
