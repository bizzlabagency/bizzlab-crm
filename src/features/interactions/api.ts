import { infiniteQueryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const interactionType = z.enum(['note', 'call', 'meeting', 'email']);
const entityTypeSchema = z.enum(['prospect', 'project']);

const interaction = z.object({
  id: z.string(),
  entityType: entityTypeSchema,
  entityId: z.string(),
  type: interactionType,
  content: z.string(),
  occurredAt: z.string(),
  createdById: z.string(),
  createdByName: z.string(),
  createdAt: z.string(),
});

const interactionPage = z.object({
  interactions: z.array(interaction),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type InteractionType = z.infer<typeof interactionType>;
export type InteractionEntityType = z.infer<typeof entityTypeSchema>;
export type Interaction = z.infer<typeof interaction>;

export const INTERACTION_TYPE_LABEL: Record<InteractionType, string> = {
  note: 'Catatan',
  call: 'Telepon',
  meeting: 'Meeting',
  email: 'Email',
};

export interface InteractionInput {
  type: InteractionType;
  content: string;
  occurredAt?: string;
}

const segment = (entityType: InteractionEntityType) =>
  entityType === 'prospect' ? 'prospects' : 'projects';

const basePath = (
  workspaceId: string,
  entityType: InteractionEntityType,
  entityId: string,
) =>
  `/workspaces/${workspaceId}/${segment(entityType)}/${encodeURIComponent(entityId)}/interactions`;

export const interactionsKey = (
  workspaceId: string,
  entityType: InteractionEntityType,
  entityId: string,
) => ['workspaces', workspaceId, 'interactions', entityType, entityId] as const;

export const interactionsQuery = (
  workspaceId: string,
  entityType: InteractionEntityType,
  entityId: string,
) =>
  infiniteQueryOptions({
    queryKey: interactionsKey(workspaceId, entityType, entityId),
    queryFn: ({ pageParam, signal }) =>
      api.request(`${basePath(workspaceId, entityType, entityId)}?page=${pageParam}`, {
        signal,
        schema: interactionPage,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
  });

export const interactionApi = {
  create: async (
    workspaceId: string,
    entityType: InteractionEntityType,
    entityId: string,
    body: InteractionInput,
  ) =>
    (
      await api.request(basePath(workspaceId, entityType, entityId), {
        method: 'POST',
        body,
        schema: z.object({ interaction }),
      })
    ).interaction,
  remove: (
    workspaceId: string,
    entityType: InteractionEntityType,
    entityId: string,
    interactionId: string,
  ) =>
    api.request(
      `${basePath(workspaceId, entityType, entityId)}/${encodeURIComponent(interactionId)}`,
      { method: 'DELETE' },
    ),
};