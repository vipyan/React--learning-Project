# React Concepts For Plain JS Devs - Mental Model Translation

This file maps the React concepts in this project to vanilla JavaScript / DOM mental models.

The project uses React 19 with Vite, TypeScript, Tailwind v4, and React Router v7. It is a "loose port" of an existing app — no class components, no legacy patterns, just function components and hooks.

Current project style:

- Function components with hooks (no classes).
- TypeScript everywhere.
- Local UI state with `useState`.
- Side effects with `useEffect`.
- Shared state with `Context` + custom hooks.
- HTTP via a `fetch`-based wrapper in `src/lib/http.ts`.
- Routing via `react-router-dom` v7.
- Styling with Tailwind v4 utility classes.
- Linting via ESLint flat config in `eslint.config.js`.
- Testing with Vitest, React Testing Library, MSW setup, and Playwright.

---

## 1. State: Plain Variables vs `useState`

**Vanilla JS equivalent:** a variable plus manual DOM updates after every change.

Vanilla JS:

```js
let tasks = [];
let isLoading = true;

// Every place that mutates state must also re-render the DOM by hand.
function setTasks(next) {
  tasks = next;
  renderTaskList();
}
function setIsLoading(next) {
  isLoading = next;
  renderTaskList();
}
```

React:

```tsx
const [tasks, setTasks] = useState<Task[]>([]);
const [isLoading, setIsLoading] = useState(true);
```

Read state by using the variable directly:

```tsx
{tasks.map(...)}
{isLoading && <Spinner />}
```

Write state by calling the setter:

```tsx
setIsLoading(false);
setTasks(tasksFromServer);
```

Update from the previous value with a function setter:

```tsx
setTasks(prev => prev.filter(t => t.id !== id));
```

**Mental model:** `useState` is a variable plus an automatic re-render when the value changes. You never call a `render()` function yourself — calling the setter with a changed value triggers React to re-run the component and patch only the DOM nodes that actually changed.

| Vanilla JS | React |
|---|---|
| `let tasks = []` | `const [tasks, setTasks] = useState([])` |
| read `tasks` | read `tasks` |
| `tasks = next; render()` | `setTasks(next)` |
| `tasks = fn(tasks); render()` | `setTasks(prev => fn(prev))` |

---

## 2. Components: Functions That Return Markup

**Vanilla JS equivalent:** a function that builds a DOM subtree and appends it.

Vanilla JS:

```js
function TaskList() {
  const ul = document.createElement('ul');
  for (const t of tasks) {
    const li = document.createElement('li');
    li.textContent = t.title;
    ul.appendChild(li);
  }
  return ul;
}
document.body.appendChild(TaskList());
```

React:

```tsx
function TaskList() {
  const [tasks] = useState<Task[]>([]);
  return (
    <ul>
      {tasks.map(t => <li key={t.id}>{t.title}</li>)}
    </ul>
  );
}
```

**Key differences:**

- Vanilla JS describes the DOM imperatively (create node, set property, append child).
- React describes the DOM declaratively — you say what it should look like for the current state, React diffs and updates only what changed.
- Vanilla JS re-rendering means nuking and rebuilding (or hand-patching).
- React re-running the component is cheap because the actual DOM update is reconciled against the previous render.

In this project, components live one-per-file as named exports:

```tsx
// src/features/tasks/components/TaskList.tsx
export function TaskList() { ... }
```

---

## 3. Templates: JSX vs `document.createElement`

JSX is HTML-shaped syntax that compiles to function calls. There is no template language.

JSX:

```tsx
<button disabled={isLoading} onClick={save}>
  Save
</button>
```

What it compiles to (roughly):

```js
React.createElement('button', { disabled: isLoading, onClick: save }, 'Save');
```

Vanilla JS doing the same thing:

```js
const btn = document.createElement('button');
btn.disabled = isLoading;
btn.addEventListener('click', save);
btn.textContent = 'Save';
```

