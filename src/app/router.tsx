import { createBrowserRouter } from 'react-router';

import { NotFoundPage, RouteErrorPage } from '@/app/pages/ErrorPages';
import { HomePage } from '@/app/pages/HomePage';
import { ModulePage } from '@/app/pages/ModulePage';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';

export const router = createBrowserRouter([
  {
    ErrorBoundary: RouteErrorPage,
    children: [
      {
        Component: RequireAuth,
        children: [
          {
            Component: AppLayout,
            children: [
              { path: '/', Component: HomePage },
              {
                path: '/prospects',
                element: (
                  <ModulePage
                    key="prospects"
                    title="Prospek"
                    headers={['Nama', 'Tahap', 'Nilai', 'Follow-up']}
                  />
                ),
              },
              {
                path: '/projects',
                element: (
                  <ModulePage
                    key="projects"
                    title="Proyek"
                    headers={['Proyek', 'Status', 'Kategori', 'Nilai']}
                  />
                ),
              },
              {
                path: '/payments',
                element: (
                  <ModulePage
                    key="payments"
                    title="Pembayaran"
                    headers={['Proyek', 'Status', 'Dibayar', 'Sisa']}
                  />
                ),
              },
            ],
          },
        ],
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