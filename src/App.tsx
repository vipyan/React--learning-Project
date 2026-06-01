import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
import {
  NotificationDispatcherBridge,
  NotificationProvider,
} from '@/features/notifications/NotificationContext';
import { I18nProvider } from '@/features/i18n/I18nContext';
import { router } from '@/routes';

// Composition root. Provider order:
//   - I18nProvider outermost so localised strings are available everywhere.
//   - NotificationProvider before AuthProvider because the http client (used by
//     AuthProvider) pushes toasts through the notification dispatcher.
//   - NotificationDispatcherBridge captures the dispatch functions into a
//     module-level variable so non-React code (the http client) can use them.
//   - AuthProvider wires its refresh + onAuthFailure callbacks into the http client.
export default function App() {
  return (
    <I18nProvider>
      <NotificationProvider>
        <NotificationDispatcherBridge />
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </NotificationProvider>
    </I18nProvider>
  );
}
