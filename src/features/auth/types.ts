// User and auth response shapes returned by the backend. Intentionally do NOT
// include passwordHash or refresh-session details; those are server-only.
export interface User {
  id: number;
  email: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface AuthEnvelope {
  data: AuthResponse;
}

export interface CurrentUserEnvelope {
  data: { user: User };
}
