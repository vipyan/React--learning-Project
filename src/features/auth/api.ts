import { http } from '@/lib/http';
import type { AuthEnvelope, AuthResponse, CurrentUserEnvelope, User } from './types';

// Network calls only — state lives in AuthContext. Storage helpers live here
// because the http client also reads the access token.

const baseUrl = '/v1/auth';
const tokenStorageKey = 'perch.auth.accessToken';
const userStorageKey = 'perch.auth.user';

export function getStoredAccessToken(): string | null {
  try { return localStorage.getItem(tokenStorageKey); } catch { return null; }
}

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(userStorageKey);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    clearStoredSession();
    return null;
  }
}

export function storeSession(auth: AuthResponse) {
  localStorage.setItem(tokenStorageKey, auth.token);
  localStorage.setItem(userStorageKey, JSON.stringify(auth.user));
}

export function clearStoredSession() {
  try {
    localStorage.removeItem(tokenStorageKey);
    localStorage.removeItem(userStorageKey);
  } catch { /* ignore */ }
}

async function unwrap(envelope: Promise<AuthEnvelope>): Promise<AuthResponse> {
  const env = await envelope;
  storeSession(env.data);
  return env.data;
}

export const authApi = {
  register(email: string, password: string) {
    return unwrap(http.post<AuthEnvelope>(`${baseUrl}/register`, { email, password }, { withCredentials: true, skipAuth: true }));
  },
  login(email: string, password: string) {
    return unwrap(http.post<AuthEnvelope>(`${baseUrl}/login`, { email, password }, { withCredentials: true, skipAuth: true }));
  },
  refresh() {
    return unwrap(http.post<AuthEnvelope>(`${baseUrl}/refresh`, {}, { withCredentials: true, skipAuth: true }));
  },
  async me(): Promise<User> {
    const res = await http.get<CurrentUserEnvelope>(`${baseUrl}/me`);
    localStorage.setItem(userStorageKey, JSON.stringify(res.data.user));
    return res.data.user;
  },
  async logout(): Promise<void> {
    // Best-effort: even if the network call fails, the local session is cleared
    // by the caller (AuthContext.logout).
    try {
      await http.post<void>(`${baseUrl}/logout`, {}, { withCredentials: true, skipAuth: true });
    } catch { /* swallow */ }
  },
};
