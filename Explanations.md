# React Frontend — Complete Walkthrough

A file-by-file explanation of the Tasks and Auth features, covering every React concept used.

This walkthrough reflects the current state of the code, which uses **function components**, **hooks** (`useState`, `useEffect`, `useMemo`, `useCallback`, `useContext`), **React Router v7** for routing, **Context** for shared state, and a **`fetch`-based HTTP wrapper** that handles bearer-token attachment, 401 refresh-and-retry, and friendly error toasts.

---

## Project structure

The project follows a **feature-based** layout — code that changes together lives together. Cross-cutting layout components live under `components/`, stateless utilities under `lib/`, and routing infrastructure under `routes/`.

```
src/
├── App.tsx                                   # provider composition (slim — routes live in routes/)
├── main.tsx                                  # renders <App> into #root
├── index.css                                 # Tailwind v4 entry + theme tokens
├── vite-env.d.ts                             # ambient types for import.meta.env
├── lib/                                      # stateless utilities (no React state)
│   ├── env.ts                                # environment config (serverUrl, languages, version)
│   └── http.ts                               # fetch wrapper: bearer + 401 retry + friendly toast
├── components/
│   └── layout/                               # cross-feature layout components
│       ├── Shell.tsx                         # persistent layout: header + <Outlet /> + <Toasts />
│       └── Header.tsx                        # nav (auth-aware) + language selector
├── features/                                 # business features — each owns its UI + API + state
│   ├── auth/
│   │   ├── types.ts                          # User / AuthResponse interfaces
│   │   ├── api.ts                            # network calls + localStorage helpers
│   │   ├── AuthContext.tsx                   # provider + useAuth hook (current user + actions)
│   │   └── components/
│   │       ├── Login.tsx                     # login form
│   │       └── Register.tsx                  # registration form
│   ├── tasks/
│   │   ├── types.ts                          # Task interface
│   │   ├── api.ts                            # tasks API (list/create/toggle/delete)
│   │   └── components/
│   │       ├── TaskList.tsx                  # parent — owns tasks state
│   │       └── TaskForm.tsx                  # child — emits onCreated()
│   ├── notifications/
│   │   ├── NotificationContext.tsx           # toast queue (state + bridge for non-React code)
│   │   └── Toasts.tsx                        # global toast container
│   ├── i18n/
│   │   ├── translations/
│   │   │   ├── en-US.json                    # English translations
│   │   │   └── fr-FR.json                    # French translations
│   │   ├── translations.ts                   # imports the JSON files into a map
│   │   ├── I18nContext.tsx                   # provider + useI18n hook (language + t(key))
│   │   └── LanguageSelector.tsx              # dropdown of supported languages
│   └── home/
│       └── Home.tsx                          # public home page
└── routes/                                   # routing infrastructure
    ├── index.tsx                             # AppRoutes — all <Route> declarations
    └── ProtectedRoute.tsx                    # auth gate component
```

Two folders that aren't created yet but have a reserved place:

- `components/ui/` — design-system primitives (Button, Input, Card). Add when you start extracting repeated UI.
- `hooks/` — truly cross-cutting hooks (`useDebounce`, `useLocalStorage`). Don't add per-feature hooks here; those live with the feature.

Configuration:

- [vite.config.ts](vite.config.ts) — Vite + Tailwind v4 plugin + `/api` dev proxy + `@/` alias.
- [tsconfig.app.json](tsconfig.app.json) — strict TS settings + `@/*` paths.
- [eslint.config.js](eslint.config.js) — ESLint flat config for TypeScript, React Hooks, Fast Refresh, and browser globals.
- [package.json](package.json) — scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:coverage`, `e2e`.

---

## 1. `features/tasks/types.ts` — TypeScript Interface

```ts
export interface Task {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
}
```

### Concepts

- **TypeScript interface** — describes the shape of an object. It's compile-time only (no runtime cost).
- **Union type** (`string | null`) — description can be a string OR null. Matches the Postgres column nullability.
- **Why use it?** Type-safety. If you typo `task.titlee` anywhere, TypeScript yells. Components accepting a `Task` prop get autocomplete and refactoring support.

---

## 2. `features/tasks/api.ts` — API Module Layer

```ts
import { http } from '@/lib/http';
import type { Task } from './types';

const baseUrl = '/v1/tasks';

