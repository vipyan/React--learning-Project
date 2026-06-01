import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '@/lib/http';
import {
  authApi,
  clearStoredSession,
  getStoredAccessToken,
  getStoredUser,
  storeSession,
} from './api';
import type { AuthEnvelope, CurrentUserEnvelope } from './types';

vi.mock('@/lib/http', () => ({
  http: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const user = { id: 7, email: 'person@example.com' };
const auth = { user, token: 'access-token' };

describe('auth storage helpers', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.post).mockReset();
  });

  it('stores, reads, and clears the local session', () => {
    storeSession(auth);

    expect(getStoredAccessToken()).toBe('access-token');
    expect(getStoredUser()).toEqual(user);

    clearStoredSession();

    expect(getStoredAccessToken()).toBeNull();
    expect(getStoredUser()).toBeNull();
  });

  it('clears corrupt stored users', () => {
    localStorage.setItem('perch.auth.accessToken', 'access-token');
    localStorage.setItem('perch.auth.user', '{not-json');

    expect(getStoredUser()).toBeNull();
    expect(getStoredAccessToken()).toBeNull();
  });
});

describe('authApi', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.post).mockReset();
  });

  it('logs in through the auth endpoint and stores the returned session', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: auth } satisfies AuthEnvelope);

    await expect(authApi.login('person@example.com', 'password')).resolves.toEqual(auth);

    expect(http.post).toHaveBeenCalledWith(
      '/v1/auth/login',
      { email: 'person@example.com', password: 'password' },
      { withCredentials: true, skipAuth: true },
    );
    expect(getStoredUser()).toEqual(user);
    expect(getStoredAccessToken()).toBe('access-token');
  });

  it('registers through the auth endpoint and stores the returned session', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: auth } satisfies AuthEnvelope);

    await expect(authApi.register('person@example.com', 'password')).resolves.toEqual(auth);

    expect(http.post).toHaveBeenCalledWith(
      '/v1/auth/register',
      { email: 'person@example.com', password: 'password' },
      { withCredentials: true, skipAuth: true },
    );
  });

  it('refreshes with credentials and stores the returned session', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: auth } satisfies AuthEnvelope);

    await expect(authApi.refresh()).resolves.toEqual(auth);

    expect(http.post).toHaveBeenCalledWith(
      '/v1/auth/refresh',
      {},
      { withCredentials: true, skipAuth: true },
    );
  });

  it('loads and stores the current user', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: { user } } satisfies CurrentUserEnvelope);

    await expect(authApi.me()).resolves.toEqual(user);

    expect(http.get).toHaveBeenCalledWith('/v1/auth/me');
    expect(getStoredUser()).toEqual(user);
  });

  it('swallows logout failures', async () => {
    vi.mocked(http.post).mockRejectedValue(new Error('network'));

    await expect(authApi.logout()).resolves.toBeUndefined();

    expect(http.post).toHaveBeenCalledWith(
      '/v1/auth/logout',
      {},
      { withCredentials: true, skipAuth: true },
    );
  });
});