| Vanilla JS | JSX |
|---|---|
| `el.textContent = value` | `{value}` |
| `el.disabled = value` | `disabled={value}` |
| `el.addEventListener('click', save)` | `onClick={save}` |
| `el.classList.toggle('x', cond)` | `className={cond ? 'x' : ''}` |
| `input.value = x; input.oninput = ...` | `value={x} onChange={...}` |

Two JSX gotchas that bite vanilla devs:

1. `class` is `className` (because `class` is a reserved word in JS).
2. Inline event handlers receive a synthetic event object — `e.target.value` works, but `e` is React's wrapper, not the raw DOM event.

---

## 4. Lists And Conditionals

Vanilla JS:

```js
if (isLoading) container.appendChild(spinner);
for (const t of tasks) container.appendChild(renderRow(t));
```

React:

```tsx
{isLoading && <Spinner />}
{tasks.map(task => (
  <TaskRow key={task.id} task={task} />
))}
```

The `key` prop is the React equivalent of "this rendered item corresponds to this data item." Without keys, React falls back to position-based matching. Inserts, deletes, and reorders can then cause subtle identity bugs, especially when rows contain local state or user input. Always key by a stable identifier (usually a server id), not the array index.

**Mental model:** `key` lets React reuse DOM nodes across renders. It is identity, not just deduplication.

---

## 5. Immutable Updates

When a state setter receives a value that is identical to the current state by `Object.is`, React can skip the re-render. Mutating an array or object in place does not change its reference, so setting that same value back can be ignored.

Vanilla JS would not care — you just update the DOM directly:

```js
tasks.push(newTask);
render();
```

React:

```tsx
// Wrong — same array reference, so React can skip the update.
tasks.push(newTask);
setTasks(tasks);

// Right — new array reference, React re-renders.
setTasks(prev => [...prev, newTask]);
```

For replacing one item:

```tsx
setTasks(prev =>
  prev.map(t => t.id === updated.id ? updated : t)
);
```

For deleting:

```tsx
setTasks(prev => prev.filter(t => t.id !== id));
```

**Mental model:** treat state values as immutable. Always return a new array/object from the setter callback.

---

## 6. Parent/Child Communication: Props And Callback Props

Vanilla JS does this with custom events or shared module variables:

```js
form.addEventListener('task-created', () => loadTasks());
```

React passes data and callbacks as props (function arguments to the child component):

```tsx
function TaskForm({ onCreated }: { onCreated: () => void }) {
  // ...after a successful create:
  onCreated();
}

function TaskList() {
  const loadTasks = () => { /* ... */ };
  return <TaskForm onCreated={loadTasks} />;
}
```

There is no separate "event" mechanism — passing a function down and calling it is the entire pattern.

This project uses it in [TaskForm](src/features/tasks/components/TaskForm.tsx) and [TaskList](src/features/tasks/components/TaskList.tsx): the form takes an `onCreated` callback, and the parent passes its `loadTasks` reloader.

**Mental model:** anything you would emit as a custom event in vanilla JS, you pass as a function prop in React.

---

## 7. Effects: `useEffect` vs `addEventListener` + Manual Cleanup

Vanilla JS side effects are wired imperatively, often at script load:

```js
window.addEventListener('resize', handleResize);
const id = setInterval(tick, 1000);

// Cleanup on teardown:
window.removeEventListener('resize', handleResize);
clearInterval(id);
```

React centralises this with `useEffect`:

```tsx
useEffect(() => {
  const handler = () => { /* ... */ };
  window.addEventListener('resize', handler);
  return () => window.removeEventListener('resize', handler);
}, []);
```

Two rules:

1. The function passed to `useEffect` runs **after** React has updated the DOM.
2. The optional return value is the cleanup function. React calls it before re-running the effect, and again when the component unmounts.

The dependency array controls when the effect re-runs:

- `[]` — once after mount, cleanup on unmount.
- `[someValue]` — every time `someValue` changes.
- omitted — every render (rarely what you want).

