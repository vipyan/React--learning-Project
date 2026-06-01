# React - Plain Explanation For This Project

This file explains the React ideas used in this project in beginner-friendly language. It assumes you know JavaScript and the DOM, but not React.

The project is a Single-Page Application (SPA): one HTML file is loaded, and React updates the page contents as the user navigates. The user never sees a full page reload.

Project version:

- React: 19
- React Router: 7
- Build tool: Vite 6
- Styling: Tailwind CSS 4
- Linting: ESLint flat config in `eslint.config.js`
- Forms: React 19 form actions with `useActionState`; controlled fields where useful
- HTTP: a thin `fetch`-based wrapper in `src/lib/http.ts`
- Shared state: React Context (auth, notifications, i18n)
- Testing: Vitest + React Testing Library for unit/component tests, Playwright for E2E tests

---

## Table Of Contents

1. [The Big Picture](#1-the-big-picture)
2. [How This React App Starts](#2-how-this-react-app-starts)
3. [No Module System — Just Files](#3-no-module-system--just-files)
4. [Components](#4-components)
5. [JSX](#5-jsx)
6. [State With useState](#6-state-with-usestate)
7. [Reading State In JSX](#7-reading-state-in-jsx)
8. [Updating State](#8-updating-state)
9. [Why Immutable Updates Matter](#9-why-immutable-updates-matter)
10. [Component Communication With Props](#10-component-communication-with-props)
11. [Shared State With Context](#11-shared-state-with-context)
12. [Imports Instead Of Dependency Injection](#12-imports-instead-of-dependency-injection)
13. [HTTP And Async Work](#13-http-and-async-work)
14. [Forms In This Project](#14-forms-in-this-project)
15. [Routing](#15-routing)
16. [Re-renders And When They Happen](#16-re-renders-and-when-they-happen)
17. [Notifications](#17-notifications)
18. [Vanilla JS Pattern vs React Pattern](#18-vanilla-js-pattern-vs-react-pattern)
19. [Files To Study In Order](#19-files-to-study-in-order)
20. [Testing In This Project](#20-testing-in-this-project)
21. [Quick Reference](#21-quick-reference)

---

## 1. The Big Picture

React builds the browser UI from components. A component is just a JavaScript function that returns a description of the DOM (called JSX).

In this project:

- `App` is the top-level component that wires the providers and routes.
- `Shell` is the shared layout: header + page content + toast container.
- `Home`, `Login`, `Register`, `TaskList` are the pages.
- `TaskForm` is the inline form embedded inside `TaskList`.
- `Header` shows nav links that change based on auth state.
- `features/tasks/api.ts`, `features/auth/api.ts` hold the network calls.
- `http.ts` is the single layer that adds bearer tokens and handles 401 retries.
- `AuthContext`, `NotificationContext`, `I18nContext` are the three pieces of shared state.

The key React idea:

```tsx
const [tasks, setTasks] = useState<Task[]>([]);
const [isLoading, setIsLoading] = useState(true);
```

`useState` returns a tuple: the current value and a setter. Calling the setter with a changed value triggers React to re-run the component function and update the DOM.

To read state, use the variable directly:

```tsx
{isLoading && <Spinner />}
{tasks.map(t => <Row key={t.id} task={t} />)}
```

To write state, call the setter:

```tsx
setTasks(newList);
```

To update from the previous value, pass a function:

```tsx
setTasks(prev => [...prev, newTask]);
```

---

## 2. How This React App Starts

The browser loads `index.html`. Inside that file there is one mount point:

```html
<div id="root"></div>
<script type="module" src="/src/main.tsx"></script>
```

Then `src/main.tsx` runs:

```tsx
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
```

That means:

1. Find the `#root` div in the page.
2. Tell React to take it over.
3. Wrap the whole tree in `BrowserRouter` so route hooks work anywhere below.
4. Render the `App` component as the entry point.

`StrictMode` is a development-only wrapper that re-renders components an extra time, re-runs effects/ref callbacks an extra time, and checks for deprecated APIs. It does not affect production builds.

---

## 3. No Module System — Just Files

React has no equivalent to a "module class" or DI container. Plain ES module imports do the job:

```tsx
import { TaskList } from '@/features/tasks/components/TaskList';
import { taskApi } from '@/features/tasks/api';
```

Files are organised by feature in `src/`:

```txt
src/
├── App.tsx                  # provider composition
├── main.tsx                 # entry point
├── index.css                # Tailwind v4 entry + theme tokens
├── lib/                     # stateless utilities (env, http)
├── components/
│   └── layout/              # cross-feature layout (Shell, Header)
├── features/                # business features
│   ├── auth/                # auth feature (types, api, context, components)
│   ├── tasks/               # tasks feature
│   ├── notifications/       # toast queue
│   ├── i18n/                # translations + language selector
│   └── home/                # home page
└── routes/                  # routing infrastructure (AppRoutes, ProtectedRoute)
```

The pattern: each feature owns its types, network calls, state (context), and components. Stateless utilities go in `lib/`. Cross-feature layout (Shell/Header) goes in `components/layout/`. Routing lives by itself in `routes/`.

The `@/` alias points at `src/`, configured in both `tsconfig.app.json` and `vite.config.ts`. This lets you write:

```tsx
import { useAuth } from '@/features/auth/AuthContext';
```

instead of long relative paths like `'../../auth/AuthContext'`.

---

## 4. Components

A component is one piece of UI. In this project, every component is a **function** that returns JSX.

Example from this project:

```tsx
export function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  return (
    <ul>
      {tasks.map(t => <li key={t.id}>{t.title}</li>)}
    </ul>
  );
}
```

To use a component, render it as JSX with capital first letter:

```tsx
<TaskList />
```

Lower-case names like `<div>` are HTML; capitalised names like `<TaskList>` are React components.

This project always names components with PascalCase and exports them as named exports (`export function TaskList()`). One component per file, file name matches the component.

---

## 5. JSX

JSX is HTML-shaped syntax inside JavaScript. It compiles to function calls — there is no template language and no runtime parsing.

### Interpolating values

Curly braces hold any JavaScript expression:

```tsx
<h1>{user.email}</h1>
<p>{count + 1} items</p>
<span>{isLoading ? 'Loading...' : 'Done'}</span>
```

### Attributes

JSX attributes look like HTML, with a few differences:

- `class` becomes `className`
- `for` becomes `htmlFor`
- inline event handlers are camelCase functions: `onClick`, `onChange`, `onSubmit`

```tsx
<button
  className="rounded bg-primary px-4 py-2"
  disabled={isSubmitting}
  onClick={handleClick}
>
  Save
</button>
```

### Conditional rendering

```tsx
{isLoading && <Spinner />}
{error ? <Error message={error} /> : <Content />}
```

### Lists

```tsx
{tasks.map(task => (
  <li key={task.id}>{task.title}</li>
))}
```

The `key` prop is required when rendering a list. It tells React which DOM node corresponds to which data item across re-renders. Use a stable id from your data, never the array index.

---

## 6. State With useState

State is data the component owns and remembers across re-renders.

Plain variable (does not work for state):

```tsx
let count = 0;
function Counter() {
  return <button onClick={() => count++}>{count}</button>;
  // The variable changes but React never re-runs the component, so the DOM doesn't update.
}
```

Correct: use `useState`:

```tsx
function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

`useState(0)` returns `[currentValue, setterFunction]`. The setter triggers a re-render with the new value.

Mental model:

- `useState(initialValue)` — declare a piece of state with a starting value.
- read it — use the variable.
- write — call the setter.
- React usually schedules a re-render after a setter call; it can skip the work if the next value is identical to the current one.

In this project, [TaskList.tsx](src/features/tasks/components/TaskList.tsx) declares two pieces of state:

```tsx
const [tasks, setTasks] = useState<Task[]>([]);
const [isLoading, setIsLoading] = useState(true);
```

The TypeScript generic `<Task[]>` is needed because `useState([])` would otherwise be inferred as `never[]`.

---

## 7. Reading State In JSX

In JSX, just use the variable. No function call, no special syntax:

From [TaskList.tsx](src/features/tasks/components/TaskList.tsx):

```tsx
{isLoading && (
  <div className="flex justify-center py-6">
    <div className="animate-spin ..." />
  </div>
)}

{!isLoading && tasks.length === 0 && (
  <div>No tasks yet.</div>
)}

{!isLoading && tasks.length > 0 && (
  <ul>
    {tasks.map(task => (
      <li key={task.id}>{task.title}</li>
    ))}
  </ul>
)}
```

From [TaskForm.tsx](src/features/tasks/components/TaskForm.tsx):

```tsx
{error && <div>{error}</div>}
<button disabled={isSubmitting}>
  {isSubmitting ? 'Adding...' : 'Add Task'}
</button>
```

Common beginner mistake — calling state like a function:

```tsx
<button disabled={isSubmitting()}>  // wrong, isSubmitting is a value
```

Correct:

```tsx
<button disabled={isSubmitting}>     // right
```

---

## 8. Updating State

Use the setter directly when replacing the entire value:

```tsx
setIsLoading(true);
setTasks(tasksFromServer);
```

Use a function setter when the next value depends on the previous one:

```tsx
setTasks(prev => prev.filter(t => t.id !== id));
setCount(prev => prev + 1);
```

Function setters matter because state updates are asynchronous and can be batched. If two updates happen in the same event handler, the function form sees the most recent value, the direct form sees a stale snapshot.

Example from [TaskList.tsx](src/features/tasks/components/TaskList.tsx) — toggle one task locally after the server confirms:

```tsx
async function toggleTask(task: Task) {
  const updated = await taskApi.toggleTask(task.id);
  setTasks(list =>
    list.map(t => t.id === task.id ? { ...t, completed: updated.completed } : t)
  );
}
```

Example — remove one task:

```tsx
setTasks(list => list.filter(t => t.id !== id));
```

Example — add a notification (in [NotificationContext.tsx](src/features/notifications/NotificationContext.tsx)):

```tsx
setNotifications(list => [...list, { id, message, kind }]);
```

The key rule:

Do not mutate the previous state. Always return a new array/object from the setter.

---

## 9. Why Immutable Updates Matter

When a state setter receives a value that is identical to the current state by `Object.is`, React can skip the re-render. Mutating an array in place keeps the same reference, so setting that same array back can be ignored.

Risky:

```tsx
tasks.push(newTask);
setTasks(tasks);     // same reference, may not re-render correctly
```

Correct:

```tsx
setTasks(prev => [...prev, newTask]);
```

Same idea for objects.

Risky:

```tsx
task.completed = true;
setTasks(tasks);
```

Correct:

```tsx
setTasks(prev =>
  prev.map(t => t.id === task.id ? { ...t, completed: true } : t)
);
```

This creates a new array and a new object for the changed task. React sees a new reference and re-renders.

The list rendering also needs `key`:

```tsx
{tasks.map(task => (
  <li key={task.id}>...</li>
))}
```

Without `key`, React falls back to position-based identity. Inserts, deletes, or reorders can then cause subtle bugs because React may match later rows by position instead of by the task they represent.

---

## 10. Component Communication With Props

Props are how parent components pass data and callbacks to children. They are just function arguments — JSX attributes become an object passed to the component function.

Parent passes a value down:

```tsx
function Parent() {
  const [user, setUser] = useState(null);
  return <Welcome user={user} />;
}

function Welcome({ user }) {
  return <p>Hello, {user.email}</p>;
}
```

Parent passes a callback down so the child can notify it:

```tsx
function Parent() {
  const handleCreated = () => loadTasks();
  return <TaskForm onCreated={handleCreated} />;
}

function TaskForm({ onCreated }: { onCreated: () => void }) {
  // ...after a successful create:
  onCreated();
}
```

This project uses that pattern in [TaskList.tsx](src/features/tasks/components/TaskList.tsx) and [TaskForm.tsx](src/features/tasks/components/TaskForm.tsx):

```tsx
<TaskForm onCreated={loadTasks} />
```

When the form successfully creates a task, it calls `onCreated()`. The parent reloads the list from the server.

Props can be data (`user={user}`), callbacks (`onCreated={loadTasks}`), or even children:

```tsx
<ProtectedRoute>
  <TaskList />
</ProtectedRoute>
```

`children` is a special prop containing whatever was nested inside the JSX tags. [ProtectedRoute.tsx](src/routes/ProtectedRoute.tsx) uses it to render the protected page only after auth is confirmed.

---

## 11. Shared State With Context

When two unrelated components need the same state, "lifting state up" stops working — you would have to thread it through every parent. Context solves that.

A context has three parts:

1. The context object: `createContext`.
2. A provider component that wraps the tree and exposes a `value`.
3. A consumer hook that reads the value.

This project's auth context lives in [AuthContext.tsx](src/features/auth/AuthContext.tsx):

```tsx
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState<User | null>(getStoredUser());
  // ...login, register, logout, refresh functions...

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, login, register, logout, refresh }),
    [user, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
```

Anywhere inside `<AuthProvider>`, a component can call:

```tsx
const { user, login, logout, isAuthenticated } = useAuth();
```

The header reads `isAuthenticated` to switch between Login/Register and Logout. The login form calls `login()`. None of these components need to know where the auth state lives — they just consume the hook.

This project has three contexts, all wired up at the root in [App.tsx](src/App.tsx):

- `I18nProvider` — current language + `t(key)` translator
- `NotificationProvider` — toast queue
- `AuthProvider` — user + auth actions

The order matters: `AuthProvider` uses the http client, which uses the notification dispatcher, which lives inside `NotificationProvider`. Wrap outer-to-inner accordingly.

---

## 12. Imports Instead Of Dependency Injection

There is no DI container in React. To use a reusable API module, just import it:

```tsx
import { taskApi } from '../api';

const list = await taskApi.getTasks();
```

[features/tasks/api.ts](src/features/tasks/api.ts) is a plain module that exports an object with methods. No decorators, no providers, no tokens.

For state that needs to be reactive across components, use a Context (see section 11). For pure functions (formatters, validators, network calls), plain imports are enough.

The module naming convention in this project:

- `api.ts` — network calls and storage helpers for a feature.
- `*Context.tsx` — provider + hook for reactive shared state.

Examples:

- [features/auth/api.ts](src/features/auth/api.ts) — network calls + localStorage helpers.
- [AuthContext.tsx](src/features/auth/AuthContext.tsx) — reactive `user` state, exposes `login/logout/refresh`.

---

## 13. HTTP And Async Work

Network calls use `fetch`, wrapped in [src/lib/http.ts](src/lib/http.ts) so every call gets the same treatment:

- attach `Authorization: Bearer <token>` for protected API routes
- handle 401 by calling `/auth/refresh` once and retrying
- show a friendly toast on failure
- parse JSON, throw `HttpError` on non-2xx

A feature API module [features/tasks/api.ts](src/features/tasks/api.ts) calls the wrapper:

```ts
export const taskApi = {
  async getTasks(): Promise<Task[]> {
    const res = await http.get<{ data: Task[] }>('/v1/tasks');
    return res.data;
  },
  // ...
};
```

The task and auth API endpoints used here wrap successful JSON payloads in `{ data: ... }`. The feature API module unwraps that once so components see plain `Task[]` or `User` data.

Component usage:

```tsx
async function loadTasks() {
  setIsLoading(true);
  try {
    setTasks(await taskApi.getTasks());
  } catch {
    // toast already surfaced by the http layer
  } finally {
    setIsLoading(false);
  }
}
```

Important React rule: component functions cannot be `async` themselves. Wrap async work inside:

- an event handler (button click, form submit)
- a `useEffect` callback (or a function called from one)
- a function that you call from one of the above

[TaskList.tsx](src/features/tasks/components/TaskList.tsx) uses `useEffect` to trigger the initial load:

```tsx
useEffect(() => {
  void loadTasks();
}, [loadTasks]);
```

The `void` keyword tells TypeScript "I know this returns a promise; I'm intentionally not awaiting it."

---

## 14. Forms In This Project

Earlier versions of this project used controlled inputs for every form field: each input's value came from React state. That pattern is still useful to understand, especially because `Login` and `Register` still use controlled `email` and `password` fields to preserve typed values after failed auth attempts.

The older controlled shape looked like this:

```tsx
const [title, setTitle] = useState('');
const [description, setDescription] = useState('');
const [isSubmitting, setIsSubmitting] = useState(false);
const [error, setError] = useState('');

<input
  value={title}
  onChange={(e) => setTitle(e.target.value)}
/>
<textarea
  value={description}
  onChange={(e) => setDescription(e.target.value)}
/>
{error && <div>{error}</div>}
<button disabled={isSubmitting}>
  {isSubmitting ? 'Adding...' : 'Add Task'}
</button>
```

In that older controlled shape, submission went through a regular `onSubmit` handler:

```tsx
async function submit(e: FormEvent) {
  e.preventDefault();             // stop the browser from doing a full page submit
  setError('');
  if (!title.trim()) {
    setError('Title is required.');
    return;
  }
  setIsSubmitting(true);
  try {
    await taskApi.createTask(title.trim(), description.trim());
    setTitle('');
    setDescription('');
    onCreated();
  } catch {
    // toast surfaced by the http client
  } finally {
    setIsSubmitting(false);
  }
}
```

`e.preventDefault()` is important — without it, the form does a full page submit.

Older controlled submit flow:

1. Stop the browser's default submit.
2. Clear previous error.
3. Validate title.
4. Set `isSubmitting` to true.
5. Call the API.
6. On success: clear fields, call `onCreated`.
7. Reset `isSubmitting`.
8. On HTTP failure, the http wrapper already showed a toast.

### Current React 19 form action pattern

This project now uses React 19 form actions for submit handling. With this pattern, inputs can be uncontrolled: the browser owns the field values while the user types, and React passes a `FormData` snapshot to your action when the form submits.

Plain action shape, without pending/error state:

```tsx
async function createTask(formData: FormData) {
  const title = String(formData.get('title') ?? '');
  const description = String(formData.get('description') ?? '');
  await taskApi.createTask(title.trim(), description.trim());
}

<form action={createTask}>
  <input name="title" required />
  <textarea name="description" />
  <button type="submit">Add Task</button>
</form>
```

The important details:

- `action={createTask}` is a function, not a URL.
- React calls `createTask(formData)` on submit.
- Inputs need `name` attributes because `FormData` reads values by name.
- After a successful action, uncontrolled fields are reset automatically.
- In this Vite SPA, this is a client action; it can call `taskApi`, but it is not a server action.

The implemented shape uses `useActionState`, because the forms need pending and validation state:

```tsx
type TaskFormState = { error: string };

function TaskForm({ onCreated }: { onCreated: () => void }) {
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

`createTaskAction` is the function you write. `formAction` is the dispatcher React returns from `useActionState`; you pass it to `<form action={formAction}>`. In `TaskForm`, defining the action inside the component lets it call the `onCreated()` prop after a successful API call. When the form submits, React calls:

```txt
createTaskAction(previousState, formData)
```

and stores whatever it returns in `state`.

Best fit in this project:

- `TaskForm` — best candidate, because it only needs submit-time validation, API call, pending state, error state, and form reset.
- `Login` / `Register` — also use `useActionState`, but keep controlled `email` and `password` fields so failed auth attempts preserve what the user typed.
- Checkboxes, delete buttons, logout, and language selection — keep event handlers; they are not form-submission workflows.

---

## 15. Routing

Routing uses `react-router-dom` v7. Route definitions live in [src/routes/index.tsx](src/routes/index.tsx), while [App.tsx](src/App.tsx) only composes providers around `<AppRoutes />`:

```tsx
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
```

Important ideas:

- The outer `<Route element={<Shell />}>` is the layout route. Every nested route renders inside `Shell`'s `<Outlet />`, so the header and toast container appear on every page.
- `<Route index ...>` is the default for `/`.
- `<Route path="*" ...>` is the catch-all for unknown URLs.
- `<Navigate ... replace />` redirects without adding a history entry.
- `<ProtectedRoute>` (in [src/routes/ProtectedRoute.tsx](src/routes/ProtectedRoute.tsx)) gates `/tasks`. If the user is not authenticated, it tries to refresh the access token once. On failure, it `<Navigate to="/login">`.

In components, navigate programmatically with the `useNavigate` hook:

```tsx
const navigate = useNavigate();
navigate('/tasks');
```

Or use `<Link to="...">` / `<NavLink to="...">` for clickable links. `<NavLink>` automatically adds an "active" class when the current URL matches.

The shell uses `useLocation` to read the current path and update `document.title` whenever the route or language changes:

```tsx
const { pathname } = useLocation();
const { t, language } = useI18n();

useEffect(() => {
  const titleKey = routeTitles[pathname];
  document.title = titleKey ? t(titleKey) : t('APP_NAME');
}, [pathname, language, t]);
```

---

## 16. Re-renders And When They Happen

Re-rendering is how React updates the DOM:

```txt
1. State changes (a setter is called).
2. React calls the component function again.
3. The function returns new JSX.
4. React diffs new JSX against the previous render.
5. React patches only the DOM nodes that actually changed.
6. After commit, useEffect callbacks run.
```

Things that trigger a re-render:

- `useState` setter is called.
- A parent re-renders and passes a new prop.
- A `useContext` value changes.

Things that do NOT trigger a re-render:

- Mutating an object in place.
- Changing a `let` variable inside the component (it gets reset on every render anyway).
- Anything outside React's reactive primitives.

Practical rule:

If a value should affect what the user sees, store it in `useState` (or in a context). If it is just a derived value used during render, compute it inline in the component body — that runs every render anyway.

Performance note: React is fast enough that you rarely need to optimise re-renders. Reach for `useMemo`, `useCallback`, or `React.memo` only after you measure.

---

## 17. Notifications

This app has a global toast queue.

The queue lives in [NotificationContext.tsx](src/features/notifications/NotificationContext.tsx):

```tsx
const [notifications, setNotifications] = useState<Notification[]>([]);

const showError = (message: string) =>
  setNotifications(list => [...list, { id: nextId++, message, kind: 'error' }]);

const dismiss = (id: number) =>
  setNotifications(list => list.filter(n => n.id !== id));
```

The shell renders the queue as toasts in [Toasts.tsx](src/features/notifications/Toasts.tsx):

```tsx
{notifications.map(n => (
  <Toast key={n.id} notification={n} />
))}
```

Each `<Toast>` auto-dismisses after 5 seconds via `useEffect`:

```tsx
useEffect(() => {
  const t = setTimeout(() => dismiss(notification.id), 5000);
  return () => clearTimeout(t);
}, [notification.id, dismiss]);
```

The cleanup function (`return () => clearTimeout(t)`) is important — without it, the timeout would still fire if the toast is dismissed early.

### How HTTP errors get toasts

The http client lives outside React (it's a plain module, not a component, so it can't call `useNotifications`). The bridge:

```tsx
let externalDispatcher = null;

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

A bridge component is mounted near the root in [App.tsx](src/App.tsx). After render, its effect pulls `showError` from the context and stores it in a module variable; its cleanup clears that variable when the bridge unmounts. The http client calls `getExternalNotifier()?.showError(message)` from non-React code.

That gives this flow:

```txt
fetch fails
  -> http.ts builds friendly message based on status code
  -> getExternalNotifier().showError(message)
    -> NotificationContext setNotifications updates state
      -> Toasts re-renders with the new toast
        -> toast appears for 5s, then auto-dismisses
```

The shell owns the toast container so every route inherits it. Feature components don't have to wire their own.

---

## 18. Vanilla JS Pattern vs React Pattern

### Local Boolean State

Vanilla JS:

```js
let isLoading = true;
isLoading = false;
render();
```

React:

```tsx
const [isLoading, setIsLoading] = useState(true);
setIsLoading(false);   // React re-renders automatically
```

JSX:

```tsx
{isLoading && <Spinner />}
```

### Local Array State

Vanilla JS:

```js
let tasks = [];
tasks.push(newTask);
render();
```

React:

```tsx
const [tasks, setTasks] = useState<Task[]>([]);
setTasks(prev => [...prev, newTask]);
```

JSX:

```tsx
{tasks.map(t => <Row key={t.id} task={t} />)}
```

### Event handlers

Vanilla JS:

```js
btn.addEventListener('click', save);
```

React:

```tsx
<button onClick={save}>Save</button>
```

### Conditional class

Vanilla JS:

```js
li.classList.toggle('completed', task.completed);
```

React:

```tsx
<li className={task.completed ? 'completed' : ''}>
```

### Subscribing to global state

Vanilla JS:

```js
const subs = new Set();
function setUser(u) { user = u; subs.forEach(fn => fn(u)); }
subs.add(redrawHeader);
```

React:

```tsx
const { user } = useAuth();   // re-renders this component when `user` changes
```

### One-time setup on mount

Vanilla JS:

```js
window.addEventListener('load', loadInitialData);
```

React:

```tsx
useEffect(() => {
  loadInitialData();
}, []);
```

### Reading URL

Vanilla JS:

```js
const path = window.location.pathname;
```

React:

```tsx
const { pathname } = useLocation();
```

### Programmatic navigation

Vanilla JS:

```js
window.location.href = '/tasks';   // full reload
history.pushState({}, '', '/tasks'); // need to re-render manually
```

React:

```tsx
const navigate = useNavigate();
navigate('/tasks');   // no reload, React Router handles it
```

---

## 19. Files To Study In Order

Start at the entry point:

```txt
src/main.tsx
src/App.tsx
src/index.css
src/lib/env.ts
```

Then routing and layout:

```txt
src/components/layout/Shell.tsx
src/components/layout/Header.tsx
src/features/notifications/Toasts.tsx
```

Then the simplest page:

```txt
src/features/home/Home.tsx
```

Then the task feature (the cleanest place to study the patterns end-to-end):

```txt
src/features/tasks/types.ts
src/features/tasks/api.ts
src/features/tasks/components/TaskList.tsx
src/features/tasks/components/TaskForm.tsx
```

Then global error handling:

```txt
src/lib/http.ts
src/features/notifications/NotificationContext.tsx
```

Then auth:

```txt
src/features/auth/types.ts
src/features/auth/api.ts
src/features/auth/AuthContext.tsx
src/routes/ProtectedRoute.tsx
src/features/auth/components/Login.tsx
src/features/auth/components/Register.tsx
```

Finally i18n:

```txt
src/features/i18n/translations.ts
src/features/i18n/I18nContext.tsx
src/features/i18n/LanguageSelector.tsx
```

Then testing:

```txt
vitest.config.mjs
src/test/setup.ts
src/lib/http.test.tsx
src/features/tasks/components/TaskList.test.tsx
src/features/auth/components/Login.test.tsx
e2e/app.spec.ts
```

Study goal:

1. Understand the entry point and how the providers/routes wire up.
2. Understand how components render JSX from state.
3. Understand how `useState` and immutable updates drive re-renders.
4. Understand how Context shares state across the tree.
5. Understand how the http wrapper centralises bearer tokens and error handling.
6. Understand how routing nests pages inside a shared shell.
7. Understand how tests prove the important behavior still works.

---

## 20. Testing In This Project

Testing is how we prove the app still works after code changes.

This project now has automated tests for the important behavior:

- API wrapper behavior in `src/lib/http.test.tsx`
- auth storage and auth API behavior in `src/features/auth/api.test.ts`
- task API behavior in `src/features/tasks/api.test.ts`
- login/register form behavior in `src/features/auth/components/*.test.tsx`
- task form/list behavior in `src/features/tasks/components/*.test.tsx`
- protected route behavior in `src/routes/ProtectedRoute.test.tsx`
- route redirect behavior in `src/routes/index.test.tsx`
- i18n behavior in `src/features/i18n/I18nContext.test.tsx`
- notification behavior in `src/features/notifications/NotificationContext.test.tsx`
- real-browser smoke flows in `e2e/app.spec.ts`

### The simple mental model

Think of tests as automated questions:

```txt
If the user types a bad email, does the login form show the right error?
If the server rejects task deletion, does the task stay visible?
If a protected API returns 401, does the HTTP client refresh and retry?
If refresh fails, does the user go back to login?
```

Each test usually follows this shape:

```txt
Arrange: set up data, mocks, route, or component
Act: do the user action or function call
Assert: check the result
```

Example:

```txt
Arrange: render the Login component and mock login()
Act: type email/password and submit
Assert: login() was called and the app navigated to /tasks
```

### Unit tests

Unit tests check one small module.

Example:

```txt
src/features/tasks/api.test.ts
```

It checks that `taskApi.getTasks()` calls the correct URL and unwraps `{ data: [...] }` into a plain `Task[]`.

### Component tests

Component tests render React components and interact with them like a user.

Example:

```txt
src/features/tasks/components/TaskList.test.tsx
```

It checks:

- loading/empty/populated states
- checkbox toggle behavior
- delete behavior
- failure behavior

React Testing Library encourages user-style queries:

```tsx
screen.getByRole('button', { name: 'Delete' })
screen.getByLabelText('Email')
screen.getByText('No tasks yet. Add one above!')
```

That is better than checking internal state, because users do not see internal state. Users see labels, buttons, headings, and text.

### End-to-end tests

End-to-end tests run in a real browser with Playwright.

Example:

```txt
e2e/app.spec.ts
```

It checks:

- the home page loads
- language switching works
- login works
- task create/toggle/delete works

The backend is mocked in the browser test, so the test is stable and does not need a real server.

### How tests are evaluated

Important commands:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm run e2e
```

What each command proves:

| Command | What it checks |
|---|---|
| `npm run lint` | style, hooks rules, lint rules |
| `npm run typecheck` | TypeScript correctness |
| `npm run test` | unit/component tests |
| `npm run test:coverage` | tests plus coverage thresholds |
| `npm run build` | production build works |
| `npm run e2e` | browser user flows work |

Coverage means "how much code was executed by tests." It is useful, but it is not enough alone. A good test must also assert meaningful behavior.

### Interview answer

If asked "How do you write test cases?", answer like this:

```txt
I identify the important behavior first. Then I write happy-path, failure-path, and edge-case tests. For small logic, I use unit tests. For React UI, I render the component and interact with it like a user. For critical user journeys, I use E2E tests. I mock external dependencies like APIs so tests are fast and deterministic.
```

---

## 21. Quick Reference

### Declare state

```tsx
const [count, setCount] = useState(0);
const [tasks, setTasks] = useState<Task[]>([]);
const [error, setError] = useState('');
```

### Read state

In JSX:

```tsx
<p>{count}</p>
<button disabled={isSubmitting}>...</button>
```

In code:

```tsx
const next = count + 1;
```

### Replace state

```tsx
setCount(10);
setError('Title is required.');
setTasks(tasksFromServer);
```

### Update from previous value

```tsx
setCount(prev => prev + 1);
setTasks(prev => prev.filter(t => t.id !== id));
```

### Add to a state array

```tsx
setTasks(prev => [...prev, newTask]);
```

### Replace one item in a state array

```tsx
setTasks(prev =>
  prev.map(t => t.id === updated.id ? updated : t)
);
```

### Delete from a state array

```tsx
setTasks(prev => prev.filter(t => t.id !== id));
```

### One-time effect on mount

```tsx
useEffect(() => {
  loadTasks();
}, []);
```

### Effect with cleanup

```tsx
useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}, []);
```

### Callback prop

```tsx
function TaskForm({ onCreated }: { onCreated: () => void }) {
  // ...
  onCreated();
}

<TaskForm onCreated={loadTasks} />
```

### Context consumer hook

```tsx
const { user, login, logout } = useAuth();
const { showError } = useNotifications();
const { t, language, setLanguage } = useI18n();
```

### HTTP call

```tsx
const tasks = await taskApi.getTasks();
await taskApi.createTask(title, description);
await taskApi.deleteTask(id);
```

### Programmatic navigation

```tsx
const navigate = useNavigate();
navigate('/tasks');
navigate('/login', { replace: true });
```

### Read URL

```tsx
const { pathname } = useLocation();
```

---

## Final Mental Model

Think of this project like this:

```txt
JSX describes the DOM as a function of state.
useState declares state and returns a setter.
useEffect connects to anything outside React (timers, fetches, document title).
Context shares state across unrelated components.
The http wrapper centralises bearer tokens and error toasts.
Routing nests every page inside the shell so the header + toasts always render.
```

The most important useState habit:

```txt
read with:    const [x, setX] = useState(...)
write with:   setX(newValue)
update with:  setX(prev => fn(prev))
never:        mutate prev in place
```

If you internalise that, the codebase will read fast.
