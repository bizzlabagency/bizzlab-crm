import { z } from 'zod';

import { INTERACTION_TYPES } from '../models/interaction.js';

export const createInteractionBody = z.strictObject({
  type: z.enum(INTERACTION_TYPES).default('note'),
  content: z.string().trim().min(1).max(2000),
  occurredAt: z.iso
    .datetime({ offset: true })
    .transform((v) => new Date(v))
    .optional(),
});
export type CreateInteractionBody = z.infer<typeof createInteractionBody>;

export const listInteractionsQuery = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListInteractionsQuery = z.infer<typeof listInteractionsQuery>;