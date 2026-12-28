import { z } from 'zod';

export const listNotificationsQuery = z.strictObject({
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .default(false),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;

export const listFollowUpsQuery = z.strictObject({
  scope: z.enum(['mine', 'all']).default('mine'),
});
export type ListFollowUpsQuery = z.infer<typeof listFollowUpsQuery>;