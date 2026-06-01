import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NotificationDispatcherBridge, NotificationProvider } from '@/features/notifications/NotificationContext';
import { Toasts } from '@/features/notifications/Toasts';
import { registerAuthCallbacks, request } from './http';

const tokenStorageKey = 'perch.auth.accessToken';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function textResponse(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/plain' },
  });
}

function renderNotifications() {
  return render(
    <NotificationProvider>
      <NotificationDispatcherBridge />
      <Toasts />
    </NotificationProvider>,
  );
}

describe('request', () => {
  it('adds JSON and bearer-token headers for protected API requests', async () => {
    localStorage.setItem(tokenStorageKey, 'access-token');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [] }));
    vi.stubGlobal('fetch', fetchMock);

    await request('/v1/tasks', {
      method: 'POST',
      body: { title: 'Write tests' },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/tasks',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Write tests' }),
        credentials: 'same-origin',
        headers: {
          Authorization: 'Bearer access-token',
          'Content-Type': 'application/json',
        },
      }),
    );
  });

  it('does not attach bearer tokens to auth endpoints', async () => {
    localStorage.setItem(tokenStorageKey, 'access-token');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { token: 'next' } }));
    vi.stubGlobal('fetch', fetchMock);

    await request('/v1/auth/login', {
      method: 'POST',
      body: { email: 'test@example.com', password: 'password' },
      withCredentials: true,
      skipAuth: true,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/login',
      expect.objectContaining({
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  it('returns undefined for 204 responses and parses text responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(textResponse('plain text'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(request('/v1/tasks/1', { method: 'DELETE' })).resolves.toBeUndefined();
    await expect(request('/v1/plain')).resolves.toBe('plain text');
  });

  it('refreshes once, retries protected 401s, and uses the new token', async () => {
    localStorage.setItem(tokenStorageKey, 'expired-token');
    const refresh = vi.fn(async () => {
      localStorage.setItem(tokenStorageKey, 'fresh-token');
    });
    const onAuthFailure = vi.fn();
    registerAuthCallbacks({ refresh, onAuthFailure });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ data: [{ id: 1, title: 'Task' }] }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(request('/v1/tasks')).resolves.toEqual({ data: [{ id: 1, title: 'Task' }] });

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onAuthFailure).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/v1/tasks',
      expect.objectContaining({
        headers: { Authorization: 'Bearer fresh-token' },
      }),
    );
  });

  it('shares one in-flight refresh across simultaneous protected 401s', async () => {
    localStorage.setItem(tokenStorageKey, 'expired-token');
    let resolveRefresh: (() => void) | undefined;
    const refresh = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRefresh = () => {
            localStorage.setItem(tokenStorageKey, 'fresh-token');
            resolve();
          };
        }),
    );
    registerAuthCallbacks({ refresh, onAuthFailure: vi.fn() });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ message: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ data: ['first'] }))
      .mockResolvedValueOnce(jsonResponse({ data: ['second'] }));
    vi.stubGlobal('fetch', fetchMock);

    const first = request('/v1/tasks');
    const second = request('/v1/tasks');
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    resolveRefresh?.();

    await expect(Promise.all([first, second])).resolves.toEqual([
      { data: ['first'] },
      { data: ['second'] },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('runs the auth failure callback when refresh fails', async () => {
    const refreshError = new Error('refresh failed');
    const refresh = vi.fn().mockRejectedValue(refreshError);
    const onAuthFailure = vi.fn();
    registerAuthCallbacks({ refresh, onAuthFailure });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ message: 'expired' }, 401)));
    renderNotifications();

    await expect(request('/v1/tasks')).rejects.toBe(refreshError);

    expect(onAuthFailure).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Please log in.');
  });

  it('throws HttpError and shows a friendly toast for network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed to fetch')));
    renderNotifications();

    await expect(request('/v1/tasks')).rejects.toMatchObject({
      status: 0,
      body: null,
      message: 'Network error. Check your connection and try again.',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Network error. Check your connection and try again.',
    );
  });
});