This project uses `useEffect` for:
- one-shot loads on mount (e.g. fetch tasks in [TaskList](src/features/tasks/components/TaskList.tsx))
- syncing `document.title` to the route + language in [Shell.tsx](src/components/layout/Shell.tsx)
- registering the http client's auth callbacks in [AuthContext.tsx](src/features/auth/AuthContext.tsx)

---

## 8. Derived State: `useMemo` And `useCallback`

Vanilla JS would just recompute on every event:

```js
const incompleteCount = tasks.filter(t => !t.completed).length;
```

In React, the component function runs on every render, so cheap derivations can stay inline. Use `useMemo` only when the work is expensive enough that recomputing every render hurts:

```tsx
const incompleteCount = useMemo(
  () => tasks.filter(t => !t.completed).length,
  [tasks]
);
```

`useCallback` is the same idea for functions — it returns a stable reference between renders, useful when passing callbacks to memoised children:

```tsx
const loadTasks = useCallback(async () => {
  const list = await taskApi.getTasks();
  setTasks(list);
}, []);
```

This project uses `useCallback` in [TaskList.tsx](src/features/tasks/components/TaskList.tsx) so `loadTasks` keeps the same identity across renders, which keeps its `useEffect` dependency stable.

**Mental model:** `useMemo` caches a value across renders, `useCallback` caches a function reference across renders. Reach for them only when needed — premature memoisation adds noise.

---

## 9. Reusable Logic: Custom Hooks

Vanilla JS reuses logic with plain functions:

```js
function useStorage(key) {
  return {
    get: () => localStorage.getItem(key),
    set: (v) => localStorage.setItem(key, v),
  };
}
```

React custom hooks are the same idea, but they can call other hooks and own their own state:

```tsx
function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    setTasks(await taskApi.getTasks());
    setIsLoading(false);
  }, []);

  return { tasks, isLoading, load };
}
```

The convention is "anything starting with `use` follows the rules of hooks" — only callable from components or other hooks, only at the top level (no conditional calls).

This project keeps logic inline in components for now; the only "hook factories" we ship are the context consumers (`useAuth`, `useI18n`, `useNotifications`).

---

## 10. Shared State: Context + Custom Hook

Vanilla JS uses a module-level variable plus manual subscription:

```js
let user = null;
const subscribers = new Set();
export const auth = {
  get: () => user,
  set: (u) => { user = u; subscribers.forEach(s => s(u)); },
  subscribe: (fn) => { subscribers.add(fn); return () => subscribers.delete(fn); },
};
```

React provides this with `createContext` + `useContext`:

```tsx
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState<User | null>(null);
  return <AuthContext.Provider value={{ user, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
```

Anything inside the provider can call `useAuth()` and get the same object. When the provider's value changes, every consumer re-renders.

This project has three of these:
- [AuthContext.tsx](src/features/auth/AuthContext.tsx) — current user + login/register/logout
- [NotificationContext.tsx](src/features/notifications/NotificationContext.tsx) — toast queue
- [I18nContext.tsx](src/features/i18n/I18nContext.tsx) — current language + `t(key)`

**Mental model:** context is "module-level state, but scoped to a subtree and React-aware." Wrap the providers near the root, consume them anywhere below.

---

## 11. HTTP: `fetch` Direct Or `fetch` Wrapped

Vanilla JS:

```js
const res = await fetch('/api/tasks');
const tasks = await res.json();
```

This project uses `fetch` too, but wraps it in [src/lib/http.ts](src/lib/http.ts) so every call gets the same treatment:

- attach `Authorization: Bearer <token>` for protected routes
- handle `401` by calling `/auth/refresh` once and retrying
- show a friendly toast on failure
- parse JSON, throw `HttpError` on non-2xx

A component just calls:

```tsx
const tasks = await taskApi.getTasks();
```

which lives in [features/tasks/api.ts](src/features/tasks/api.ts) and calls:

```ts
const res = await http.get<{ data: Task[] }>('/v1/tasks');
return res.data;
```

The wrapper layer is "interceptor logic" implemented with normal async/await — nothing special. Compared to a bare `fetch`, you get one place to change retry/auth/error policy.