export const taskApi = {
  async getTasks(): Promise<Task[]> {
    const res = await http.get<{ data: Task[] }>(baseUrl);
    return res.data;
  },
  async createTask(title: string, description: string): Promise<Task> {
    const res = await http.post<{ data: Task }>(baseUrl, { title, description });
    return res.data;
  },
  async toggleTask(id: number): Promise<Task> {
    const res = await http.patch<{ data: Task }>(`${baseUrl}/${id}`, {});
    return res.data;
  },
  deleteTask(id: number): Promise<void> {
    return http.delete<void>(`${baseUrl}/${id}`);
  },
};
```

### Concepts

**API module as a plain module**
- No DI container, no decorator, no provider tokens. It is a plain ES module that exports an object with methods.
- Components import it directly: `import { taskApi } from '../api'`.

**The HTTP wrapper**
- The API module does not call `fetch` itself. It calls [http.ts](src/lib/http.ts), which adds the bearer token, parses JSON, and surfaces friendly toasts on failure.
- That keeps every feature API module tiny — it only knows about endpoints and payload shapes.

**The envelope pattern**
- The task endpoints used here wrap successful payloads in `{ data: ... }` so the API can grow extra top-level fields (pagination, meta) without breaking existing clients.
- The feature API module is the only place that knows about the envelope; components see plain `Task[]`.

**Why an API module?**
- Separation of concerns: components handle UI, API modules handle network calls.
- Reusable: any component can call `taskApi.getTasks()`.
- Testable: mock `http` in unit tests without touching React.

**Protected task API**
- The backend requires `Authorization: Bearer <access-token>` for `/v1/tasks`.
- `features/tasks/api.ts` does not manually attach the token. The http wrapper does it for any path that starts with `/v1/` and is not an auth endpoint.

---

## 3. `features/notifications/NotificationContext.tsx` — Global Notification Queue

```tsx
const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const nextIdRef = useRef(1);

  const push = useCallback((message: string, kind: NotificationKind) => {
    const id = nextIdRef.current++;
    setNotifications(list => [...list, { id, message, kind }]);
  }, []);

  const showError = useCallback((message: string) => push(message, 'error'), [push]);
  const showSuccess = useCallback((message: string) => push(message, 'success'), [push]);
  const dismiss = useCallback(
    (id: number) => setNotifications(list => list.filter(n => n.id !== id)),
    [],
  );

  const value = useMemo(
    () => ({ notifications, showError, showSuccess, dismiss }),
    [notifications, showError, showSuccess, dismiss],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within a NotificationProvider');
  return ctx;
}
```

### Concepts

**Context = scoped global state**
- `createContext` makes a "channel."
- A `<Provider value={...}>` publishes a value to its subtree.
- `useContext(MyContext)` reads the current value.
- Whenever `value` changes, every consuming component re-renders.

**`useState` for the queue**
- The queue itself is just a piece of React state. Add by `setNotifications(list => [...list, n])`, remove by filtering.
- Always immutable updates — return a new array, never mutate.

**`useRef` for non-state counter**
- `nextIdRef.current++` increments without triggering a re-render.
- Use `useRef` whenever you need a mutable value that should NOT cause a re-render. State would force a re-render every increment.

**`useCallback` to keep references stable**
- Without `useCallback`, every render produces a new `showError` function, and consumers using it as a `useEffect` dependency would re-run their effect every render.
- With `useCallback`, the function's identity only changes when its dependencies change.

**`useMemo` for the context value**
- Without `useMemo`, every render creates a new `value` object, forcing every consumer to re-render even if the contents didn't change.
- The memo is keyed on `notifications` (the state) and the (stable) callbacks, so it only changes when the state actually moves.

### The bridge to non-React code

The http client is a plain module. It can't call `useNotifications()` because hooks are only legal inside components. Solution: a tiny module-level dispatcher set by a bridge component.

```tsx
let externalDispatcher: { showError, showSuccess } | null = null;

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
```

The bridge is mounted near the root in [App.tsx](src/App.tsx). After render, its effect captures the current dispatchers into a module variable, and its cleanup clears the variable if the bridge unmounts. Non-React code reads via `getExternalNotifier()`.

**Why this works**: the dispatcher functions are stable across renders (thanks to `useCallback`), so the effect usually publishes them once and keeps them available to plain modules. The bridge component returns `null` because it has no UI — it just ferries values out of React state into a plain JS variable.

---

## 4. `lib/http.ts` — HTTP Wrapper

The single layer that wraps every `fetch` in the app.

Responsibilities:

1. Attach `Authorization: Bearer <token>` to protected `/v1/...` requests.
2. Parse JSON, throw `HttpError` on non-2xx.
3. On 401 for protected requests, call `/auth/refresh` and retry once.
4. Surface friendly toasts on failure.

Public API:

```ts
export const http = {
  get,
  post,
  patch,
  delete: ...,
};

export function registerAuthCallbacks({ refresh, onAuthFailure });
```

### Concepts

**Centralised error shaping**

```ts
function toFriendlyMessage(status: number, body: unknown): string {
  if (status === 0) return 'Network error. Check your connection and try again.';
  if (status === 400) return body?.message || 'Invalid request.';
  if (status === 401) return 'Please log in.';
  if (status === 403) return "You don't have permission for this action.";
  if (status === 404) return 'Not found.';
  if (status === 429) return 'Too many requests. Slow down.';
  if (status >= 500) return 'Server error. Please try again later.';
  return 'Something went wrong.';
}
```

- `0` is a special case: the request never reached the server (network down, CORS, server offline). The default "Something went wrong" wouldn't tell the user to check connectivity, so it gets its own bucket.
- 4xx are client errors; 5xx are server errors. The 400 case extracts `body.message` so backend validation messages reach the user.

**Single-flight refresh**

```ts
let refreshPromise: Promise<void> | null = null;

async function doRefresh(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = refreshImpl().finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}
```

- Refresh tokens rotate on every refresh. Two simultaneous refresh calls using the same old cookie would look like token reuse to the backend.
- A shared in-flight promise prevents that race: the second caller awaits the same refresh that the first one started.

**Why dependency injection of refresh callbacks?**
- The http client lives in plain JS. It must not import the auth context (that would create a circular dependency, and the http client should not be coupled to React).
- `registerAuthCallbacks({ refresh, onAuthFailure })` is called once by `AuthProvider` on mount. It hands the http client the two functions it needs without anyone learning about anyone else's internals.

**Why throw instead of returning?**
- Throwing lets components use `try`/`catch` naturally and makes "happy path" code linear.
- The wrapper still surfaces a toast on failure, so most callers can use an empty `catch` block — they only care about resetting their loading flag.

---

## Auth Feature

The frontend has a complete auth layer that talks to the backend auth API.

The important split:
- **Access token** — short-lived JWT returned in JSON, stored in `localStorage`, attached to protected API requests.
- **Refresh token** — long-lived opaque token stored as an HTTP-only cookie by the browser. JavaScript cannot read it; the only way to use it is to call `/auth/refresh` with `credentials: 'include'`.

### 5. `features/auth/types.ts` — Auth Interfaces

```ts
export interface User {
  id: number;
  email: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}
```

These are the safe frontend shapes. They intentionally do not include `passwordHash`, refresh-token values, or session rows.

### 6. `features/auth/api.ts` — Network Calls + Storage

```ts
const baseUrl = '/v1/auth';
const tokenStorageKey = 'perch.auth.accessToken';
const userStorageKey = 'perch.auth.user';

