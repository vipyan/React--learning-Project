import { expect, test, type Page, type Route } from '@playwright/test';

interface Task {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

async function mockApi(page: Page) {
  let tasks: Task[] = [
    {
      id: 1,
      title: 'Existing task',
      description: 'Already loaded',
      completed: false,
    },
  ];

  await page.route('**/api/v1/auth/login', async (route) => {
    await fulfillJson(route, {
      data: {
        token: 'e2e-token',
        user: { id: 1, email: 'person@example.com' },
      },
    });
  });

  await page.route('**/api/v1/auth/refresh', async (route) => {
    await fulfillJson(route, {
      data: {
        token: 'e2e-token',
        user: { id: 1, email: 'person@example.com' },
      },
    });
  });

  await page.route('**/api/v1/auth/logout', async (route) => {
    await route.fulfill({ status: 204 });
  });

  await page.route('**/api/v1/tasks', async (route) => {
    const method = route.request().method();
    if (method === 'GET') {
      await fulfillJson(route, { data: tasks });
      return;
    }

    if (method === 'POST') {
      const payload = route.request().postDataJSON() as { title: string; description: string };
      const task: Task = {
        id: tasks.length + 1,
        title: payload.title,
        description: payload.description || null,
        completed: false,
      };
      tasks = [...tasks, task];
      await fulfillJson(route, { data: task }, 201);
      return;
    }

    await route.fallback();
  });

  await page.route(/.*\/api\/v1\/tasks\/\d+$/, async (route) => {
    const id = Number(route.request().url().split('/').pop());
    const method = route.request().method();

    if (method === 'PATCH') {
      tasks = tasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      );
      await fulfillJson(route, { data: tasks.find((task) => task.id === id) });
      return;
    }

    if (method === 'DELETE') {
      tasks = tasks.filter((task) => task.id !== id);
      await route.fulfill({ status: 204 });
      return;
    }

    await route.fallback();
  });
}

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test('home page supports language switching', async ({ page }) => {
  await page.goto('/home');

  await expect(page.getByRole('heading', { name: 'Hello world!' })).toBeVisible();

  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'French' }).click();

  await expect(page.getByRole('heading', { name: 'Bonjour le monde !' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Accueil' })).toBeVisible();
});

test('user can log in and manage tasks', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email').fill('person@example.com');
  await page.getByLabel('Password').fill('password');
  await page.getByRole('button', { name: 'Login' }).click();

  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByText('Existing task')).toBeVisible();

  await page.getByLabel(/Title/).fill('New browser task');
  await page.getByLabel('Description').fill('Created in Playwright');
  await page.getByRole('button', { name: 'Add Task' }).click();

  await expect(page.getByText('New browser task')).toBeVisible();

  await page.getByRole('checkbox').first().click();
  await expect(page.getByText('Existing task')).toHaveClass(/line-through/);

  await page.getByRole('button', { name: 'Delete' }).first().click();
  await expect(page.getByText('Existing task')).toBeHidden();
});
