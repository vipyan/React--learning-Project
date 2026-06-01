import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Toasts } from '@/features/notifications/Toasts';
import { useI18n } from '@/features/i18n/I18nContext';

// Per-route document titles. Keeps title localised through useI18n.
const routeTitles: Record<string, string> = {
  '/home': 'Home',
  '/tasks': 'Tasks',
  '/login': 'Login',
  '/register': 'Register',
};

// Persistent layout that wraps every route. <Outlet /> is the slot for the
// matched child route. Document title syncs with the current route AND the
// current language (re-runs whenever either changes).
export function Shell() {
  const { pathname } = useLocation();
  const { t, language } = useI18n();

  useEffect(() => {
    const titleKey = routeTitles[pathname];
    if (titleKey) {
      document.title = t(titleKey);
    } else {
      document.title = t('APP_NAME');
    }
  }, [pathname, language, t]);

  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <Outlet />
      </main>
      <Toasts />
    </div>
  );
}
