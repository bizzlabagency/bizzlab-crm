import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const categoryScope = z.enum(['prospect', 'project']);

const category = z.object({
  id: z.string(),
  scope: categoryScope,
  name: z.string(),
  position: z.number(),
});

export type CategoryScope = z.infer<typeof categoryScope>;
export type Category = z.infer<typeof category>;

export const CATEGORY_SCOPE_LABEL: Record<CategoryScope, string> = {
  prospect: 'Kategori Prospek',
  project: 'Kategori Proyek',
};

const base = (workspaceId: string) => `/workspaces/${workspaceId}/categories`;

export const categoriesKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'categories'] as const;

export const categoriesQuery = (workspaceId: string, scope: CategoryScope) =>
  queryOptions({
    queryKey: [...categoriesKey(workspaceId), scope],
    queryFn: async ({ signal }) =>
      (
        await api.request(`${base(workspaceId)}?scope=${scope}`, {
          signal,
          schema: z.object({ categories: z.array(category) }),
        })
      ).categories,
  });

export function defaultCategoryId(categories: readonly Category[]): string {
  return (
    categories.find((c) => c.name.toLowerCase() === 'general')?.id ??
    categories[0]?.id ??
    ''
  );
}

export const categoryApi = {
  create: (workspaceId: string, body: { scope: CategoryScope; name: string }) =>
    api.request(base(workspaceId), { method: 'POST', body }),
  rename: (workspaceId: string, id: string, name: string) =>
    api.request(`${base(workspaceId)}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { name },
    }),
  reorder: (workspaceId: string, scope: CategoryScope, categoryIds: string[]) =>
    api.request(`${base(workspaceId)}/order`, {
      method: 'PUT',
      body: { scope, categoryIds },
    }),
  remove: (workspaceId: string, id: string, moveTo: string) =>
    api.request(
      `${base(workspaceId)}/${encodeURIComponent(id)}${moveTo ? `?moveTo=${encodeURIComponent(moveTo)}` : ''}`,
      { method: 'DELETE' },
    ),
};
