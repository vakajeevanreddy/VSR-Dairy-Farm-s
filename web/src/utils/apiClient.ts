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

    const contentType = resp.headers.get('content-type') || '';
    if (resp.status === 404 || resp.status === 503 || !contentType.includes('application/json')) {
      return { ok: false, status: resp.status, fallback: true };
    }

    const parsed = (await resp.json()) as T & { ok?: boolean; error?: string };
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        fallback: false,
        error: parsed?.error || `Request failed (${resp.status})`,
      };
    }
    return { ok: true, status: resp.status, fallback: false, data: parsed };
  } catch {
    return { ok: false, status: 0, fallback: true };
  }
}
