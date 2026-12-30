import { z } from 'zod';

import { PROJECT_CATEGORIES, type ProjectCategory } from '../models/project.js';

const id = z.string().regex(/^[a-f0-9]{24}$/, 'ID tidak valid');

const MAX_MONETARY_VALUE = 1_000_000_000_000_000;

const fields = {
  name: z.string().trim().min(1).max(150),
  company: z.string().trim().max(150),
  description: z.string().trim().max(2000),
  statusId: id,
  categoryId: id,
  category: z.enum(PROJECT_CATEGORIES),
  value: z.number().int().min(0).max(MAX_MONETARY_VALUE),
  ownerId: id.nullable(),
};

const optional = z.strictObject(fields).partial();

const validateProBonoValue = (
  body: { category?: ProjectCategory | undefined; value?: number | undefined },
  ctx: z.RefinementCtx,
) => {
  if (body.category === 'pro_bono' && body.value !== undefined && body.value !== 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['value'],
      message: 'Proyek Pro Bono harus memiliki nilai Rp0',
    });
  }
};

export const createProjectBody = optional
  .extend({ name: fields.name })
  .superRefine(validateProBonoValue);
export type CreateProjectBody = z.infer<typeof createProjectBody>;

export const updateProjectBody = optional
  .extend({ version: z.number().int().min(0) })
  .refine((body) => Object.keys(body).length > 1, 'Tidak ada field yang diubah')
  .superRefine(validateProBonoValue);
export type UpdateProjectBody = z.infer<typeof updateProjectBody>;

export const convertProspectBody = optional.superRefine(validateProBonoValue);
export type ConvertProspectBody = z.infer<typeof convertProspectBody>;

export const listProjectsQuery = z.strictObject({
  q: z.string().trim().max(100).optional(),
  statusId: id.optional(),
  categoryId: id.optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  ownerId: id.optional(),
  prospectId: id.optional(),
  sort: z.enum(['updated', 'name', 'value']).default('updated'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuery>;
export const listProjectActivitiesQuery = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListProjectActivitiesQuery = z.infer<typeof listProjectActivitiesQuery>;