---

## 12. Promises: `async`/`await` Everywhere

This is the same in React and vanilla JS — the React part is just where to put the call.

Common shape:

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

Two things to internalise:

1. Component functions themselves cannot be `async`. Wrap async work inside a `useEffect`, an event handler, or a separate function.
2. Async work may finish after the component unmounted or after newer data has replaced it. React 18+ no longer warns for a state update after unmount, but a `cancelled` flag or `AbortController` is still useful when a stale response could update the wrong UI (see [ProtectedRoute.tsx](src/routes/ProtectedRoute.tsx) for an example).

---

## 13. Forms: Controlled Inputs And React 19 Form Actions

Vanilla JS reads input values from the DOM on demand:

```js
form.addEventListener('submit', () => {
  const title = form.querySelector('#title').value;
});
```

React owns the value in state and pushes it back to the DOM on every render. That's a "controlled input":

```tsx
const [title, setTitle] = useState('');

<input
  value={title}
  onChange={(e) => setTitle(e.target.value)}
/>
```

This project now uses React 19 form actions for submit handling:

- [TaskForm.tsx](src/features/tasks/components/TaskForm.tsx) uses `useActionState` with uncontrolled `title` and `description` fields.
- [Login.tsx](src/features/auth/components/Login.tsx) and [Register.tsx](src/features/auth/components/Register.tsx) use `useActionState` for submit state, but keep controlled `email` and `password` fields so failed auth attempts preserve input.

Controlled input pros: form state lives in JS, is easy to validate while typing, and is easy to reset manually.

Controlled input cons: one re-render per keystroke and more state wiring. For large forms, React 19 form actions, uncontrolled inputs, or libraries like react-hook-form can reduce boilerplate.

React 19 gives another option for submit-driven forms: pass a function to `<form action>`.

```tsx
async function createTask(formData: FormData) {
  const title = String(formData.get('title') ?? '');
  await taskApi.createTask(title.trim(), '');
}

<form action={createTask}>
  <input name="title" required />
  <button type="submit">Add Task</button>
</form>
```

That version is uncontrolled: React does not store `title` in state while the user types. The browser owns the input value, and React gives your action a `FormData` snapshot on submit.

For pending and error state, use `useActionState`:

```tsx
async function createTaskAction(_previousState, formData) {
  const title = String(formData.get('title') ?? '');
  if (!title.trim()) return { error: 'Title is required.' };

  await taskApi.createTask(title.trim(), '');
  return { error: '' };
}

const [state, formAction, isPending] = useActionState(createTaskAction, {
  error: '',
});

<form action={formAction}>
  <input name="title" required />
  {state.error && <div>{state.error}</div>}
  <button disabled={isPending}>Add Task</button>
</form>
```

`createTaskAction` is the function you write. `formAction` is the dispatcher React returns. When the form submits, React calls `createTaskAction(previousState, formData)`, then stores the returned value in `state`. In this project's `TaskForm`, define the action inside the component if it needs to call the `onCreated()` prop after the task is created.

In this project, `TaskForm` is the cleanest form-action example. `Login` and `Register` use a hybrid: form action for submission, controlled fields for preserving typed credentials.

---

## 14. Routing: React Router vs `window.location`

Vanilla JS uses `window.location` and `history.pushState`:

```js
history.pushState({}, '', '/tasks');
window.dispatchEvent(new PopStateEvent('popstate'));
```

React Router gives you components and hooks:

```tsx
<Routes>
  <Route element={<Shell />}>
    <Route path="home" element={<Home />} />
    <Route path="tasks" element={<ProtectedRoute><TaskList /></ProtectedRoute>} />
  </Route>
</Routes>
```

| Vanilla JS | React Router v7 |
|---|---|
| `<a href="/tasks">` (full reload) | `<Link to="/tasks">` |
| highlight active link manually | `<NavLink>` (auto `isActive`) |
| reserved DOM container, swap children | `<Outlet />` (renders the matched child route) |
| `history.pushState` | `useNavigate()` |
| read `location.pathname` | `useLocation()` |
| read `:id` from `pathname` | `useParams()` |

