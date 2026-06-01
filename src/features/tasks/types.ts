// Mirrors the Task model on the backend. `description` is `string | null`
// because the column is nullable in Postgres and the API returns explicit nulls.
export interface Task {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
}
