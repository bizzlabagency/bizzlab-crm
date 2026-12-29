import { z } from 'zod';

import { CATEGORY_SCOPES } from '../models/category.js';
import { MAX_CATEGORIES_PER_SCOPE } from '../services/categories.js';

const id = z.string().regex(/^[a-f0-9]{24}$/, 'ID tidak valid');
const name = z.string().trim().min(1).max(80);

export const listCategoriesQuery = z.strictObject({
  scope: z.enum(CATEGORY_SCOPES).optional(),
});
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuery>;

export const createCategoryBody = z.strictObject({
  scope: z.enum(CATEGORY_SCOPES),
  name,
});
export type CreateCategoryBody = z.infer<typeof createCategoryBody>;

export const updateCategoryBody = z.strictObject({ name });
export type UpdateCategoryBody = z.infer<typeof updateCategoryBody>;

export const reorderCategoriesBody = z.strictObject({
  scope: z.enum(CATEGORY_SCOPES),
  categoryIds: z.array(id).min(1).max(MAX_CATEGORIES_PER_SCOPE),
});
export type ReorderCategoriesBody = z.infer<typeof reorderCategoriesBody>;

export const deleteCategoryQuery = z.strictObject({ moveTo: id.optional() });
export type DeleteCategoryQuery = z.infer<typeof deleteCategoryQuery>;
