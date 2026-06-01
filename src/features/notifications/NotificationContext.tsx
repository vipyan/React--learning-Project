import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

// App-wide notification queue. Anything (the http client, components, API modules)
// can push messages here; the Toasts component renders them.

export type NotificationKind = 'error' | 'success';

export interface Notification {
  id: number;
  message: string;
  kind: NotificationKind;
}

interface NotificationContextValue {
  notifications: Notification[];
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
  dismiss: (id: number) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const nextIdRef = useRef(1);

  const push = useCallback((message: string, kind: NotificationKind) => {
    const id = nextIdRef.current++;
    setNotifications((list) => [...list, { id, message, kind }]);
  }, []);

  const showError = useCallback((message: string) => push(message, 'error'), [push]);
  const showSuccess = useCallback((message: string) => push(message, 'success'), [push]);

  const dismiss = useCallback((id: number) => {
    setNotifications((list) => list.filter((n) => n.id !== id));
  }, []);

  const value = useMemo(
    () => ({ notifications, showError, showSuccess, dismiss }),
    [notifications, showError, showSuccess, dismiss],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within a NotificationProvider');
  return ctx;
}

// Module-level escape hatch so non-React code (the http client) can dispatch
// notifications without prop-drilling. Published by the bridge effect.
let externalDispatcher: { showError: (m: string) => void; showSuccess: (m: string) => void } | null = null;

export function getExternalNotifier() {
  return externalDispatcher;
}

export function NotificationDispatcherBridge() {
  const { showError, showSuccess } = useNotifications();
  useEffect(() => {
    externalDispatcher = { showError, showSuccess };
    return () => {
      externalDispatcher = null;
    };
  }, [showError, showSuccess]);
  return null;
}
