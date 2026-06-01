import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { taskApi } from '../api';
import { TaskForm } from './TaskForm';

vi.mock('../api', () => ({
  taskApi: {
    createTask: vi.fn(),
  },
}));

function submitTaskForm() {
  const form = screen.getByRole('button', { name: /add task/i }).closest('form');
  if (!form) throw new Error('Task form not found');
  fireEvent.submit(form);
}

describe('TaskForm', () => {
  beforeEach(() => {
    vi.mocked(taskApi.createTask).mockReset();
  });

  it('validates that title is required', async () => {
    const onCreated = vi.fn();
    render(<TaskForm onCreated={onCreated} />);

    submitTaskForm();

    expect(await screen.findByText('Title is required.')).toBeInTheDocument();
    expect(taskApi.createTask).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('creates tasks with trimmed input and notifies the parent', async () => {
    vi.mocked(taskApi.createTask).mockResolvedValue({
      id: 1,
      title: 'Write tests',
      description: 'Use RTL',
      completed: false,
    });
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(<TaskForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText(/title/i), '  Write tests  ');
    await user.type(screen.getByLabelText(/description/i), '  Use RTL  ');
    submitTaskForm();

    await vi.waitFor(() => {
      expect(taskApi.createTask).toHaveBeenCalledWith('Write tests', 'Use RTL');
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('does not notify the parent when creation fails', async () => {
    vi.mocked(taskApi.createTask).mockRejectedValue(new Error('network'));
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(<TaskForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText(/title/i), 'Write tests');
    submitTaskForm();

    await vi.waitFor(() => expect(taskApi.createTask).toHaveBeenCalledTimes(1));
    expect(onCreated).not.toHaveBeenCalled();
  });
});
