import { z } from 'zod';

const id = z.string().regex(/^[a-f0-9]{24}$/, 'ID tidak valid');

const MAX_MONETARY_VALUE = 1_000_000_000_000_000;

const fields = {
  name: z.string().trim().min(1).max(150),
  company: z.string().trim().max(150),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().max(254).pipe(z.email())]),
  phone: z.string().trim().max(30).regex(/^[0-9+()\-. ]*$/, 'Nomor telepon tidak valid'),
  stageId: id,
  categoryId: id,
  value: z.number().int().min(0).max(MAX_MONETARY_VALUE),
  ownerId: id.nullable(),
  nextFollowUpAt: z.iso
    .datetime({ offset: true })
    .transform((v) => new Date(v))
    .nullable(),
};

const optional = z.strictObject(fields).partial();

export const createProspectBody = optional.extend({ name: fields.name });
export type CreateProspectBody = z.infer<typeof createProspectBody>;

export const updateProspectBody = optional
  .extend({ version: z.number().int().min(0) })
  .refine((body) => Object.keys(body).length > 1, 'Tidak ada field yang diubah');
export type UpdateProspectBody = z.infer<typeof updateProspectBody>;

export const listProspectsQuery = z.strictObject({
  q: z.string().trim().max(100).optional(),
  stageId: id.optional(),
  categoryId: id.optional(),
  ownerId: id.optional(),
  sort: z.enum(['updated', 'name', 'value', 'followup']).default('updated'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListProspectsQuery = z.infer<typeof listProspectsQuery>;

export const listActivitiesQuery = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListActivitiesQuery = z.infer<typeof listActivitiesQuery>;
