import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { Shell } from '@/components/layout/Shell';
import { Login } from '@/features/auth/components/Login';
import { Register } from '@/features/auth/components/Register';
import { Home } from '@/features/home/Home';
import { TaskList } from '@/features/tasks/components/TaskList';
import { ProtectedRoute } from './ProtectedRoute';

// All route declarations live here. Every page nests under <Shell> so the
// header + toast container render on every route.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      { path: 'home', element: <Home /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      {
        path: 'tasks',
        element: (
          <ProtectedRoute>
            <TaskList />
          </ProtectedRoute>
        ),
      },
      { path: '*', element: <Navigate to="/home" replace /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
