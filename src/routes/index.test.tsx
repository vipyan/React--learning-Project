import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/features/auth/AuthContext';
import { I18nProvider } from '@/features/i18n/I18nContext';
import { NotificationProvider } from '@/features/notifications/NotificationContext';
import { routes } from '.';

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function renderRoutes(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  return render(
    <I18nProvider>
      <NotificationProvider>
        <RouterProvider router={router} />
      </NotificationProvider>
    </I18nProvider>,
  );
}

describe('routes', () => {
  it('redirects the index route to home', async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      refresh: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);

    renderRoutes('/');

    expect(await screen.findByRole('heading', { name: 'Hello world!' })).toBeInTheDocument();
  });

  it('redirects unknown routes to home', async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      refresh: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);

    renderRoutes('/unknown');

    expect(await screen.findByRole('heading', { name: 'Hello world!' })).toBeInTheDocument();
  });

  it('sends unauthenticated users from tasks to login after refresh fails', async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      refresh: vi.fn().mockRejectedValue(new Error('expired')),
    } as unknown as ReturnType<typeof useAuth>);

    renderRoutes('/tasks');

    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });
});
