import { useEffect } from 'react';
import { useNotifications, type Notification } from './NotificationContext';

const AUTOHIDE_MS = 5000;

// Global toast container. aria-live="polite" so screen readers announce
// without interrupting whatever the user was reading.
export function Toasts() {
  const { notifications } = useNotifications();
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 top-4 z-50 flex flex-col gap-2"
    >
      {notifications.map((n) => (
        <Toast key={n.id} notification={n} />
      ))}
    </div>
  );
}

function Toast({ notification }: { notification: Notification }) {
  const { dismiss } = useNotifications();

  useEffect(() => {
    const t = setTimeout(() => dismiss(notification.id), AUTOHIDE_MS);
    return () => clearTimeout(t);
  }, [notification.id, dismiss]);

  const palette =
    notification.kind === 'error'
      ? 'bg-red-600 text-white'
      : 'bg-green-600 text-white';

  return (
    <div
      role="status"
      className={`pointer-events-auto min-w-[16rem] max-w-sm cursor-pointer rounded-md px-4 py-3 text-sm shadow-lg ${palette}`}
      onClick={() => dismiss(notification.id)}
    >
      {notification.message}
    </div>
  );
}
