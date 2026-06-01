import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';

// Route guard. If we already have a session, allow. Otherwise try one
// /auth/refresh — the browser may still hold a valid HTTP-only refresh cookie
// from an earlier visit. Only redirect to /login after that fails.
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, refresh } = useAuth();
  const [status, setStatus] = useState<'checking' | 'authed' | 'redirect'>(
    isAuthenticated ? 'authed' : 'checking',
  );

  useEffect(() => {
    if (isAuthenticated) {
      setStatus('authed');
      return;
    }
    let cancelled = false;
    refresh()
      .then(() => { if (!cancelled) setStatus('authed'); })
      .catch(() => { if (!cancelled) setStatus('redirect'); });
    return () => { cancelled = true; };
  }, [isAuthenticated, refresh]);

  if (status === 'checking') {
    return (
      <div className="flex justify-center py-8">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }
  if (status === 'redirect') return <Navigate to="/login" replace />;
  return <>{children}</>;
}
