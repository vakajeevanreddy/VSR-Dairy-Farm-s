import { isValidSafeId } from './security';

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
  configured: boolean;
}

export function getSupabaseConfig(): SupabaseConfig {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    url,
    serviceRoleKey,
    configured: Boolean(url && serviceRoleKey),
  };
}

export async function sbRequest<T = unknown>(
  tablePath: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    query?: Record<string, string>;
    body?: unknown;
    prefer?: string;
  } = {},
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    return { ok: false, status: 503, data: null, error: 'Supabase not configured' };
  }

  const target = new URL(`${cfg.url}/rest/v1/${tablePath.replace(/^\/+/, '')}`);
  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      target.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    apikey: cfg.serviceRoleKey,
    Authorization: `Bearer ${cfg.serviceRoleKey}`,
    'Content-Type': 'application/json',
  };
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }

  let response: Response;
  try {
    response = await fetch(target.toString(), {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Database request timed out';
    return { ok: false, status: 503, data: null, error: `Database unavailable: ${msg}` };
  }

  const text = await response.text();
  let parsed: T | null = null;
  if (text.trim()) {
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errMsg =
      (parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : text) || `Supabase HTTP ${response.status}`;
    return { ok: false, status: response.status, data: null, error: errMsg };
  }

  return { ok: true, status: response.status, data: parsed };
}

export async function sbRpc<T = unknown>(
  fnName: string,
  params: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    return { ok: false, status: 503, data: null, error: 'Supabase not configured' };
  }
  if (!isValidSafeId(fnName)) {
    return { ok: false, status: 400, data: null, error: 'Invalid RPC name' };
  }

  const target = `${cfg.url}/rest/v1/rpc/${fnName}`;
  let response: Response;
  try {
    response = await fetch(target, {
      method: 'POST',
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Database RPC timed out';
    return { ok: false, status: 503, data: null, error: `Database unavailable: ${msg}` };
  }

  const text = await response.text();
  let parsed: T | null = null;
  if (text.trim()) {
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errMsg =
      (parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : text) || `Supabase RPC HTTP ${response.status}`;
    return { ok: false, status: response.status, data: null, error: errMsg };
  }

  return { ok: true, status: response.status, data: parsed };
}

export async function writeAuditLog(entry: {
  actorRole: string;
  actorSub: string;
  action: string;
  targetId?: string;
  details?: Record<string, unknown>;
}) {
  try {
    await sbRequest('audit_logs', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        actor_role: entry.actorRole,
        actor_sub: entry.actorSub,
        action: entry.action,
        target_id: entry.targetId || '',
        details_json: entry.details || {},
      },
    });
  } catch {
    // Non-blocking audit log best-effort
  }
}