export function getStoredAccessToken(): string | null { ... }
export function getStoredUser(): User | null { ... }
export function storeSession(auth: AuthResponse) { ... }
export function clearStoredSession() { ... }

export const authApi = {
  register, login, refresh, me, logout,
};
```

### Concepts

**Why localStorage?**
- It keeps the access token across page refreshes.
- The token is short-lived, so it's convenient but not the long-term session source.
- The real long-lived session is the backend refresh cookie.

**Module-level pure functions**
- These functions don't need React. They are plain helpers used by both the http client (`getStoredAccessToken`) and the AuthContext (`getStoredUser`, `clearStoredSession`).
- Pure modules + a thin React layer is the typical separation in this codebase.

**`withCredentials: true` equivalent**
- The browser's `fetch` opt-in is `credentials: 'include'`.
- Required on `login`, `register`, `refresh`, `logout` because those endpoints set or read the HTTP-only refresh cookie.

### 7. `AuthContext.tsx` — Provider + Hook

```tsx
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());

  const login = useCallback(async (email, password) => {
    const auth = await authApi.login(email, password);
    setUser(auth.user);
  }, []);

  // ...register, logout, refresh similarly...

  useEffect(() => {
    registerAuthCallbacks({
      refresh: async () => {
        const auth = await authApi.refresh();
        setUser(auth.user);
      },
      onAuthFailure: () => {
        clearStoredSession();
        setUser(null);
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      },
    });
  }, []);

  const isAuthenticated = Boolean(user && getStoredAccessToken());

  const value = useMemo(
    () => ({ user, isAuthenticated, login, register, logout, refresh }),
    [user, isAuthenticated, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
```

### Concepts

**Lazy initial state**
- `useState(() => getStoredUser())` — the initial value is computed once, by calling the function. Useful when the initial value is expensive or has side effects (like reading localStorage).
- `useState(getStoredUser())` would call `getStoredUser()` on every render and discard the result. Tiny waste but a real one.

**Co-located actions**
- Login, register, logout, refresh are all defined here. Components don't import the auth API module directly; they get actions from `useAuth()`. That keeps storage updates and React state in sync.

**`useEffect` to bridge with the http client**
- The http client needs a way to refresh and a way to know when refresh fails. The bridge is registered once, on mount.
- `onAuthFailure` clears state and redirects via `window.location` because it can fire from non-React code (an async fetch in `http.ts`).

**`useMemo` on the context value**
- Same reason as in `NotificationContext`: prevents unnecessary re-renders of every consumer when nothing meaningful changed.

### 8. `ProtectedRoute.tsx` — Route Guard

```tsx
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

  if (status === 'checking') return <Spinner />;
  if (status === 'redirect') return <Navigate to="/login" replace />;
  return <>{children}</>;
}
```

### Concepts

**Optimistic + verify pattern**
- If we already have a session in state, allow navigation immediately and let the API verify the token in the background. If the access token is bad, the http client's 401 handler will retry, and on failure clear state + redirect.
- If we don't have a session, try `/auth/refresh` once. The browser may still hold a valid refresh cookie from an earlier visit.

**Avoiding "set state after unmount"**
- The `cancelled` flag in the effect's cleanup prevents a state update if the component unmounted mid-fetch (e.g. user navigated away during the spinner).
- Without it, a stale refresh response could update this guard after the user has navigated away. React 18+ no longer shows the old unmounted-state-update warning, but the guard still prevents stale async work from changing route state.

**`<Navigate>` vs `useNavigate`**
- `<Navigate to="/login" replace />` performs the navigation as a side effect of rendering. Cleaner than calling `navigate()` from a `useEffect`.
- `replace` swaps the current entry instead of pushing a new one — the user can't hit back to land on the protected page they were just bounced from.

**Children pattern**
- `<ProtectedRoute><TaskList /></ProtectedRoute>` reads naturally and keeps the gate composable. The gate decides what to render based on auth status; the child knows nothing about it.

### 9. `Login.tsx` and `Register.tsx`

Both forms now use a hybrid pattern:
- controlled `email` and `password` inputs (`value` + `onChange`) so failed auth attempts preserve what the user typed
- `useActionState` for submit-time validation, pending state, and error state
- success redirects to `/tasks`
- backend/API errors are shown by the global error toast

```tsx
async function loginAction(_previousState: LoginState, formData: FormData) {
  const nextEmail = String(formData.get('email') ?? '').trim();
  const nextPassword = String(formData.get('password') ?? '');

  if (!isValidEmail(nextEmail)) return { error: 'Enter a valid email address.' };
  if (!nextPassword) return { error: 'Password is required.' };

  try {
    await login(nextEmail, nextPassword);
    navigate('/tasks');
    return { error: '' };
  } catch {
    // toast already surfaced by the http client
    return { error: '' };
  }
}

const [state, formAction, isPending] = useActionState(loginAction, { error: '' });
```

### Concepts

**`<form action={formAction}>`**
- React handles submit and passes a `FormData` object into the action. The component does not need `e.preventDefault()`.
- Inputs must have `name` attributes, because `FormData.get('email')` reads by name.

**`try`/`catch` in async actions**
- `try` runs the happy path.
- `catch` returns `{ error: '' }` because the http wrapper already showed a toast. We only need to skip the success redirect.
- `isPending` comes from `useActionState`, so there is no separate `isSubmitting` state.

**Why call `useAuth().login` instead of `authApi.login` directly?**
- The context version updates React state (`setUser(auth.user)`) so the header re-renders immediately.
- Calling the bare auth API module would update localStorage but not React state — the UI wouldn't reflect login until the next state-changing event.

### 10. Header — Auth-Aware Navigation

The header subscribes to auth state via `useAuth()`:

```tsx
const { isAuthenticated, user, logout } = useAuth();
```

Template behavior:
- Logged out: Home, Login, Register
- Logged in: Home, Tasks, user email, Logout

Logout calls the context action (which calls the API + clears storage + sets `user` to null), then navigates to `/login`:

```tsx
async function handleLogout() {
  await logout();
  navigate('/login');
}
```

`<NavLink>` is used instead of `<Link>` so the active route gets a different style automatically:

```tsx
<NavLink
  to="/home"
  className={({ isActive }) =>
    `... ${isActive ? 'bg-slate-700 text-white' : 'text-slate-200 ...'}`
  }
>
  Home
</NavLink>
```

The `className` prop accepts a function in `<NavLink>`. The function receives `{ isActive, isPending }` and returns the class string for the current state.

---

## 11. Routes — `routes/index.tsx` And `routes/ProtectedRoute.tsx`

All route declarations live in [src/routes/index.tsx](src/routes/index.tsx). Keeping them out of `App.tsx` makes `App.tsx` purely about provider composition, and gives routing its own home for future additions like lazy-loaded route bundles or data loaders.

```tsx
// src/routes/index.tsx
import { Navigate, Route, Routes } from 'react-router-dom';
import { Shell } from '@/components/layout/Shell';
import { Login } from '@/features/auth/components/Login';
import { Register } from '@/features/auth/components/Register';
import { Home } from '@/features/home/Home';
import { TaskList } from '@/features/tasks/components/TaskList';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Navigate to="/home" replace />} />
        <Route path="home" element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route
          path="tasks"
          element={
            <ProtectedRoute>
              <TaskList />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Route>
    </Routes>
  );
}
```

### Concepts

**Layout route**
- The outer `<Route element={<Shell />}>` has no `path`. It's a layout route — every nested route renders inside `Shell`'s `<Outlet />`.
- That means every page inherits the header + toast container without each page having to mount them.

**`index` route**
- `<Route index element={<Navigate to="/home" replace />} />` is the default for `/`. Use it instead of `path=""`.

**Catch-all**
- `<Route path="*" ...>` matches anything that didn't match earlier siblings.
- We use it to redirect unknown URLs back to `/home`.

**Element prop in this project**
- This app uses `element={<Foo />}` route definitions. React Router v7 also supports `Component` in some route configurations, but `element` is convenient here because it lets us wrap pages inline, like `<ProtectedRoute><TaskList /></ProtectedRoute>`.

**Wrapping children for protection**
- `<ProtectedRoute><TaskList /></ProtectedRoute>` — the gate decides whether to render the child. Cleaner than a per-page `useEffect` redirect.

---

## 12. `TaskForm.tsx` — Form Component Logic

```tsx
export function TaskForm({ onCreated }: { onCreated: () => void }) {
  async function createTaskAction(_previousState, formData) {
    const title = String(formData.get('title') ?? '').trim();
    const description = String(formData.get('description') ?? '').trim();
    if (!title) return { error: 'Title is required.' };

    try {
      await taskApi.createTask(title, description);
      onCreated();
      return { error: '' };
    } catch {
      // toast surfaced by the http client
      return { error: '' };
    }
  }

  const [state, formAction, isPending] = useActionState(createTaskAction, { error: '' });

  return (
    <form action={formAction}>
      ...
    </form>
  );
}
```

### Concepts

**Props as the "callback up" channel**
- `onCreated` is a function passed from the parent. There is no event system — props are how children notify parents.
- The component intentionally does not pass the new task in the callback payload. The parent refetches from the server to stay authoritative on ordering.

**Form action + uncontrolled inputs**
- `TaskForm` uses `<form action={formAction}>` instead of `onSubmit`.
- `title` and `description` are read from `FormData`, so their inputs need `name` attributes.
- Because those inputs do not use `value` and `onChange`, the browser owns their current values while the user types.
- `useActionState` provides `state.error`, `formAction`, and `isPending`.

**Trim before sending**
- `taskApi.createTask(title, description)` receives values that were trimmed inside the action. Whitespace-only titles fail the local validation (`if (!title)`).

**Error handling without strings on HTTP failure**
- The `catch` block returns the initial form state because the http wrapper already surfaced a toast.
- The submit button returning to "Add Task" is handled by `isPending`.

### Why form actions fit here

`TaskForm` is a good candidate for `<form action>` plus `useActionState`, because it only needs submit-time validation, pending state, error state, an API call, and a reset after success.

```tsx
type TaskFormState = { error: string };

