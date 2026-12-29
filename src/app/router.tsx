import { createBrowserRouter } from 'react-router';

import { NotFoundPage, RouteErrorPage } from '@/app/pages/ErrorPages';
import { RootEntry } from '@/app/RootEntry';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { WorkspaceGate } from '@/features/workspace/WorkspaceGate';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';

export const router = createBrowserRouter([
  {
    ErrorBoundary: RouteErrorPage,
    children: [
      {
        path: '/',
        Component: RootEntry,
        children: [
          {
            Component: WorkspaceGate,
            children: [
              {
                Component: AppLayout,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/app/pages/HomePage')).HomePage,
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: '/landing',
        lazy: async () => ({
          Component: (await import('@/features/landing/pages/LandingPage'))
            .LandingPage,
        }),
      },
      {
        Component: RequireAuth,
        children: [
          {
            Component: WorkspaceGate,
            children: [
              {
                Component: AppLayout,
                children: [
                  {
                    path: '/members',
                    lazy: async () => ({
                      Component: (await import('@/features/workspace/pages/MembersPage'))
                        .MembersPage,
                    }),
                  },
                  {
                    path: '/settings',
                    lazy: async () => ({
                      Component: (await import('@/features/workspace/pages/SettingsPage'))
                        .SettingsPage,
                    }),
                  },
                  {
                    path: '/account',
                    lazy: async () => ({
                      Component: (await import('@/features/auth/pages/AccountPage'))
                        .AccountPage,
                    }),
                  },
                  {
                    path: '/billing',
                    lazy: async () => ({
                      Component: (await import('@/features/billing/pages/BillingPage'))
                        .BillingPage,
                    }),
                  },
                  {
                    path: '/prospects',
                    lazy: async () => ({
                      Component: (await import('@/features/prospects/pages/ProspectsPage'))
                        .ProspectsPage,
                    }),
                  },
                  {
                    path: '/prospects/:prospectId',
                    lazy: async () => ({
                      Component: (
                        await import('@/features/prospects/pages/ProspectDetailPage')
                      ).ProspectDetailPage,
                    }),
                  },
                  {
                    path: '/pipeline',
                    lazy: async () => ({
                      Component: (await import('@/features/prospects/pages/PipelinePage'))
                        .PipelinePage,
                    }),
                  },
                  {
                    path: '/categories',
                    lazy: async () => ({
                      Component: (await import('@/features/categories/pages/CategoriesPage'))
                        .CategoriesPage,
                    }),
                  },
                  {
                    path: '/projects',
                    lazy: async () => ({
                      Component: (await import('@/features/projects/pages/ProjectsPage'))
                        .ProjectsPage,
                    }),
                  },
                  {
                    path: '/projects/:projectId',
                    lazy: async () => ({
                      Component: (await import('@/features/projects/pages/ProjectDetailPage'))
                        .ProjectDetailPage,
                    }),
                  },
                  {
                    path: '/projects/:projectId/billing',
                    lazy: async () => ({
                      Component: (
                        await import('@/features/payments/pages/ProjectBillingPrintPage')
                      ).ProjectBillingPrintPage,
                    }),
                  },
                  {
                    path: '/projects/:projectId/payments/:paymentId/receipt',
                    lazy: async () => ({
                      Component: (
                        await import('@/features/payments/pages/PaymentReceiptPrintPage')
                      ).PaymentReceiptPrintPage,
                    }),
                  },
                  {
                    path: '/project-statuses',
                    lazy: async () => ({
                      Component: (
                        await import('@/features/projects/pages/ProjectStatusesPage')
                      ).ProjectStatusesPage,
                    }),
                  },
                  {
                    path: '/payments',
                    lazy: async () => ({
                      Component: (await import('@/features/payments/pages/PaymentsPage'))
                        .PaymentsPage,
                    }),
                  },
                  {
                    path: '/notifications',
                    lazy: async () => ({
                      Component: (
                        await import('@/features/notifications/pages/NotificationsPage')
                      ).NotificationsPage,
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: '/invite',
        lazy: async () => ({
          Component: (await import('@/features/workspace/pages/AcceptInvitePage'))
            .AcceptInvitePage,
        }),
      },
      {
        Component: AuthLayout,
        children: [
          {
            path: '/verify-email',
            lazy: async () => ({
              Component: (await import('@/features/auth/pages/VerifyEmailPage'))
                .VerifyEmailPage,
            }),
          },
          {
            path: '/reset-password',
            lazy: async () => ({
              Component: (await import('@/features/auth/pages/ResetPasswordPage'))
                .ResetPasswordPage,
            }),
          },
        ],
      },
      {
        Component: GuestOnly,
        children: [
          {
            Component: AuthLayout,
            children: [
              {
                path: '/login',
                lazy: async () => ({
                  Component: (await import('@/features/auth/pages/LoginPage')).LoginPage,
                }),
              },
              {
                path: '/register',
                lazy: async () => ({
                  Component: (await import('@/features/auth/pages/RegisterPage'))
                    .RegisterPage,
                }),
              },
              {
                path: '/forgot-password',
                lazy: async () => ({
                  Component: (await import('@/features/auth/pages/ForgotPasswordPage'))
                    .ForgotPasswordPage,
                }),
              },
            ],
          },
        ],
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);
