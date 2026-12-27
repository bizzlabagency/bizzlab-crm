import { createBrowserRouter } from 'react-router';

import { NotFoundPage, RouteErrorPage } from '@/app/pages/ErrorPages';
import { HomePage } from '@/app/pages/HomePage';
import { ModulePage } from '@/app/pages/ModulePage';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { AcceptInvitePage } from '@/features/workspace/pages/AcceptInvitePage';
import { MembersPage } from '@/features/workspace/pages/MembersPage';
import { WorkspaceGate } from '@/features/workspace/WorkspaceGate';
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
            Component: WorkspaceGate,
            children: [
          {
            Component: AppLayout,
            children: [
              { path: '/', Component: HomePage },
              { path: '/members', Component: MembersPage },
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
        ],
      },
      { path: '/invite', Component: AcceptInvitePage },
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