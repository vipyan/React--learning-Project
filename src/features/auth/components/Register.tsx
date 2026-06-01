import { useActionState, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

interface RegisterState {
  error: string;
}

const initialState: RegisterState = { error: '' };

// Form action with controlled fields so failed registration attempts preserve input.
// Network errors come from the http layer as toasts.
export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

  async function registerAction(
    _previousState: RegisterState,
    formData: FormData,
  ): Promise<RegisterState> {
    const nextEmail = String(formData.get('email') ?? '').trim();
    const nextPassword = String(formData.get('password') ?? '');

    if (!isValidEmail(nextEmail)) return { error: 'Enter a valid email address.' };
    if (nextPassword.length < 8) return { error: 'Password must be at least 8 characters.' };

    try {
      await register(nextEmail, nextPassword);
      navigate('/tasks');
      return initialState;
    } catch {
      // Toast surfaced by the http client.
      return initialState;
    }
  }

  const [state, formAction, isPending] = useActionState(registerAction, initialState);

  return (
    <div className="mx-auto mt-8 max-w-lg px-4">
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-semibold">Register</h2>
        </div>
        <form action={formAction} className="space-y-4 p-4">
          <div>
            <label htmlFor="registerEmail" className="mb-1 block text-sm font-medium">Email</label>
            <input
              id="registerEmail"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="registerPassword" className="mb-1 block text-sm font-medium">Password</label>
            <input
              id="registerPassword"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <p className="mt-1 text-xs text-slate-500">Use at least 8 characters.</p>
          </div>

          {state.error && (
            <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
