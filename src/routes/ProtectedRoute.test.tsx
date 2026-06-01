import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/features/auth/AuthContext';
import { ProtectedRoute } from './ProtectedRoute';

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/tasks']}>
      <Routes>
        <Route
          path="/tasks"
          element={
            <ProtectedRoute>
              <div>Private tasks</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('renders children when already authenticated', () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: true,
      refresh: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);

    renderProtectedRoute();

    expect(screen.getByText('Private tasks')).toBeInTheDocument();
  });

  it('tries refresh before rendering children', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      refresh,
    } as unknown as ReturnType<typeof useAuth>);

    renderProtectedRoute();

    expect(screen.queryByText('Private tasks')).not.toBeInTheDocument();
    expect(await screen.findByText('Private tasks')).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('redirects to login when refresh fails', async () => {
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      refresh: vi.fn().mockRejectedValue(new Error('expired')),
    } as unknown as ReturnType<typeof useAuth>);

    renderProtectedRoute();

    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
});
