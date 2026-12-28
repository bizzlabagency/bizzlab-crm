import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const notificationItem = z.object({
  id: z.string(),
  type: z.enum(['prospect.assigned', 'project.assigned', 'payment.recorded']),
  title: z.string(),
  body: z.string(),
  targetPath: z.string(),
  actorName: z.string(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});

const notificationsResponse = z.object({
  notifications: z.array(notificationItem),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  unreadCount: z.number(),
  dueFollowUpCount: z.number(),
});

const followUpItem = z.object({
  prospectId: z.string(),
  name: z.string(),
  company: z.string(),
  stageName: z.string(),
  ownerId: z.string().nullable(),
  ownerName: z.string().nullable(),
  value: z.number(),
  nextFollowUpAt: z.string(),
  version: z.number(),
  status: z.enum(['overdue', 'today', 'upcoming']),
});

const followUpsResponse = z.object({
  overdue: z.array(followUpItem),
  today: z.array(followUpItem),
  upcoming: z.array(followUpItem),
  counts: z.object({
    overdue: z.number(),
    today: z.number(),
    upcoming: z.number(),
  }),
});

export type NotificationItem = z.infer<typeof notificationItem>;
export type FollowUpItem = z.infer<typeof followUpItem>;
export type FollowUpScope = 'mine' | 'all';

const base = (workspaceId: string) => `/workspaces/${workspaceId}/notifications`;

export const notificationsKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'notifications'] as const;

export const notificationsQuery = (
  workspaceId: string,
  { unreadOnly, page }: { unreadOnly: boolean; page: number },
) => {
  const params = new URLSearchParams({
    page: String(page),
    unreadOnly: String(unreadOnly),
  });
  return queryOptions({
    queryKey: [...notificationsKey(workspaceId), 'list', params.toString()],
    queryFn: ({ signal }) =>
      api.request(`${base(workspaceId)}?${params}`, {
        signal,
        schema: notificationsResponse,
      }),
    placeholderData: keepPreviousData,
  });
};

// Query ringan untuk badge di sidebar/header.
export const notificationBadgeQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: [...notificationsKey(workspaceId), 'badge'],
    queryFn: async ({ signal }) => {
      const data = await api.request(`${base(workspaceId)}?limit=1`, {
        signal,
        schema: notificationsResponse,
      });
      return {
        unreadCount: data.unreadCount,
        dueFollowUpCount: data.dueFollowUpCount,
        totalBadge: data.unreadCount + data.dueFollowUpCount,
      };
    },
  });

export const followUpsQuery = (workspaceId: string, scope: FollowUpScope) =>
  queryOptions({
    queryKey: [...notificationsKey(workspaceId), 'follow-ups', scope],
    queryFn: ({ signal }) =>
      api.request(`${base(workspaceId)}/follow-ups?scope=${scope}`, {
        signal,
        schema: followUpsResponse,
      }),
    placeholderData: keepPreviousData,
  });

export const notificationApi = {
  markRead: (workspaceId: string, notificationId: string) =>
    api.request(`${base(workspaceId)}/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH',
    }),
  markAllRead: (workspaceId: string) =>
    api.request(`${base(workspaceId)}/read-all`, { method: 'POST' }),
  completeFollowUp: (workspaceId: string, prospectId: string, version: number) =>
    api.request(`/workspaces/${workspaceId}/prospects/${encodeURIComponent(prospectId)}`, {
      method: 'PATCH',
      body: { version, nextFollowUpAt: null },
    }),
};