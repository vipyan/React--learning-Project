import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '../AuthContext';
import { Register } from './Register';

vi.mock('../AuthContext', () => ({
  useAuth: vi.fn(),
}));

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/tasks" element={<div>Tasks page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function submitRegisterForm() {
  const form = screen.getByRole('button', { name: /create account/i }).closest('form');
  if (!form) throw new Error('Register form not found');
  fireEvent.submit(form);
}

describe('Register', () => {
  it('shows validation errors without calling register', async () => {
    const register = vi.fn();
    vi.mocked(useAuth).mockReturnValue({ register } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByLabelText('Email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'short');
    submitRegisterForm();

    expect(await screen.findByText('Password must be at least 8 characters.')).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it('registers and navigates to tasks', async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({ register } as unknown as ReturnType<typeof useAuth>);
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByLabelText('Email'), 'person@example.com');
    await user.type(screen.getByLabelText('Password'), 'long-password');
    submitRegisterForm();

    expect(await screen.findByText('Tasks page')).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith('person@example.com', 'long-password');
  });
});
