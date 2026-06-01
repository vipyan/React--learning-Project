# Testing Explanation For This React Project

This document explains why tests are needed, the testing concepts used in this project, how tests are evaluated, and how to talk about test cases in an interview.

Project path:

```text
C:\Users\vipin\OneDrive\Desktop\Folders\dev\Angular andEXPERIMENT\Perch\React
```

## 1. Why Tests Are Needed

Tests are written to prove that the application still behaves correctly after code changes.

In this project, tests are especially useful because the app has behavior that can break quietly:

- Auth state is stored in `localStorage`.
- The HTTP client attaches bearer tokens to protected API calls.
- A `401` response should trigger token refresh and retry.
- Failed refresh should clear auth state and redirect the user to login.
- Login and register forms validate user input.
- Task creation, toggle, and delete depend on server-confirmed responses.
- Language selection changes visible UI text.
- Toast notifications are triggered from both React code and non-React code.
- Protected routes should not show private pages to logged-out users.

Without tests, you would only catch many of these problems by manually clicking through the app every time.

Tests give you:

- Regression protection: old behavior stays working after new changes.
- Confidence while refactoring: you can change implementation while preserving behavior.
- Documentation: tests show expected behavior in executable form.
- Faster feedback: automated checks are faster than manual testing.
- Better interview readiness: you can explain how you identify cases, mock dependencies, and verify results.

## 2. Testing Stack Used In This Project

The project uses these tools:

```text
Vitest                    Unit and component test runner
React Testing Library     Renders React components and queries the UI like a user
user-event                Simulates realistic user typing/clicking
jest-dom                  Extra DOM assertions like toBeInTheDocument()
jsdom                     Browser-like DOM environment for Vitest
MSW                       API mocking infrastructure for tests
Playwright                Real browser end-to-end tests
V8 coverage               Coverage report for Vitest
```

Scripts are defined in `package.json`:

```json
{
  "lint": "eslint .",
  "typecheck": "tsc -b",
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage",
  "e2e": "playwright test",
  "e2e:ui": "playwright test --ui",
  "build": "tsc -b && vite build"
}
```

## 3. Types Of Tests In This Project

### Unit Tests

Unit tests check a small piece of logic in isolation.

Examples:

- `src/features/auth/api.test.ts`
- `src/features/tasks/api.test.ts`
- `src/lib/http.test.tsx`

What they verify:

- API functions call the correct endpoint.
- Responses are unwrapped correctly.
- Sessions are stored and cleared correctly.
- HTTP errors are converted into friendly app behavior.

Example idea:

```text
Given a stored access token
When the app calls /v1/tasks
Then the HTTP client should add Authorization: Bearer <token>
```

### Component Tests

Component tests render React components and verify user-visible behavior.

Examples:

- `src/features/auth/components/Login.test.tsx`
- `src/features/auth/components/Register.test.tsx`
- `src/features/tasks/components/TaskForm.test.tsx`
- `src/features/tasks/components/TaskList.test.tsx`
- `src/components/layout/Header.test.tsx`

What they verify:

- Form validation messages appear.
- Successful login navigates to `/tasks`.
- Failed login preserves input.
- Task list renders loading, empty, and populated states.
- Delete/toggle only update UI after server success.
- Header changes depending on auth state.

React Testing Library encourages testing behavior, not implementation. For example, tests query by label, role, and visible text instead of CSS classes or internal state.

Good:

```ts
screen.getByRole('button', { name: 'Login' })
screen.getByLabelText('Email')
```

Less useful:

```ts
container.querySelector('.some-css-class')
```

### Integration-Style Route Tests

These tests verify that multiple pieces work together.

Examples:

- `src/routes/ProtectedRoute.test.tsx`
- `src/routes/index.test.tsx`

What they verify:

- `/` redirects to `/home`.
- Unknown paths redirect to `/home`.
- `/tasks` is protected.
- A logged-out user is redirected to `/login` after refresh fails.
- A successful refresh allows private content.

These are not full browser tests, but they test routing and provider behavior together.

### End-To-End Tests

End-to-end tests run in a real browser using Playwright.

File:

```text
e2e/app.spec.ts
```

