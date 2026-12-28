import { createBrowserRouter } from 'react-router';

import { NotFoundPage, RouteErrorPage } from '@/app/pages/ErrorPages';
import { HomePage } from '@/app/pages/HomePage';
import { ModulePage } from '@/app/pages/ModulePage';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ProjectDetailPage } from '@/features/projects/pages/ProjectDetailPage';
import { ProjectsPage } from '@/features/projects/pages/ProjectsPage';
import { ProjectStatusesPage } from '@/features/projects/pages/ProjectStatusesPage';
import { PipelinePage } from '@/features/prospects/pages/PipelinePage';
import { ProspectDetailPage } from '@/features/prospects/pages/ProspectDetailPage';
import { ProspectsPage } from '@/features/prospects/pages/ProspectsPage';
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
                  { path: '/prospects', Component: ProspectsPage },
                  { path: '/prospects/:prospectId', Component: ProspectDetailPage },
                  { path: '/pipeline', Component: PipelinePage },
                  { path: '/projects', Component: ProjectsPage },
                  { path: '/projects/:projectId', Component: ProjectDetailPage },
                  { path: '/project-statuses', Component: ProjectStatusesPage },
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