import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const prospect = z.object({
  id: z.string(),
  name: z.string(),
  company: z.string(),
  email: z.string(),
  phone: z.string(),
  stageId: z.string(),
  categoryId: z.string().nullable(),
  value: z.number(),
  ownerId: z.string().nullable(),
  nextFollowUpAt: z.string().nullable(),
  version: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
const stage = z.object({ id: z.string(), name: z.string(), type: z.enum(['open', 'won', 'lost']) });
const page = z.object({ prospects: z.array(prospect), total: z.number(), page: z.number(), limit: z.number() });

const fieldValue = z.union([z.string(), z.number()]).nullable();
const activity = z.object({
  id: z.string(),
  action: z.string(),
  actorName: z.string(),
  createdAt: z.string(),
  changes: z.array(z.object({ field: z.string(), before: fieldValue, after: fieldValue })),
});

export type Prospect = z.infer<typeof prospect>;
export type Stage = z.infer<typeof stage>;

export interface ProspectInput {
  name: string;
  company: string;
  email: string;
  phone: string;
  stageId: string;
  categoryId?: string;
  value: number;
  ownerId: string | null;
  nextFollowUpAt: string | null;
}

export interface ProspectFilters {
  q: string;
  stageId: string;
  categoryId: string;
  ownerId: string;
  sort: string;
  page: number;
}

const base = (workspaceId: string) => `/workspaces/${workspaceId}`;

export const stagesQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ['workspaces', workspaceId, 'stages'],
    queryFn: async ({ signal }) =>
      (await api.request(`${base(workspaceId)}/stages`, { signal, schema: z.object({ stages: z.array(stage) }) })).stages,
  });

export const prospectsKey = (workspaceId: string) => ['workspaces', workspaceId, 'prospects'] as const;

export const prospectsQuery = (
  workspaceId: string,
  { q, stageId, categoryId, ownerId, sort, page: current }: ProspectFilters,
) => {
  const params = new URLSearchParams({ page: String(current), sort });
  if (ownerId) params.set('ownerId', ownerId);
  if (q) params.set('q', q);
  if (stageId) params.set('stageId', stageId);
  if (categoryId) params.set('categoryId', categoryId);

  return queryOptions({
    queryKey: [...prospectsKey(workspaceId), params.toString()],
    queryFn: ({ signal }) => api.request(`${base(workspaceId)}/prospects?${params}`, { signal, schema: page }),
    placeholderData: keepPreviousData,
  });
};

const activityPage = z.object({
  activities: z.array(activity),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

// Key di bawah prospectsKey, sehingga ikut diperbarui setelah prospek berubah.
export const prospectQuery = (workspaceId: string, prospectId: string) =>
  queryOptions({
    queryKey: [...prospectsKey(workspaceId), prospectId, 'detail'],
    queryFn: async ({ signal }) =>
      (await api.request(`${base(workspaceId)}/prospects/${encodeURIComponent(prospectId)}`, {
        signal,
        schema: z.object({ prospect }),
      })).prospect,
  });

export const activitiesQuery = (workspaceId: string, prospectId: string) =>
  infiniteQueryOptions({
    queryKey: [...prospectsKey(workspaceId), prospectId, 'activities'],
    queryFn: ({ pageParam, signal }) =>
      api.request(`${base(workspaceId)}/prospects/${encodeURIComponent(prospectId)}/activities?page=${pageParam}`, {
        signal,
        schema: activityPage,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
  });

export const stageApi = {
  create: (workspaceId: string, body: { name: string; type: Stage['type'] }) =>
    api.request(`${base(workspaceId)}/stages`, { method: 'POST', body }),
  rename: (workspaceId: string, id: string, name: string) =>
    api.request(`${base(workspaceId)}/stages/${id}`, { method: 'PATCH', body: { name } }),
  reorder: (workspaceId: string, stageIds: string[]) =>
    api.request(`${base(workspaceId)}/stages/order`, { method: 'PUT', body: { stageIds } }),
  remove: (workspaceId: string, id: string, moveTo: string) =>
    api.request(`${base(workspaceId)}/stages/${id}${moveTo ? `?moveTo=${moveTo}` : ''}`, { method: 'DELETE' }),
};

export const prospectApi = {
  create: (workspaceId: string, body: ProspectInput) =>
    api.request(`${base(workspaceId)}/prospects`, { method: 'POST', body }),
  update: (workspaceId: string, id: string, body: ProspectInput & { version: number }) =>
    api.request(`${base(workspaceId)}/prospects/${id}`, { method: 'PATCH', body }),
  remove: (workspaceId: string, id: string) =>
    api.request(`${base(workspaceId)}/prospects/${id}`, { method: 'DELETE' }),
};