What they verify:

- Home page loads.
- Language switching works in the browser.
- User can log in.
- User can create, toggle, and delete tasks.

The E2E tests mock backend responses using Playwright route handlers, so the tests do not require a real backend server.

## 4. Test Configuration Files

### `vitest.config.mjs`

This config tells Vitest how to run tests:

- Use `jsdom` as the environment.
- Include only files inside `src` ending with `.test.ts`, `.test.tsx`, `.spec.ts`, or `.spec.tsx`.
- Load `src/test/setup.ts` before tests.
- Generate coverage with the V8 provider.
- Enforce coverage thresholds.

Important coverage thresholds:

```js
thresholds: {
  statements: 75,
  branches: 65,
  functions: 75,
  lines: 75,
}
```

If coverage drops below these thresholds, `npm run test:coverage` fails.

### `src/test/setup.ts`

This file runs before each Vitest test.

It does these things:

- Adds `jest-dom` matchers.
- Starts the MSW test server.
- Cleans up React components after each test.
- Clears `localStorage` and `sessionStorage`.
- Restores Vitest mocks.

This keeps tests isolated. One test should not leak state into another test.

### `src/test/render.tsx`

This is a helper for rendering components with common providers:

- `MemoryRouter`
- `I18nProvider`
- `NotificationProvider`
- `NotificationDispatcherBridge`

When a component needs those providers, use this helper instead of repeating setup in every test.

### `src/test/msw/server.ts` and `src/test/msw/handlers.ts`

These files set up MSW for API mocking. MSW is useful when you want tests to mock network requests at the request/response layer instead of mocking modules directly.

In the current suite, many tests use direct module or fetch mocks because they are smaller and more focused. MSW is available for broader integration-style tests.

### `playwright.config.ts`

This config tells Playwright:

- Test files live in `e2e`.
- Start the Vite dev server before running tests.
- Use Chromium.
- Use `http://127.0.0.1:4200` as the base URL.

## 5. How Tests Are Evaluated

Tests are evaluated in several layers.

### 1. Lint Evaluation

Command:

```bash
npm run lint
```

What it checks:

- Code style and syntax rules.
- React hooks rules.
- TypeScript lint rules.
- Unused variables in lint-covered files.

If lint fails, the code quality gate fails before tests even matter.

### 2. TypeScript Evaluation

Command:

```bash
npm run typecheck
```

What it checks:

- Type correctness.
- Invalid imports.
- Incorrect function signatures.
- Unsafe TypeScript usage based on the project config.

This catches bugs that runtime tests might miss.

### 3. Unit And Component Test Evaluation

Command:

```bash
npm run test
```

Vitest evaluates tests by:

- Loading each matching test file.
- Running `describe` and `it` blocks.
- Executing assertions like `expect(value).toBe(...)`.
- Failing the test if an assertion fails or an unexpected error is thrown.

Example:

```ts
expect(login).toHaveBeenCalledWith('person@example.com', 'password');
expect(screen.getByText('Tasks page')).toBeInTheDocument();
```

If all assertions pass, the test passes.

If any assertion fails, the test fails.

### 4. Coverage Evaluation

Command:

```bash
npm run test:coverage
```

Coverage answers this question:

```text
How much of the source code was executed by tests?
```

Common coverage metrics:

- Statements: individual code statements executed.
- Branches: `if`, `else`, ternary, and conditional paths executed.
- Functions: functions called by tests.
- Lines: source lines executed.

Current coverage after implementation:

```text
Statements: 89.88%
Branches:   79.53%
Functions:  86.60%
Lines:      92.66%
```

Coverage is useful, but it does not prove quality by itself. A bad test can execute code without checking meaningful behavior. Good tests need both coverage and strong assertions.

### 5. Build Evaluation

Command:

```bash
npm run build
```

What it checks:

- TypeScript build passes.
- Vite production build succeeds.
- App can be bundled for deployment.

### 6. End-To-End Evaluation

Command:

```bash
npm run e2e
```

Playwright evaluates the app in a real browser.

It checks:

- The page actually loads.
- User interactions work.
- Routes navigate correctly.
- Real browser DOM behavior is correct.

