import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const projectCategory = z.enum(['regular', 'pro_bono']);
const projectStatusType = z.enum(['active', 'completed', 'cancelled']);

const project = z.object({
  id: z.string(),
  name: z.string(),
  company: z.string(),
  description: z.string(),
  statusId: z.string(),
  categoryId: z.string().nullable(),
  category: projectCategory,
  value: z.number(),
  currency: z.literal('IDR'),
  ownerId: z.string().nullable(),
  prospectId: z.string().nullable(),
  version: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const projectStatus = z.object({
  id: z.string(),
  name: z.string(),
  type: projectStatusType,
  position: z.number(),
});

const page = z.object({
  projects: z.array(project),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const fieldValue = z.union([z.string(), z.number()]).nullable();
const activity = z.object({
  id: z.string(),
  action: z.string(),
  actorName: z.string(),
  createdAt: z.string(),
  changes: z.array(z.object({ field: z.string(), before: fieldValue, after: fieldValue })),
});

const activityPage = z.object({
  activities: z.array(activity),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type ProjectCategory = z.infer<typeof projectCategory>;
export type ProjectStatusType = z.infer<typeof projectStatusType>;
export type Project = z.infer<typeof project>;
export type ProjectStatus = z.infer<typeof projectStatus>;

export const PROJECT_CATEGORY_LABEL: Record<ProjectCategory, string> = {
  regular: 'Reguler',
  pro_bono: 'Pro Bono',
};

export const PROJECT_STATUS_TYPE_LABEL: Record<ProjectStatusType, string> = {
  active: 'Berjalan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export interface ProjectInput {
  name: string;
  company: string;
  description: string;
  statusId: string;
  categoryId?: string;
  category: ProjectCategory;
  value: number;
  ownerId: string | null;
}

export interface ProjectFilters {
  q: string;
  statusId: string;
  categoryId: string;
  category: string;
  ownerId: string;
  sort: string;
  page: number;
}

const base = (workspaceId: string) => `/workspaces/${workspaceId}`;

export const projectStatusesQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ['workspaces', workspaceId, 'project-statuses'],
    queryFn: async ({ signal }) =>
      (
        await api.request(`${base(workspaceId)}/project-statuses`, {
          signal,
          schema: z.object({ statuses: z.array(projectStatus) }),
        })
      ).statuses,
  });

export const projectsKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'projects'] as const;

export const projectsQuery = (
  workspaceId: string,
  { q, statusId, categoryId, category, ownerId, sort, page: current }: ProjectFilters,
) => {
  const params = new URLSearchParams({ page: String(current), sort });
  if (ownerId) params.set('ownerId', ownerId);
  if (q) params.set('q', q);
  if (statusId) params.set('statusId', statusId);
  if (categoryId) params.set('categoryId', categoryId);
  if (category) params.set('category', category);

  return queryOptions({
    queryKey: [...projectsKey(workspaceId), params.toString()],
    queryFn: ({ signal }) =>
      api.request(`${base(workspaceId)}/projects?${params}`, { signal, schema: page }),
    placeholderData: keepPreviousData,
  });
};

// Key di bawah projectsKey, sehingga ikut diperbarui setelah proyek berubah.
export const projectQuery = (workspaceId: string, projectId: string) =>
  queryOptions({
    queryKey: [...projectsKey(workspaceId), projectId, 'detail'],
    queryFn: async ({ signal }) =>
      (
        await api.request(
          `${base(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
          {
            signal,
            schema: z.object({ project }),
          },
        )
      ).project,
  });

export const projectByProspectQuery = (workspaceId: string, prospectId: string) =>
  queryOptions({
    queryKey: [...projectsKey(workspaceId), 'by-prospect', prospectId],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ prospectId, limit: '1' });
      const data = await api.request(`${base(workspaceId)}/projects?${params}`, {
        signal,
        schema: page,
      });
      return data.projects[0] ?? null;
    },
  });

export const projectActivitiesQuery = (workspaceId: string, projectId: string) =>
  infiniteQueryOptions({
    queryKey: [...projectsKey(workspaceId), projectId, 'activities'],
    queryFn: ({ pageParam, signal }) =>
      api.request(
        `${base(workspaceId)}/projects/${encodeURIComponent(projectId)}/activities?page=${pageParam}`,
        {
          signal,
          schema: activityPage,
        },
      ),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
  });

export const projectStatusApi = {
  create: (workspaceId: string, body: { name: string; type: ProjectStatusType }) =>
    api.request(`${base(workspaceId)}/project-statuses`, { method: 'POST', body }),
  rename: (workspaceId: string, id: string, name: string) =>
    api.request(`${base(workspaceId)}/project-statuses/${id}`, {
      method: 'PATCH',
      body: { name },
    }),
  reorder: (workspaceId: string, statusIds: string[]) =>
    api.request(`${base(workspaceId)}/project-statuses/order`, {
      method: 'PUT',
      body: { statusIds },
    }),
  remove: (workspaceId: string, id: string, moveTo: string) =>
    api.request(
      `${base(workspaceId)}/project-statuses/${id}${moveTo ? `?moveTo=${moveTo}` : ''}`,
      { method: 'DELETE' },
    ),
};

export const projectApi = {
  create: async (workspaceId: string, body: ProjectInput) =>
    (
      await api.request(`${base(workspaceId)}/projects`, {
        method: 'POST',
        body,
        schema: z.object({ project }),
      })
    ).project,
  convertFromProspect: async (
    workspaceId: string,
    prospectId: string,
    body: Partial<ProjectInput>,
  ) =>
    (
      await api.request(
        `${base(workspaceId)}/prospects/${encodeURIComponent(prospectId)}/convert`,
        {
          method: 'POST',
          body,
          schema: z.object({ project }),
        },
      )
    ).project,
  update: async (
    workspaceId: string,
    id: string,
    body: ProjectInput & { version: number },
  ) =>
    (
      await api.request(`${base(workspaceId)}/projects/${id}`, {
        method: 'PATCH',
        body,
        schema: z.object({ project }),
      })
    ).project,
  remove: (workspaceId: string, id: string) =>
    api.request(`${base(workspaceId)}/projects/${id}`, { method: 'DELETE' }),
};