This project nests every page under `<Shell />` so the header + toast container render on every route. The `<Outlet />` inside [Shell.tsx](src/components/layout/Shell.tsx) is where the matched child renders.

---

## 15. No Module System — Just Imports

There is no React equivalent to Angular's `@NgModule`, no DI container, no provider tokens. Everything is plain ES modules.

```tsx
import { TaskList } from './tasks/TaskList';
import { taskApi } from '@/features/tasks/api';
```

Sharing logic and state across components is done through:

1. ES module exports (functions, constants, classes).
2. React Context (for state that should be reactive).
3. Component composition (passing children / props).

That's it. The pattern in this project:

- Pure logic → top-level exports in `features/<x>/api.ts`.
- Reactive shared state → a Context provider in a `*Context.tsx` file.
- Per-feature UI → components in their own folder.

---

## 16. Render Lifecycle: When Components Run

The mental loop is simple:

```txt
1. State or props change.
2. React calls the component function again.
3. The function returns new JSX.
4. React diffs new JSX vs the previous render and patches the DOM.
5. After the DOM is committed, useEffect callbacks run.
```

Vanilla JS equivalent: a top-of-file render function you call manually after every event handler. React just does it for you, and only patches the parts of the DOM that actually changed.

Things this implies:

- Anything you write directly in the function body runs every render. Don't `fetch` or `setTimeout` directly there — wrap in `useEffect`.
- Returning JSX is cheap. The DOM diff is what costs, and it's small.
- A state setter call usually schedules a re-render; React can skip it if the next value is identical to the current value. Multiple setters in the same event are batched into one render.

---

## 17. Global Notifications

Vanilla JS would expose a global function:

```js
const notifications = [];
export function showError(msg) {
  notifications.push({ id: ++lastId, msg, kind: 'error' });
  renderToasts();
}
```

This project uses [NotificationContext.tsx](src/features/notifications/NotificationContext.tsx):

```tsx
const { showError, showSuccess } = useNotifications();
showError('Network error.');
```

The trick: the http client lives outside React (it's not a component, can't call hooks), but it still needs to push toasts. The bridge is at the bottom of `NotificationContext.tsx`:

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

The bridge component is mounted near the root in [App.tsx](src/App.tsx). After render, its effect captures the dispatch functions and stores them in a module variable; cleanup clears the variable if the bridge unmounts. Non-React code reads `getExternalNotifier()` to push toasts. Plumbing only — the queue itself still lives in React state.

HTTP errors flow like this:

```txt
http.ts catches the failed fetch
  -> calls getExternalNotifier()?.showError(friendlyMessage)
    -> notifications context state updates
      -> Toasts component re-renders
        -> toast appears
```

---

## 18. Environment And Dev Proxy

Vanilla JS reads environment variables at build time only if you wire it yourself. Vite gives you `import.meta.env`:

```ts
const apiUrl = import.meta.env.VITE_SERVER_URL;
```

[src/lib/env.ts](src/lib/env.ts) wraps this with sensible defaults:

```ts
const fallback = import.meta.env.PROD
  ? 'https://api.chucknorris.io'
  : '/api';

export const env = {
  serverUrl: (import.meta.env.VITE_SERVER_URL as string | undefined) ?? fallback,
  // ...
};
```

The dev proxy is configured in [vite.config.ts](vite.config.ts):

```ts
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:3000',
      rewrite: (path) => path.replace(/^\/api/, ''),
    },
  },
}
```

Purpose:

- Browser calls `/api/v1/tasks` (same-origin, no CORS pain).
- Vite dev server forwards to `http://localhost:3000/v1/tasks`.
- In production, set `VITE_SERVER_URL` to the real API URL — no proxy involved.

---

## 19. Big Mental Shifts From Vanilla JS