The E2E suite currently has:

```text
2 tests passed
```

## 6. Important Testing Concepts

### Arrange, Act, Assert

Most test cases follow this structure:

```text
Arrange: set up data, mocks, and component
Act: perform the user action or function call
Assert: verify the expected result
```

Example from login testing:

```text
Arrange: mock useAuth().login and render Login page
Act: type email/password and submit form
Assert: login was called and the page navigated to Tasks
```

### Happy Path

The normal successful flow.

Example:

```text
User enters valid login credentials, login succeeds, user goes to /tasks.
```

### Error Path

What happens when something fails.

Example:

```text
Task delete API fails, so the task should remain visible.
```

### Edge Case

A boundary or unusual input.

Examples:

- Empty title in task form.
- Invalid email.
- Short password.
- Corrupt user JSON in localStorage.
- Missing translation key.

### Mock

A mock replaces a real dependency in a test.

Examples from this project:

- Mock `taskApi.createTask` so the component test does not call a real backend.
- Mock `useAuth` so route tests can simulate logged-in or logged-out users.
- Mock `fetch` so HTTP tests can simulate `401`, network error, or success.

### Spy

A spy watches whether a function was called.

Example:

```ts
expect(taskApi.deleteTask).toHaveBeenCalledWith(1);
```

### Stub

A stub returns a controlled value.

Example:

```ts
vi.mocked(taskApi.getTasks).mockResolvedValue([task]);
```

### Test Isolation

Each test should be independent.

This project clears storage and restores mocks after each test in `src/test/setup.ts`.

Why this matters:

```text
If one test logs in a user and the next test accidentally sees that user in localStorage, the second test may pass for the wrong reason.
```

### Test Pyramid

A common testing strategy:

```text
Many unit tests
Some component/integration tests
Few end-to-end tests
```

Reason:

- Unit tests are fast and precise.
- Component tests verify UI behavior.
- E2E tests are realistic but slower and more fragile.

This project follows that idea:

```text
48 Vitest tests
2 Playwright E2E tests
```

## 7. How Testing Is Done In This Project

### HTTP Client Testing

File:

```text
src/lib/http.test.tsx
```

Main behaviors tested:

- Protected API calls include bearer token.
- Auth endpoints do not include bearer token.
- `204` responses return `undefined`.
- Text responses are parsed.
- Protected `401` triggers refresh.
- Refresh retry uses the new token.
- Concurrent `401`s share one refresh request.
- Refresh failure calls auth failure callback.
- Network errors show friendly toast.

Interview explanation:

```text
I tested the HTTP client separately because it is shared infrastructure. If token attachment or refresh retry breaks, many features break. I mocked fetch so I could simulate success, 401, refresh failure, and network failure without needing a backend.
```

### Auth API Testing

File:

```text
src/features/auth/api.test.ts
```

Main behaviors tested:

- Store and read session from localStorage.
- Clear session.
- Corrupt user JSON is handled safely.
- Login/register/refresh unwrap API envelopes.
- `me()` stores current user.
- Logout failures are swallowed.

Interview explanation:

```text
I tested storage helpers because auth bugs often come from stale or invalid localStorage. I also tested API wrappers to make sure the frontend contract matches the backend response shape.
```

### Task API Testing

File:

```text
src/features/tasks/api.test.ts
```

Main behaviors tested:

- `getTasks()` calls `/v1/tasks`.
- `createTask()` posts title and description.
- `toggleTask()` sends a PATCH with an empty body.
- `deleteTask()` calls the correct delete URL.

Interview explanation:

```text
These tests protect the API contract. If someone changes a URL, method, or response unwrapping, tests fail quickly.
```

### Login And Register Form Testing

Files:

```text
src/features/auth/components/Login.test.tsx
src/features/auth/components/Register.test.tsx
```

Main behaviors tested:

- Invalid email shows an error.
- Missing or short password shows an error.
- Successful login/register navigates to tasks.
- Failed login preserves input fields.

Interview explanation:

```text
I tested these forms from the user's perspective. I type into fields, submit the form, and assert on visible output or navigation. I do not test internal React state directly.
```

### Protected Route Testing

