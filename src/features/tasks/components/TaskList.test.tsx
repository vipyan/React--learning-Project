import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { taskApi } from '../api';
import type { Task } from '../types';
import { TaskList } from './TaskList';

vi.mock('../api', () => ({
  taskApi: {
    createTask: vi.fn(),
    deleteTask: vi.fn(),
    getTasks: vi.fn(),
    toggleTask: vi.fn(),
  },
}));

const openTask = {
  id: 1,
  title: 'Write tests',
  description: 'Cover task behavior',
  completed: false,
} satisfies Task;

const completedTask = {
  id: 2,
  title: 'Ship feature',
  description: null,
  completed: true,
} satisfies Task;

describe('TaskList', () => {
  beforeEach(() => {
    vi.mocked(taskApi.createTask).mockReset();
    vi.mocked(taskApi.deleteTask).mockReset();
    vi.mocked(taskApi.getTasks).mockReset();
    vi.mocked(taskApi.toggleTask).mockReset();
  });

  it('renders an empty state when there are no tasks', async () => {
    vi.mocked(taskApi.getTasks).mockResolvedValue([]);

    render(<TaskList />);

    expect(await screen.findByText('No tasks yet. Add one above!')).toBeInTheDocument();
  });

  it('renders loaded tasks', async () => {
    vi.mocked(taskApi.getTasks).mockResolvedValue([openTask, completedTask]);

    render(<TaskList />);

    expect(await screen.findByText('Write tests')).toBeInTheDocument();
    expect(screen.getByText('Cover task behavior')).toBeInTheDocument();
    expect(screen.getByText('Ship feature')).toHaveClass('line-through');
  });

  it('updates completion only after the server confirms the toggle', async () => {
    vi.mocked(taskApi.getTasks).mockResolvedValue([openTask]);
    vi.mocked(taskApi.toggleTask).mockResolvedValue({ ...openTask, completed: true });
    const user = userEvent.setup();
    render(<TaskList />);

    const checkbox = await screen.findByRole('checkbox');
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    await vi.waitFor(() => expect(checkbox).toBeChecked());
    expect(taskApi.toggleTask).toHaveBeenCalledWith(1);
  });

  it('leaves completion unchanged when toggle fails', async () => {
    vi.mocked(taskApi.getTasks).mockResolvedValue([openTask]);
    vi.mocked(taskApi.toggleTask).mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    render(<TaskList />);

    const checkbox = await screen.findByRole('checkbox');
    await user.click(checkbox);

    await vi.waitFor(() => expect(taskApi.toggleTask).toHaveBeenCalledTimes(1));
    expect(checkbox).not.toBeChecked();
  });

  it('removes a task only after delete succeeds', async () => {
    vi.mocked(taskApi.getTasks).mockResolvedValue([openTask]);
    vi.mocked(taskApi.deleteTask).mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<TaskList />);

    expect(await screen.findByText('Write tests')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => {
      expect(screen.queryByText('Write tests')).not.toBeInTheDocument();
    });
    expect(taskApi.deleteTask).toHaveBeenCalledWith(1);
  });

  it('keeps a task visible when delete fails', async () => {
    vi.mocked(taskApi.getTasks).mockResolvedValue([openTask]);
    vi.mocked(taskApi.deleteTask).mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    render(<TaskList />);

    expect(await screen.findByText('Write tests')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => expect(taskApi.deleteTask).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Write tests')).toBeInTheDocument();
  });
});