1. **The component function is the render.** You never call a render function manually — React does it whenever state changes. Stop reaching for `document.querySelector`.
2. **State is immutable.** Set a new array/object reference. In-place mutation followed by setting the same reference can be ignored.
3. **DOM events become props.** Forget `addEventListener` for component events. Pass a function down as a prop and call it.
4. **Effects are quarantined.** Anything that touches the world outside React (subscriptions, timers, document title, fetches at mount) lives in `useEffect`.
5. **State is local by default.** If two components need the same state, lift it into the closest common parent — or, when that's awkward, into a Context provider.
6. **`key` is identity, not deduplication.** Always key list items by stable ids.
7. **Forms are usually controlled.** The component owns the value; the input reflects it.
8. **Route changes do not reload the page.** React Router swaps the matched element into `<Outlet />`.
9. **There is no DI / module / decorator layer.** Plain ES imports + React Context cover the same ground.

---

## 20. TL;DR Cheat Sheet

| Vanilla JS | React in this project |
|---|---|
| `let x = 0; render()` | `const [x, setX] = useState(0)` |
| read `x` | read `x` |
| `x = next; render()` | `setX(next)` |
| `x = fn(x); render()` | `setX(prev => fn(prev))` |
| `addEventListener('click', save)` | `onClick={save}` |
| `el.disabled = true` | `disabled={true}` |
| `el.classList.toggle('on', cond)` | `className={cond ? 'on' : ''}` |
| `el.value = x; el.oninput = ...` | controlled `value={x} onChange={...}` |
| read form values on submit | `<form action={action}>` receives `FormData` |
| submit result state | `useActionState(action, initialState)` |
| `if (cond) container.append(...)` | `{cond && <Foo />}` |
| `for (const t of tasks) ...` | `tasks.map(t => <Row key={t.id} />)` |
| `addEventListener('resize', h); ...` | `useEffect(() => { addEventListener(...); return () => removeEventListener(...); }, [])` |
| `const memo = computeOnce(...)` | `useMemo(() => compute(...), [deps])` |
| module-level singleton + manual subscribers | `createContext` + `useContext` |
| `fetch('/api/tasks').then(...)` | `await taskApi.getTasks()` (wrapped in [http.ts](src/lib/http.ts)) |
| `history.pushState('/x')` | `useNavigate()('/x')` |
| `<a href>` (full reload) | `<Link to>` (no reload) |
| reserved container | `<Outlet />` |
| `import.meta.env` | `import.meta.env` |

---

## 21. Current Project Flow

The task feature is the cleanest place to study the React patterns end-to-end.

Loading the list:

```txt
TaskList mounts
  -> useEffect runs loadTasks
    -> setIsLoading(true)
    -> await taskApi.getTasks()         // src/features/tasks/api.ts
      -> http.get('/v1/tasks')          // src/lib/http.ts adds bearer token
        -> fetch returns { data: [...] }
      -> task API module unwraps to Task[]
    -> setTasks(list)
    -> setIsLoading(false)
  -> React re-renders TaskList with rows
```

Creating a task:

```txt
TaskForm submit
  -> <form action={formAction}>
    -> React builds FormData from named inputs
    -> createTaskAction(previousState, formData)
      -> validate title, return { error } if invalid
      -> await taskApi.createTask(...)
      -> call onCreated() so the parent reloads tasks
      -> return { error: '' }
    -> useActionState updates state and isPending
    -> on success, uncontrolled fields reset automatically
```

HTTP errors:

```txt
fetch fails or returns non-2xx
  -> http.ts builds friendly message based on status
  -> getExternalNotifier().showError(message)
    -> NotificationContext updates its notifications state
      -> Toasts re-renders
        -> toast appears for 5s
```

Auth boot:

```txt
AuthProvider mounts
  -> reads stored user/token from localStorage
  -> useEffect registers refresh + onAuthFailure callbacks with the http client
ProtectedRoute renders
  -> if isAuthenticated, render children
  -> else call refresh(); on success render children, on failure <Navigate to="/login">
```

This is the current mental model:

```txt
JSX reads state.
Setters update state.
useEffect connects to the world outside React.
Context shares state across the tree.
The shell owns the header and toast queue, so every route inherits them.
```