File:

```text
src/routes/ProtectedRoute.test.tsx
```

Main behaviors tested:

- Authenticated user sees private content.
- Unauthenticated user gets one refresh attempt.
- Refresh success shows private content.
- Refresh failure redirects to login.

Interview explanation:

```text
Protected routes are security-sensitive UI behavior. I tested both already-authenticated and refresh-based access, plus failure redirection.
```

### Task UI Testing

Files:

```text
src/features/tasks/components/TaskForm.test.tsx
src/features/tasks/components/TaskList.test.tsx
```

Main behaviors tested:

- Empty title validation.
- Create task uses trimmed input.
- Parent refresh callback runs after successful create.
- Empty task list message appears.
- Loaded tasks render correctly.
- Toggle updates after server confirmation.
- Failed toggle does not update UI.
- Delete removes task after server success.
- Failed delete keeps task visible.

Interview explanation:

```text
The task UI intentionally avoids optimistic updates. The tests verify that UI changes only happen after the API succeeds, which protects against showing false state when the server rejects an operation.
```

### I18n Testing

File:

```text
src/features/i18n/I18nContext.test.tsx
```

Main behaviors tested:

- Stored language wins over browser language.
- Browser language region matching works.
- Missing translation falls back to English, then key.
- Language changes are persisted.
- Hook throws if used outside provider.

Interview explanation:

```text
I tested language selection logic because it has multiple fallback paths. Branch coverage matters here because each fallback path is important.
```

### Notification Testing

File:

```text
src/features/notifications/NotificationContext.test.tsx
```

Main behaviors tested:

- Show error notification.
- Dismiss notification.
- External dispatcher bridge is published.
- External dispatcher bridge is cleared on unmount.

Interview explanation:

```text
The app has non-React code that needs to show toasts. The bridge test proves that the HTTP client can reach the notification system safely.
```

### Header And Route Testing

Files:

```text
src/components/layout/Header.test.tsx
src/routes/index.test.tsx
```

Main behaviors tested:

- Logged-out users see Home/Login/Register.
- Logged-in users see Tasks/email/Logout.
- Logout navigates to login.
- Language selector changes visible nav text.
- Root and unknown routes redirect to home.

Interview explanation:

```text
I tested navigation based on auth state because it is user-visible and easy to break when route or auth logic changes.
```

### E2E Testing

File:

```text
e2e/app.spec.ts
```

Main behaviors tested:

- Home page language switching.
- Login and task management in a real browser.

Interview explanation:

```text
The E2E tests cover the most important user journeys. I mock backend API responses at the browser network layer so the tests are stable and do not depend on a real backend being available.
```

## 8. How To Write A New Test Case

Use this process:

```text
1. Identify the behavior.
2. Decide the test level.
3. Arrange required state and mocks.
4. Perform the action.
5. Assert the visible or returned result.
6. Add error and edge cases.
```

### Example: Testing A New Form Field

Suppose task priority is added.

Test cases:

```text
1. Priority dropdown renders.
2. Default priority is Medium.
3. User can select High.
4. Create task sends priority to API.
5. Missing required priority shows validation error, if priority is required.
```

Component test shape:

```ts
it('sends selected priority when creating a task', async () => {
  vi.mocked(taskApi.createTask).mockResolvedValue(task);
  const user = userEvent.setup();
  const onCreated = vi.fn();

  render(<TaskForm onCreated={onCreated} />);

  await user.type(screen.getByLabelText(/title/i), 'Write tests');
  await user.selectOptions(screen.getByLabelText(/priority/i), 'High');
  fireEvent.submit(screen.getByRole('button', { name: /add task/i }).closest('form')!);

  await vi.waitFor(() => {
    expect(taskApi.createTask).toHaveBeenCalledWith('Write tests', '', 'High');
  });
});
```

## 9. How To Decide What Test Cases To Write

A good test plan includes:

### Positive Cases

These prove normal behavior works.

Examples:

- Valid login succeeds.
- Task creation succeeds.
- Language changes correctly.

### Negative Cases

These prove failures are handled correctly.

Examples:

- Invalid email shows error.
- API delete failure keeps task visible.
- Refresh failure redirects to login.

