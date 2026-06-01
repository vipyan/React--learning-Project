import { useCallback, useEffect, useState } from 'react';
import { TaskForm } from './TaskForm';
import { taskApi } from '../api';
import type { Task } from '../types';

// Server-confirmed updates (no optimism) so a failed delete leaves the row in place.
export function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await taskApi.getTasks();
      setTasks(list);
    } catch {
      // Toast surfaced by the http client.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function toggleTask(task: Task) {
    try {
      const updated = await taskApi.toggleTask(task.id);
      setTasks((list) =>
        list.map((t) => (t.id === task.id ? { ...t, completed: updated.completed } : t)),
      );
    } catch { /* toast in http */ }
  }

  async function deleteTask(id: number) {
    try {
      await taskApi.deleteTask(id);
      setTasks((list) => list.filter((t) => t.id !== id));
    } catch { /* toast in http */ }
  }

  return (
    <div className="mx-auto mt-6 max-w-2xl px-4">
      <h2 className="mb-4 text-2xl font-bold">Tasks</h2>

      <TaskForm onCreated={loadTasks} />

      {isLoading && (
        <div className="flex justify-center py-6">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}

      {!isLoading && tasks.length === 0 && (
        <div className="py-6 text-center text-slate-500">No tasks yet. Add one above!</div>
      )}

      {!isLoading && tasks.length > 0 && (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          {tasks.map((task) => (
            <li
              key={task.id}
              className={`flex items-start gap-3 px-4 py-3 ${task.completed ? 'bg-slate-50' : ''}`}
            >
              <input
                type="checkbox"
                checked={task.completed}
                onChange={() => toggleTask(task)}
                className="mt-1 h-4 w-4 flex-shrink-0 cursor-pointer accent-primary"
              />
              <div className="flex-1">
                <div className={`font-semibold ${task.completed ? 'text-slate-500 line-through' : ''}`}>
                  {task.title}
                </div>
                {task.description && (
                  <div className="text-sm text-slate-500">{task.description}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => deleteTask(task.id)}
                className="flex-shrink-0 rounded-md border border-red-500 px-3 py-1 text-sm text-red-600 hover:bg-red-500 hover:text-white"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