If those five lines feel obvious, the codebase will read fast.

---

## 22. Testing: Manual DOM Checks vs Automated Tests

**Vanilla JS mental model:** open the browser, click around, and inspect whether the DOM changed correctly.

Manual testing:

```txt
1. Open the app.
2. Go to login.
3. Type invalid email.
4. Click submit.
5. Visually check that an error appears.
```

Automated React test:

```tsx
await user.type(screen.getByLabelText('Email'), 'not-an-email');
await user.type(screen.getByLabelText('Password'), 'password');
fireEvent.submit(form);

expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
```

The automated version does the same thing every time and fails loudly if the behavior breaks.

### Test types in this project

| Test type | Vanilla JS equivalent | Project examples |
|---|---|---|
| Unit test | Call one function and compare the result | `src/features/tasks/api.test.ts`, `src/features/auth/api.test.ts` |
| Component test | Build a DOM section, click it, inspect output | `Login.test.tsx`, `TaskList.test.tsx`, `Header.test.tsx` |
| Route/integration test | Change URL and check rendered page | `src/routes/index.test.tsx`, `ProtectedRoute.test.tsx` |
| E2E test | Use the app in a real browser | `e2e/app.spec.ts` |

### Arrange, Act, Assert

Most tests follow this pattern:

```txt
Arrange: prepare mocks, data, route, and rendered component
Act: click, type, submit, or call the function
Assert: verify output, navigation, API call, or state visible in the DOM
```

Example from this project:

```txt
Arrange: mock taskApi.deleteTask() to reject
Act: click Delete
Assert: the task is still visible
```

That test matters because the app intentionally uses server-confirmed updates. A failed delete should not remove the row from the UI.

### Mocking: replacing real dependencies

In vanilla JS you might temporarily replace a function:

```js
window.fetch = () => Promise.resolve(fakeResponse);
```

In Vitest, the same idea is cleaner:

```ts
vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
```

Or for modules:

```ts
vi.mock('../api', () => ({
  taskApi: {
    getTasks: vi.fn(),
    deleteTask: vi.fn(),
  },
}));
```

Why mock?

- Tests run without a backend.
- Tests are deterministic.
- You can force success, failure, 401, network errors, and edge cases.

### React Testing Library mental model

React Testing Library asks: "What would the user see or do?"

Prefer:

```tsx
screen.getByRole('button', { name: 'Login' })
screen.getByLabelText('Password')
screen.getByText('No tasks yet. Add one above!')
```

Avoid testing implementation details:

```tsx
container.querySelector('.some-private-class')
component.state.isLoading
```

Users do not see component state. They see text, labels, buttons, headings, and navigation.

### Async testing

React updates after promises resolve, so async UI tests wait for the final visible result.

Use:

```tsx
await screen.findByText('Tasks page');
await vi.waitFor(() => expect(taskApi.deleteTask).toHaveBeenCalledWith(1));
```

Do not assert too early, because the component may still be loading.

### Coverage

Coverage means "which code ran during tests."

The important metrics are:

- Statements: individual instructions that ran.
- Branches: `if`/`else` paths that ran.
- Functions: functions that were called.
- Lines: source lines that ran.

Current project coverage is above the configured thresholds:

```txt
Statements: 75% required
Branches:   65% required
Functions:  75% required
Lines:      75% required
```

Coverage is a signal, not the full goal. A test can execute code without proving the right behavior. Good tests combine coverage with meaningful assertions.

### Commands to remember

```bash
npm run test
npm run test:coverage
npm run e2e
```

Full confidence check:

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npm run e2e
```

### Interview translation

If asked how testing is done in this project:

```txt
We use Vitest and React Testing Library for unit/component tests, and Playwright for real-browser E2E flows. We test behavior instead of implementation details. API calls and auth state are mocked so tests are deterministic. For critical flows, we cover happy paths, failure paths, and edge cases, then evaluate with assertions, TypeScript, linting, coverage, build, and E2E commands.
```