### Boundary Cases

These prove limits are handled.

Examples:

- Empty title.
- Short password.
- Missing translation key.
- Corrupt localStorage JSON.

### State-Based Cases

These prove UI changes based on app state.

Examples:

- Logged-out header.
- Logged-in header.
- Empty task list.
- Completed task with line-through.

### Async Cases

These prove promises and network-like behavior work.

Examples:

- Loading tasks.
- Refresh and retry after `401`.
- Form submit waits for API result.

## 10. Interview Preparation

### Question: Why do we write tests?

Answer:

```text
We write tests to verify expected behavior, prevent regressions, document requirements, and make refactoring safer. In this project, tests are especially important for auth, protected routing, API error handling, and task CRUD because those flows affect user access and data correctness.
```

### Question: What is the difference between unit, integration, and E2E testing?

Answer:

```text
Unit tests verify one small function or module in isolation. Component or integration tests verify multiple pieces working together, such as a React component with routing or providers. E2E tests run in a real browser and verify complete user journeys like logging in and managing tasks.
```

### Question: What is mocking?

Answer:

```text
Mocking means replacing a real dependency with a controlled fake in a test. For example, instead of calling a real backend, I mock taskApi.getTasks or browser network responses. This makes tests fast, deterministic, and independent from external systems.
```

### Question: How do you test a React component?

Answer:

```text
I render the component with required providers, interact with it like a user using user-event, and assert on visible behavior using accessible queries such as getByRole, getByLabelText, and getByText. I avoid testing internal state directly.
```

### Question: How do you test API failure?

Answer:

```text
I mock the API function or fetch response to reject or return an error status, then assert that the UI handles the failure correctly. For example, a failed delete should leave the task visible because the app only updates task state after the server confirms success.
```

### Question: What is coverage?

Answer:

```text
Coverage measures how much source code was executed by tests. It includes statements, branches, functions, and lines. Coverage is useful as a signal, but meaningful assertions are more important than just executing lines.
```

### Question: What makes a good test case?

Answer:

```text
A good test case is focused, deterministic, readable, and verifies behavior that matters to the user or business logic. It should clearly follow Arrange, Act, Assert and should not depend on another test.
```

### Question: How would you test login in this project?

Answer:

```text
I would test invalid input, missing password, successful login, failed login, and navigation. In component tests, I mock useAuth().login and assert that valid submit navigates to /tasks. In E2E, I mock the backend login response and verify the browser reaches the task page.
```

### Question: How would you test protected routes?

Answer:

```text
I would test three states: already authenticated, not authenticated but refresh succeeds, and not authenticated with refresh failure. The expected results are private content for the first two cases and redirect to /login for the failure case.
```

### Question: How do you avoid flaky tests?

Answer:

```text
I avoid real network calls in unit tests, reset mocks and storage after each test, use accessible queries, wait for async UI changes with findBy or waitFor, and keep E2E tests focused on the most important user journeys.
```

## 11. Commands To Remember

Run all unit/component tests:

```bash
npm run test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run coverage:

```bash
npm run test:coverage
```

Run E2E tests:

```bash
npm run e2e
```

Run E2E UI mode:

```bash
npm run e2e:ui
```

Run full local confidence check:

```bash
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npm run e2e
```

## 12. Practical Checklist For Writing Test Cases

Before writing a test, ask:

- What behavior am I proving?
- Is this a unit, component, integration, or E2E test?
- What dependencies should be mocked?
- What user action or function call triggers the behavior?
- What visible output, state change, or API call proves success?
- What failure case should also be tested?
- Can this test run independently from other tests?

## 13. Summary

Testing in this project is organized around behavior:

- Vitest tests verify functions, components, providers, routes, and async logic.
- React Testing Library tests the UI the way a user sees it.
- Mocks isolate tests from backend and browser state.
- Playwright verifies important real-browser user journeys.
- Coverage and command exit codes evaluate whether the suite passes.

The main idea for interviews:

```text
Do not say "I test everything." Say "I identify critical behavior, test happy paths, error paths, and edge cases at the right level, use mocks for external dependencies, and verify results through assertions and coverage."
```
