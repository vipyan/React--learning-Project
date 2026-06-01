import { env } from '@/lib/env';
import { getExternalNotifier } from '@/features/notifications/NotificationContext';

// fetch wrapper with: bearer-token attachment, 401 refresh-and-retry,
// friendly toast on failure, JSON parsing.

export class HttpError extends Error {
  constructor(public status: number, public body: unknown, message: string) {
    super(message);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  withCredentials?: boolean;
  // Skip the auth header. Login/register/refresh/logout use this.
  skipAuth?: boolean;
}

const tokenStorageKey = 'perch.auth.accessToken';

function getAccessToken(): string | null {
  try {
    return localStorage.getItem(tokenStorageKey);
  } catch {
    return null;
  }
}

function isApiUrl(url: string) {
  return url.startsWith(`${env.serverUrl}/v1/`);
}

const authPaths = [
  '/v1/auth/login',
  '/v1/auth/register',
  '/v1/auth/refresh',
  '/v1/auth/logout',
];

function isAuthEndpoint(url: string) {
  return authPaths.some((p) => url.includes(p));
}

// Single-flight refresh — two simultaneous refreshes with the same rotating
// cookie can look like token reuse to the server, so we share one in-flight promise.
let refreshPromise: Promise<void> | null = null;

// The refresh implementation lives in the auth context to keep storage logic
// in one place. We register it here at app startup to avoid a circular import.
let refreshImpl: (() => Promise<void>) | null = null;
let onAuthFailure: (() => void) | null = null;

export function registerAuthCallbacks(callbacks: {
  refresh: () => Promise<void>;
  onAuthFailure: () => void;
}) {
  refreshImpl = callbacks.refresh;
  onAuthFailure = callbacks.onAuthFailure;
}

async function doRefresh(): Promise<void> {
  if (!refreshImpl) throw new Error('refresh callback not registered');
  if (!refreshPromise) {
    refreshPromise = refreshImpl().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function toFriendlyMessage(status: number, body: unknown): string {
  if (status === 0) return 'Network error. Check your connection and try again.';
  if (status === 400) {
    const m = (body as { message?: string } | null)?.message;
    return m || 'Invalid request.';
  }
  if (status === 401) return 'Please log in.';
  if (status === 403) return "You don't have permission for this action.";
  if (status === 404) return 'Not found.';
  if (status === 429) return 'Too many requests. Slow down.';
  if (status >= 500) return 'Server error. Please try again later.';
  return 'Something went wrong.';
}

async function rawRequest<T>(url: string, opts: RequestOptions): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  if (!opts.skipAuth && isApiUrl(url) && !isAuthEndpoint(url)) {
    const token = getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: opts.withCredentials ? 'include' : 'same-origin',
    });
  } catch (networkErr) {
    const message = toFriendlyMessage(0, null);
    console.error(`[HTTP 0] ${opts.method ?? 'GET'} ${url}`, networkErr);
    throw new HttpError(0, null, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') ?? '';
  const body = contentType.includes('application/json')
    ? await res.json().catch(() => null)
    : await res.text().catch(() => null);

  if (!res.ok) {
    throw new HttpError(res.status, body, `HTTP ${res.status}`);
  }

  return body as T;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${env.serverUrl}${path}`;

  try {
    return await rawRequest<T>(url, opts);
  } catch (err) {
    if (err instanceof HttpError) {
      const isProtected = isApiUrl(url) && !isAuthEndpoint(url);
      if (err.status === 401 && isProtected && refreshImpl) {
        try {
          await doRefresh();
          return await rawRequest<T>(url, opts);
        } catch (refreshErr) {
          onAuthFailure?.();
          const msg = toFriendlyMessage(401, null);
          getExternalNotifier()?.showError(msg);
          console.error(`[HTTP refresh-failed] ${opts.method ?? 'GET'} ${url}`, refreshErr);
          throw refreshErr;
        }
      }

      const msg = toFriendlyMessage(err.status, err.body);
      getExternalNotifier()?.showError(msg);
      console.error(`[HTTP ${err.status}] ${opts.method ?? 'GET'} ${url}`, err);
    }
    throw err;
  }
}

export const http = {
  get: <T,>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T,>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  patch: <T,>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T,>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'DELETE' }),
};
