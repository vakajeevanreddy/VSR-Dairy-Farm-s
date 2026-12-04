export interface ApiResult<T> {
  ok: boolean;
  status: number;
  fallback: boolean;
  data?: T;
  error?: string;
}

export async function apiRequest<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    token?: string | null;
  } = {},
): Promise<ApiResult<T>> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'VSR-Web',
    };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    const resp = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    // Only fall back to offline preview mode when the response is not JSON (e.g. Vite static 404 HTML page)
    if (!contentType.includes('application/json')) {
      return { ok: false, status: resp.status, fallback: true };
    }

    let parsed: (T & { ok?: boolean; error?: string }) | null = null;
    try {
      parsed = (await resp.json()) as T & { ok?: boolean; error?: string };
    } catch {
      return { ok: false, status: resp.status, fallback: true };
    }

    // Explicit unconfigured-database signal allows preview fallback on static deployments without Supabase
    if (resp.status === 503 && parsed?.error === 'Database not configured') {
      return {
        ok: false,
        status: resp.status,
        fallback: true,
        error: parsed.error,
      };
    }

    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        fallback: false,
        error: parsed?.error || `Request failed (${resp.status})`,
      };
    }
    return { ok: true, status: resp.status, fallback: false, data: parsed ?? undefined };
  } catch {
    return { ok: false, status: 0, fallback: true };
  }
}
