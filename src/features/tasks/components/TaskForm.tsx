import { useActionState } from 'react';
import { taskApi } from '../api';

interface TaskFormState {
  error: string;
}

const initialState: TaskFormState = { error: '' };

// Inline form for creating a task. Emits onCreated() so the parent can refetch
// and stay authoritative on server ordering.
export function TaskForm({ onCreated }: { onCreated: () => void }) {
  async function createTaskAction(
    _previousState: TaskFormState,
    formData: FormData,
  ): Promise<TaskFormState> {
    const title = String(formData.get('title') ?? '').trim();
    const description = String(formData.get('description') ?? '').trim();

    if (!title) return { error: 'Title is required.' };

    try {
      await taskApi.createTask(title, description);
      onCreated();
      return initialState;
    } catch {
      // Toast surfaced by the http client.
      return { error: '' };
    }
  }

  const [state, formAction, isPending] = useActionState(createTaskAction, initialState);

  return (
    <div className="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-3">
        <h5 className="font-semibold">Add New Task</h5>
      </div>
      <form action={formAction} className="space-y-4 p-4">
        <div>
          <label htmlFor="taskTitle" className="mb-1 block text-sm font-medium">
            Title <span className="text-red-600">*</span>
          </label>
          <input
            id="taskTitle"
            name="title"
            type="text"
            required
            placeholder="Enter task title"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div>
          <label htmlFor="taskDescription" className="mb-1 block text-sm font-medium">Description</label>
          <textarea
            id="taskDescription"
            name="description"
            rows={3}
            placeholder="Enter task description (optional)"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {state.error && (
          <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? 'Adding...' : 'Add Task'}
        </button>
      </form>
    </div>
  );
}
