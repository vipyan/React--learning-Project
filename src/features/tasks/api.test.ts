import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '@/lib/http';
import { taskApi } from './api';
import type { Task } from './types';

vi.mock('@/lib/http', () => ({
  http: {
    delete: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
  },
}));

const task = {
  id: 1,
  title: 'Write tests',
  description: 'Cover important behavior',
  completed: false,
} satisfies Task;

describe('taskApi', () => {
  beforeEach(() => {
    vi.mocked(http.delete).mockReset();
    vi.mocked(http.get).mockReset();
    vi.mocked(http.patch).mockReset();
    vi.mocked(http.post).mockReset();
  });

  it('fetches and unwraps task lists', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [task] });

    await expect(taskApi.getTasks()).resolves.toEqual([task]);

    expect(http.get).toHaveBeenCalledWith('/v1/tasks');
  });

  it('creates and unwraps tasks', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: task });

    await expect(taskApi.createTask('Write tests', 'Cover behavior')).resolves.toEqual(task);

    expect(http.post).toHaveBeenCalledWith('/v1/tasks', {
      title: 'Write tests',
      description: 'Cover behavior',
    });
  });

  it('toggles tasks with an empty patch body', async () => {
    const updated = { ...task, completed: true };
    vi.mocked(http.patch).mockResolvedValue({ data: updated });

    await expect(taskApi.toggleTask(1)).resolves.toEqual(updated);

    expect(http.patch).toHaveBeenCalledWith('/v1/tasks/1', {});
  });

  it('deletes tasks', async () => {
    vi.mocked(http.delete).mockResolvedValue(undefined);

    await expect(taskApi.deleteTask(1)).resolves.toBeUndefined();

    expect(http.delete).toHaveBeenCalledWith('/v1/tasks/1');
  });
});
