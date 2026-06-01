import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/features/auth/AuthContext';
import { I18nProvider } from '@/features/i18n/I18nContext';
import { Header } from './Header';

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function renderHeader(path = '/home') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider>
        <Routes>
          <Route path="*" element={<><Header /><div>Current page</div></>} />
          <Route path="/login" element={<div>Login route</div>} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  );
}

describe('Header', () => {
  it('shows public navigation when logged out', () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      user: null,
      logout: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);

    renderHeader();

    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tasks' })).not.toBeInTheDocument();
  });

  it('shows private navigation and logs out authenticated users', async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, email: 'person@example.com' },
      logout,
    } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderHeader('/tasks');

    expect(screen.getByRole('link', { name: 'Tasks' })).toBeInTheDocument();
    expect(screen.getByText('person@example.com')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Logout' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Login route')).toBeInTheDocument();
  });

  it('changes language through the selector', async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      user: null,
      logout: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderHeader();

    await user.click(screen.getByRole('button', { name: 'English' }));
    await user.click(screen.getByRole('button', { name: 'French' }));

    expect(screen.getByRole('button', { name: /Fran/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accueil' })).toBeInTheDocument();
  });
});