export function TaskForm({ onCreated }: { onCreated: () => void }) {
  async function createTaskAction(
    _previousState: TaskFormState,
    formData: FormData,
  ): Promise<TaskFormState> {
    const title = String(formData.get('title') ?? '').trim();
    const description = String(formData.get('description') ?? '').trim();

    if (!title) return { error: 'Title is required.' };

    await taskApi.createTask(title, description);
    onCreated();
    return { error: '' };
  }

  const [state, formAction, isPending] = useActionState(createTaskAction, {
    error: '',
  });

  return (
    <form action={formAction}>
      <input name="title" required />
      <textarea name="description" />
      {state.error && <div>{state.error}</div>}
      <button disabled={isPending}>
        {isPending ? 'Adding...' : 'Add Task'}
      </button>
    </form>
  );
}
```

Important points:

- `createTaskAction` is the function you write.
- `formAction` is the dispatcher returned by `useActionState`; pass it to `<form action={formAction}>`.
- The action receives `(previousState, formData)`, not just `formData`.
- Defining the action inside `TaskForm` lets it call the `onCreated()` prop after the task is created.
- Inputs need `name` attributes so `formData.get('title')` can read them.
- Without `value` and `onChange`, these inputs are uncontrolled: the browser owns the field values while the user types.
- When the action succeeds, uncontrolled fields reset automatically.
- This Vite app uses client actions. They can call `taskApi`, but they are not server actions unless a server framework supports that.

`Login` and `Register` also use `useActionState`, but they keep controlled `email` and `password` fields so failed auth attempts preserve what the user typed. That is a practical hybrid: form action for submit state, controlled inputs where preserving live field values matters.

---

## 13. `TaskList.tsx` — List Component Logic

```tsx
export function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await taskApi.getTasks();
      setTasks(list);
    } catch { /* toast in http */ }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function toggleTask(task: Task) {
    try {
      const updated = await taskApi.toggleTask(task.id);
      setTasks(list =>
        list.map(t => t.id === task.id ? { ...t, completed: updated.completed } : t),
      );
    } catch { /* toast in http */ }
  }

  async function deleteTask(id: number) {
    try {
      await taskApi.deleteTask(id);
      setTasks(list => list.filter(t => t.id !== id));
    } catch { /* toast in http */ }
  }

  return (...);
}
```

### Concepts

**`useEffect` for one-shot mount work**
- The empty-ish dependency array (`[loadTasks]`, where `loadTasks` is stable) makes the effect run once when the component mounts.
- This is the React idiom for "do this when the component appears."

**`useCallback` for a stable function reference**
- Without `useCallback`, every render creates a new `loadTasks` function. The `useEffect` dependency array would see "the function changed," and the effect would re-run on every render — kicking off a load loop.
- `useCallback(fn, [])` gives a stable reference: the function is created once and reused.

**Why `void loadTasks()`?**
- `loadTasks` is async and returns a `Promise<void>`. `useEffect` callbacks are not allowed to return a promise (only a cleanup function or undefined).
- `void someAsync()` is the idiom for "fire and forget" — TypeScript won't complain about the unused promise.

**Immutable updates with `setState`**
- `setTasks(list => list.map(...))` returns a NEW array. Because the next state is a different reference, React can render the updated list.
- `task.completed = ...` followed by setting the same array reference back can be ignored by React and can also confuse reconciliation.

**`key` is mandatory for list items**

```tsx
{tasks.map(task => (
  <li key={task.id}>...</li>
))}
```

Without `key`, React falls back to position-based identity. Inserts, deletes, or reorders can then cause subtle identity bugs, especially if rows contain local state or user input. Use the server id, not the array index.

**No explicit cancellation here**
- `TaskList` does not abort the initial fetch because this small app has no competing task-list requests and no expensive subscription to clean up.
- In larger components, use a `cancelled` flag or `AbortController` when a stale response could overwrite newer UI state. React 18+ ignores state updates after unmount, but cancellation still prevents wasted work and stale updates.

**Conditional rendering**

```tsx
{isLoading && <Spinner />}
{!isLoading && tasks.length === 0 && <Empty />}
{!isLoading && tasks.length > 0 && <List tasks={tasks} />}
```

`{cond && <Foo />}` is the React idiom for "render `<Foo />` only when `cond` is truthy." Be careful with `{count && <Foo />}` — if `count === 0`, React renders the literal `0`. Use `{count > 0 && <Foo />}` instead.

---

## 14. `Shell.tsx` — Persistent Layout

```tsx
const routeTitles: Record<string, string> = {
  '/home': 'Home',
  '/tasks': 'Tasks',
  '/login': 'Login',
  '/register': 'Register',
};

