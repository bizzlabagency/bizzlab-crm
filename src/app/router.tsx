import { createBrowserRouter } from 'react-router';

import { NotFoundPage, RouteErrorPage } from '@/app/pages/ErrorPages';
import { HomePage } from '@/app/pages/HomePage';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { AuthLayout } from '@/layouts/AuthLayout';

export const router = createBrowserRouter([
  {
    ErrorBoundary: RouteErrorPage,
    children: [
      {
        Component: RequireAuth,
        children: [{ path: '/', Component: HomePage }],
      },
      {
        Component: GuestOnly,
        children: [
          {
            Component: AuthLayout,
            children: [
              { path: '/login', Component: LoginPage },
              { path: '/register', Component: RegisterPage },
            ],
          },
        ],
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);