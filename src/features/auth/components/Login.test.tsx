import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '../AuthContext';
import { Login } from './Login';

vi.mock('../AuthContext', () => ({
  useAuth: vi.fn(),
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/tasks" element={<div>Tasks page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function submitLoginForm() {
  const form = screen.getByRole('button', { name: /login/i }).closest('form');
  if (!form) throw new Error('Login form not found');
  fireEvent.submit(form);
}

describe('Login', () => {
  it('shows validation errors without calling login', async () => {
    const login = vi.fn();
    vi.mocked(useAuth).mockReturnValue({ login } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'password');
    submitLoginForm();

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('logs in and navigates to tasks', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({ login } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'password');
    submitLoginForm();

    expect(await screen.findByText('Tasks page')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('person@example.com', 'password');
  });

  it('preserves input values after failed login', async () => {
    const login = vi.fn().mockRejectedValue(new Error('bad credentials'));
    vi.mocked(useAuth).mockReturnValue({ login } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    submitLoginForm();

    await vi.waitFor(() => expect(login).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Email')).toHaveValue('person@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('wrong-password');
  });
});
