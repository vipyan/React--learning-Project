import { http } from '@/lib/http';
import type { Task } from './types';

// Tasks API. The backend wraps payloads in { data: ... } — we unwrap once here
// so callers see plain Task objects.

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
    // Empty body — the server toggles the flag based on current DB state.
    const res = await http.patch<{ data: Task }>(`${baseUrl}/${id}`, {});
    return res.data;
  },
  deleteTask(id: number): Promise<void> {
    return http.delete<void>(`${baseUrl}/${id}`);
  },
};