export function Shell() {
  const { pathname } = useLocation();
  const { t, language } = useI18n();

  useEffect(() => {
    const titleKey = routeTitles[pathname];
    document.title = titleKey ? t(titleKey) : t('APP_NAME');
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
```

### Concepts

**`<Outlet />` is the slot for child routes**
- The shell is registered in [src/routes/index.tsx](src/routes/index.tsx) as a layout route (`<Route element={<Shell />}>...children...</Route>`).
- `<Outlet />` is where React Router drops the active matched child component.

**Document title sync via `useEffect`**
- `useLocation()` gives the current `pathname`.
- `useI18n()` gives the current `language` and `t(key)` translator.
- The effect re-runs whenever any of those change, so the title stays correct after navigation AND after a language switch.

**Why a routeTitles map here?**
- React Router does have data-router features such as loaders, actions, and route handles, but this app uses the simpler `<BrowserRouter><Routes>` setup.
- For this small route tree, a local `routeTitles` map is enough. For more complex needs, you could move title metadata into route handles or use a `<Helmet>`-style library.

---

## 15. `Header.tsx` — Auth-Aware Navigation

```tsx
const { isAuthenticated, user, logout } = useAuth();
const { t } = useI18n();
const navigate = useNavigate();
const [open, setOpen] = useState(false);

// auth-aware nav items
{isAuthenticated && <NavLink to="/tasks">Tasks</NavLink>}
{!isAuthenticated && <NavLink to="/login">Login</NavLink>}
{!isAuthenticated && <NavLink to="/register">Register</NavLink>}
{isAuthenticated && user && <span>{user.email}</span>}
{isAuthenticated && (
  <button onClick={async () => { await logout(); navigate('/login'); }}>
    Logout
  </button>
)}
<LanguageSelector />
```

### Concepts

**Multiple context consumers**
- The header reads from `useAuth()`, `useI18n()`, and uses `useNavigate()`. Each hook is independent — they compose freely.
- Each context only re-renders this component when its OWN value changes.

**Local UI state for the mobile menu**
- The `open` boolean is local — only the header cares about it. No need to lift it to a context.

**Inline async handlers**
- `onClick={async () => { await logout(); navigate('/login'); }}` works fine. The handler is async, JavaScript awaits the promise, then navigates.

---

## 16. `Toasts.tsx` — Global Toast Container

```tsx
export function Toasts() {
  const { notifications } = useNotifications();
  return (
    <div aria-live="polite" aria-atomic="true" className="fixed right-4 top-4 ...">
      {notifications.map(n => <Toast key={n.id} notification={n} />)}
    </div>
  );
}

function Toast({ notification }: { notification: Notification }) {
  const { dismiss } = useNotifications();

  useEffect(() => {
    const t = setTimeout(() => dismiss(notification.id), 5000);
    return () => clearTimeout(t);
  }, [notification.id, dismiss]);

  return (
    <div onClick={() => dismiss(notification.id)} className={...}>
      {notification.message}
    </div>
  );
}
```

### Concepts

**Why the shell mounts `<Toasts />`?**
- Toasts must work on every route. Mounting at the shell level means every page inherits them without each feature wiring its own.
- Removing `<Toasts />` from one page is impossible by accident — it lives outside `<Outlet />`.

**`useEffect` cleanup is critical**
- `setTimeout` returns a numeric id. The cleanup function (`clearTimeout(t)`) cancels the timer if the component unmounts before it fires (e.g. user dismissed the toast manually, which removed the toast from the queue and unmounted this Toast component).
- Without cleanup, `dismiss()` would still run after unmount, attempting to filter a list that may not match.

**Accessibility**
- `aria-live="polite"` lets screen readers announce notifications without interrupting whatever the user was reading.
- `aria-atomic="true"` means the whole region is read out, not just changes — useful for short messages.

**`pointer-events-none` on the container, `pointer-events-auto` on each toast**
- The container is a positioned overlay that would otherwise eat clicks behind it. Disabling pointer events on the container and re-enabling on each toast lets the user click through empty space.

---

## 17. `App.tsx` — Composition Root

```tsx
import { AuthProvider } from '@/features/auth/AuthContext';
import {
  NotificationDispatcherBridge,
  NotificationProvider,
} from '@/features/notifications/NotificationContext';
import { I18nProvider } from '@/features/i18n/I18nContext';
import { AppRoutes } from '@/routes';

export default function App() {
  return (
    <I18nProvider>
      <NotificationProvider>
        <NotificationDispatcherBridge />
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </NotificationProvider>
    </I18nProvider>
  );
}
```

`App.tsx` does only one thing now: compose providers around `<AppRoutes />`. Routing logic lives in [src/routes/index.tsx](src/routes/index.tsx). This split is cosmetic at this size but pays off as soon as you have route loaders, lazy bundles, or multiple route trees.

### Concepts

**Provider order matters**
- `I18nProvider` is outermost — translation strings are needed everywhere, including potentially in error toasts.
- `NotificationProvider` is next — the http client (used by `AuthProvider`) needs to push toasts.
- `NotificationDispatcherBridge` publishes the toast functions to the module-level dispatcher from an effect.
- `AuthProvider` is innermost — it depends on the http client, which depends on the toast dispatcher.

**Wrapping the children, not the parent**
- `<I18nProvider><AuthProvider>...</AuthProvider></I18nProvider>` — providers wrap their children. Anything below sees the provider's `value`.

**`<BrowserRouter>` is in `main.tsx`, not here**
- `<BrowserRouter>` (in [main.tsx](src/main.tsx)) wraps everything so the router hooks are available app-wide. `<Routes>` itself doesn't need to be at the top — only `<BrowserRouter>` does.

---

## 18. `main.tsx` — Entry Point

```tsx
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
```

### Concepts

**`createRoot`**
- React 18+ API for mounting. Replaces the older `ReactDOM.render`.
- The exclamation mark (`getElementById('root')!`) tells TypeScript "I know this is non-null" — the div is in `index.html`.

**`StrictMode`**
- Development-only wrapper. React intentionally re-renders components an extra time and re-runs effects/ref callbacks an extra time to surface bugs like impure renders and missing cleanup.
- Has no effect in production builds.

**`BrowserRouter`**
- Uses the HTML5 History API (`pushState` / `popstate`). Clean URLs, no `#` fragment.
- Requires the dev server / production server to fall back to `index.html` for unknown paths so the React router can handle them. Vite does this automatically.

---

## 19. `vite.config.ts` — Dev Server Proxy

```ts
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 4200,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
```

### Concepts

**Why a proxy?**
- React runs on `:4200`, Express on `:3000`. Browsers block cross-origin requests (CORS).
- The Vite dev server intercepts `/api/*` calls and forwards them server-side, so the browser sees same-origin.

**`rewrite`** — strips the `/api` prefix before forwarding.
- `/api/v1/tasks` becomes `/v1/tasks` on `localhost:3000`.

**Why same-origin?**
- The refresh-token cookie is `HttpOnly` and `SameSite`. With same-origin requests it just works. Cross-origin requires CORS setup AND `credentials: 'include'` AND careful cookie attributes.

**`@/` alias**
- `@/features/auth/AuthContext` resolves to `src/features/auth/AuthContext`. Configured in both Vite (for runtime resolution) and TypeScript (for type checking — see `tsconfig.app.json`).
- Both must agree, otherwise IDE will see imports differently from runtime.

---

## 20. `index.css` — Tailwind v4 Entry

```css
@import "tailwindcss";

@theme {
  --color-primary: #0073dd;
  --color-primary-hover: #005fb6;
  --color-danger: #dc3545;
  --color-success: #28a745;
}

html, body, #root {
  height: 100%;
}
```

### Concepts

**Tailwind v4 single-import setup**
- v4 is configured directly in CSS (no separate `tailwind.config.js`).
- `@import "tailwindcss"` pulls in the entire framework.
- `@theme { ... }` defines custom design tokens. CSS variables prefixed with `--color-` automatically generate `bg-primary`, `text-primary`, `border-primary` utilities.

**Why CSS variables?**
- They become both class utilities (`bg-primary`) AND raw CSS custom properties usable in any non-Tailwind CSS or inline styles.
- Easy to override at runtime for theming.

---

## 21. Testing Infrastructure And Test Files

This project now includes automated testing at three practical levels:

- unit tests for API/client logic
- component and route tests for React behavior
- Playwright E2E tests for real-browser flows

Testing files live next to the source they protect whenever possible. That makes the relationship easy to study:

```txt
src/lib/http.ts
src/lib/http.test.tsx

src/features/auth/api.ts
src/features/auth/api.test.ts

src/features/tasks/api.ts
src/features/tasks/api.test.ts

src/features/tasks/components/TaskList.tsx
src/features/tasks/components/TaskList.test.tsx
```

Cross-cutting test setup lives under `src/test/`:

```txt
src/test/setup.ts              # global Vitest setup and cleanup
src/test/render.tsx            # render helper with common providers
src/test/msw/server.ts         # MSW server setup
src/test/msw/handlers.ts       # default mock handlers
src/test/vitest.d.ts           # test-related type references
```

Browser tests live under:

```txt
e2e/app.spec.ts
```

Configuration files:

```txt
vitest.config.mjs
playwright.config.ts
```

### 21.1 `vitest.config.mjs`

Vitest is the unit/component test runner.

Important configuration:

```js
test: {
  environment: 'jsdom',
  include: ['src/**/*.{test,spec}.{ts,tsx}'],
  setupFiles: ['./src/test/setup.ts'],
  coverage: {
    provider: 'v8',
    thresholds: {
      statements: 75,
      branches: 65,
      functions: 75,
      lines: 75,
    },
  },
}
```

Concepts:

- **`jsdom`** gives tests a browser-like DOM without opening a real browser.
- **`setupFiles`** runs shared setup before tests.
- **`include`** prevents Vitest from accidentally collecting Playwright files.
- **coverage thresholds** make coverage part of the quality gate.

### 21.2 `src/test/setup.ts`

This file runs before/after tests.

It:

- loads `@testing-library/jest-dom/vitest`
- starts MSW before tests
- resets MSW handlers after each test
- unmounts React trees with `cleanup()`
- clears `localStorage` and `sessionStorage`
- restores Vitest mocks

Why this matters:

```txt
Each test must be isolated.
If one test leaves a user in localStorage, another test could pass for the wrong reason.
```

### 21.3 `src/test/render.tsx`

Some components need providers to work:

- router
- i18n
- notification context
- external notification bridge

Instead of repeating that setup everywhere, `renderWithProviders()` wraps the component once.

Concept:

```txt
Production app uses providers in App.tsx.
Tests need the same surrounding context when testing provider-dependent components.
```

### 21.4 API and HTTP tests

Files:

```txt
src/lib/http.test.tsx
src/features/auth/api.test.ts
src/features/tasks/api.test.ts
```

These tests protect the frontend/backend contract.

Examples of behavior tested:

- protected API calls attach `Authorization: Bearer <token>`
- auth endpoints skip bearer tokens
- `401` refreshes and retries
- concurrent `401`s share one refresh request
- refresh failure triggers auth failure behavior
- auth API stores and clears localStorage correctly
- task API calls the correct URLs and unwraps `{ data: ... }`

Interview explanation:

```txt
I test API modules separately because they are shared infrastructure. If the endpoint, method, auth header, or response unwrapping breaks, many UI flows break. I mock fetch or the http module so tests are deterministic and do not need a backend.
```

### 21.5 Component tests

Files:

```txt
src/features/auth/components/Login.test.tsx
src/features/auth/components/Register.test.tsx
src/features/tasks/components/TaskForm.test.tsx
src/features/tasks/components/TaskList.test.tsx
src/components/layout/Header.test.tsx
```

Component tests use React Testing Library.

The important principle:

```txt
Test what the user sees and does, not private React state.
```

Good queries:

```tsx
screen.getByLabelText('Email')
screen.getByRole('button', { name: 'Login' })
screen.getByText('No tasks yet. Add one above!')
```

Examples of behavior tested:

- invalid login email shows an error
- successful login navigates to tasks
- failed login preserves input
- empty task title shows validation error
- successful task creation calls `onCreated`
- failed task creation does not call `onCreated`
- failed task deletion keeps the task visible
- header shows different links based on auth state

### 21.6 Route tests

Files:

```txt
src/routes/index.test.tsx
src/routes/ProtectedRoute.test.tsx
```

These tests verify navigation and auth gates.

Important cases:

- `/` redirects to `/home`
- unknown paths redirect to `/home`
- authenticated users can see protected content
- unauthenticated users get one refresh attempt
- refresh failure redirects to `/login`

Interview explanation:

```txt
ProtectedRoute is important because it controls access to private UI. I test authenticated, refresh-success, and refresh-failure states so the guard behavior is explicit.
```

### 21.7 I18n and notification tests

Files:

```txt
src/features/i18n/I18nContext.test.tsx
src/features/notifications/NotificationContext.test.tsx
```

I18n tests cover:

- stored language
- browser language fallback
- region-tolerant matching
- missing translation fallback
- persisted language changes

Notification tests cover:

- showing notifications
- dismissing notifications
- publishing the external notification dispatcher
- clearing the dispatcher on unmount

These are good examples of testing provider logic without needing a full app page.

### 21.8 Playwright E2E tests

File:

```txt
e2e/app.spec.ts
```

Playwright tests use a real browser.

Current flows:

- home page language switching
- login and task management

The E2E test mocks backend routes at the browser network layer:

```ts
await page.route('**/api/v1/auth/login', async (route) => {
  await fulfillJson(route, {
    data: {
      token: 'e2e-token',
      user: { id: 1, email: 'person@example.com' },
    },
  });
});
```

Why mock backend in E2E?

- the frontend test can run without starting the real backend
- responses are predictable
- failures are easier to diagnose
- the test still uses a real browser and real UI interactions

### 21.9 How the test suite is evaluated

The main commands:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm run e2e
```

Evaluation meaning:

| Command | Purpose |
|---|---|
| `npm run lint` | catches lint/style/hooks issues |
| `npm run typecheck` | catches TypeScript errors |
| `npm run test` | runs Vitest unit/component tests |
| `npm run test:coverage` | runs tests and checks coverage thresholds |
| `npm run build` | verifies production bundle |
| `npm run e2e` | verifies browser-level user journeys |

Current expected result after the testing implementation:

```txt
Vitest: 48 tests passing
Playwright: 2 tests passing
Coverage: above configured thresholds
```

### 21.10 How to design test cases

Use this checklist:

```txt
1. What behavior matters?
2. Is it a unit, component, route, or E2E case?
3. What data or auth state is needed?
4. What dependency should be mocked?
5. What user action or function call triggers the behavior?
6. What assertion proves the behavior?
7. What failure path or edge case should also be covered?
```

Example for task delete:

```txt
Happy path:
  Given a task is visible
  When delete succeeds
  Then the task disappears

Failure path:
  Given a task is visible
  When delete fails
  Then the task stays visible
```

This is better than only testing success because real applications need correct failure behavior.

### 21.11 Interview-ready testing answer

Use this answer:

```txt
In this React project, I use Vitest and React Testing Library for unit and component tests, and Playwright for E2E tests. I start by identifying important behavior, then cover happy paths, failure paths, and edge cases. For UI tests, I interact with the component like a user using labels, roles, and visible text. For API-dependent behavior, I mock fetch, API modules, or browser network routes so the tests are deterministic. I evaluate the suite with lint, TypeScript, unit tests, coverage, build, and E2E checks.
```

---

## Big-picture React concepts

### 1. Component Tree
```
App
└─ I18nProvider
   └─ NotificationProvider
      ├─ NotificationDispatcherBridge (renders null, effect publishes dispatch out)
      └─ AuthProvider
         └─ AppRoutes
            └─ Shell (header + <Outlet /> + <Toasts />)
               ├─ Home / Login / Register
               └─ ProtectedRoute → TaskList → TaskForm
```

### 2. Data flow
- **Parent to Child**: via props.
- **Child to Parent**: via callback props (`onCreated`, `onChange`).
- **Cross-cutting state**: via Context providers consumed with custom hooks.

### 3. API module pattern
- Components are "dumb" — they handle UI and local state.
- Feature API modules in `features/<x>/api.ts` hold network calls and storage helpers.
- The http wrapper centralises bearer-token attachment and friendly error toasts.

### 4. Reactivity model
- Calling a `useState` setter usually schedules a re-render of that component; React can skip it if the next value is identical to the current value.
- Context value changes re-render every consumer.
- `useEffect` is the escape hatch for anything that needs to reach outside React (timers, fetches at mount, document title, subscriptions).

### 5. Async data
- `fetch` wrapped by [http.ts](src/lib/http.ts) — adds bearer, handles 401 retry, surfaces toasts.
- Components use `async/await` inside event handlers and `useEffect` callbacks.
- For mount-time fetches, gate state writes behind a `cancelled` flag or abort the request if a stale response could overwrite newer UI.

### 6. Routing
- URL changes don't reload the page.
- React Router swaps the matched element into the layout's `<Outlet />`.
- `<ProtectedRoute>` is a component-level guard (renders a spinner, then either children or a redirect).

### 7. Forms — controlled inputs and form actions
- Controlled inputs: React state owns the value (`value={x} onChange={(e) => setX(e.target.value)}`).
- Current code: `<form action={formAction}>` with `useActionState(action, initialState)` for task, login, and register submissions.
- `formAction` is the dispatcher returned by `useActionState`; React calls your action function with the current state and submitted `FormData`.
- Form actions read submitted values from `FormData`, so inputs need `name` attributes.
- Client validation can return error state from the action; server errors still surface as toasts.

### 8. Styling
- Tailwind v4 utility classes inline in JSX.
- Custom theme tokens in `index.css` via `@theme { --color-primary: ... }`.
- One CSS file, no SCSS, no per-component stylesheets.

---

## Checklist of concepts to know

Foundation:
- Function components — `function Foo()` returning JSX.
- Props — function arguments as an object.
- Children — special prop for nested JSX.
- JSX rules — `className`, `htmlFor`, camelCase event handlers, `e.preventDefault()`.
- Conditional rendering — `{cond && <Foo />}`.
- List rendering — `.map(...)` with `key`.
- React 19 form actions — `<form action={action}>` receives `FormData`.
- `useActionState` — returns `[state, formAction, isPending]`; `formAction` is the dispatcher passed to the form.

Hooks:
- `useState` — local reactive value + setter.
- `useEffect` — side effects with optional cleanup.
- `useMemo` — cache derived values.
- `useCallback` — cache function references.
- `useRef` — mutable value that doesn't trigger re-renders.
- `useContext` — read from a Context provider.

State management:
- Lifting state up.
- Context + custom hook for cross-cutting state.
- Immutable updates (`setState(prev => ...)`).

Async & HTTP:
- `fetch` wrapped by `src/lib/http.ts` and feature API modules.
- `try`/`catch`/`finally` for loading flags.
- `useEffect` for mount-time loads.
- `cancelled` flag for stale-response protection.

Routing:
- `<BrowserRouter>` at the root.
- `<Routes>` + `<Route>` declarations.
- Layout routes via `<Outlet />`.
- `<Link>` / `<NavLink>` for clickable navigation.
- `useNavigate()` for programmatic navigation.
- `<Navigate>` for declarative redirects.
- Auth gates via wrapper components like `<ProtectedRoute>`.

Infrastructure:
- Vite environment variables (`import.meta.env`).
- Dev proxy for API calls (`/api` → backend).
- Path aliases (`@/` → `src/`).
- Tailwind v4 with `@theme` tokens.
