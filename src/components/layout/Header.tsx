import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useI18n } from '@/features/i18n/I18nContext';
import { LanguageSelector } from '@/features/i18n/LanguageSelector';

// Global navigation. Auth-aware: shows Login/Register when logged out, and
// Tasks + email + Logout when logged in. Includes the language selector.
export function Header() {
  const { isAuthenticated, user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium uppercase tracking-wide transition ${
      isActive ? 'bg-slate-700 text-white' : 'text-slate-200 hover:bg-slate-700 hover:text-white'
    }`;

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="bg-slate-800">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <a
          href="https://github.com/ngx-rocket"
          target="_blank"
          rel="noreferrer"
          className="text-lg font-semibold text-white"
        >
          {t('APP_NAME')}
        </a>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="navbar-menu"
          aria-label="Toggle navigation"
          className="rounded-md border border-slate-600 p-2 text-slate-200 hover:bg-slate-700 lg:hidden"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
            <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div
          id="navbar-menu"
          className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-14 z-10 flex-col gap-1 border-t border-slate-700 bg-slate-800 px-4 py-3 lg:static lg:flex lg:flex-1 lg:flex-row lg:items-center lg:border-0 lg:p-0`}
        >
          <nav className="flex flex-col gap-1 lg:flex-row lg:items-center">
            <NavLink to="/home" className={navLinkClass} onClick={() => setOpen(false)}>
              <span>{t('Home')}</span>
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/tasks" className={navLinkClass} onClick={() => setOpen(false)}>
                <span>Tasks</span>
              </NavLink>
            )}
          </nav>

          <div className="flex flex-col gap-2 lg:ml-auto lg:flex-row lg:items-center">
            {!isAuthenticated && (
              <>
                <NavLink to="/login" className={navLinkClass} onClick={() => setOpen(false)}>
                  <span>Login</span>
                </NavLink>
                <NavLink to="/register" className={navLinkClass} onClick={() => setOpen(false)}>
                  <span>Register</span>
                </NavLink>
              </>
            )}
            {isAuthenticated && user && (
              <span className="px-3 text-sm text-slate-200">{user.email}</span>
            )}
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-100 hover:bg-slate-700"
              >
                Logout
              </button>
            )}
            <LanguageSelector />
          </div>
        </div>
      </div>
    </header>
  );
}
