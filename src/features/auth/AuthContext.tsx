import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { registerAuthCallbacks } from '@/lib/http';
import {
  authApi,
  clearStoredSession,
  getStoredAccessToken,
  getStoredUser,
} from './api';
import type { User } from './types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());

  const login = useCallback(async (email: string, password: string) => {
    const auth = await authApi.login(email, password);
    setUser(auth.user);
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    const auth = await authApi.register(email, password);
    setUser(auth.user);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    clearStoredSession();
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    const auth = await authApi.refresh();
    setUser(auth.user);
  }, []);

  // Hand the http client the refresh + onAuthFailure callbacks. This is what
  // lets a non-React module (the http wrapper) drive auth state.
  useEffect(() => {
    registerAuthCallbacks({
      refresh: async () => {
        const auth = await authApi.refresh();
        setUser(auth.user);
      },
      onAuthFailure: () => {
        clearStoredSession();
        setUser(null);
        // Use location instead of useNavigate — this fires from non-React code.
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      },
    });
  }, []);

  const isAuthenticated = Boolean(user && getStoredAccessToken());

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated, login, register, logout, refresh }),
    [user, isAuthenticated, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
