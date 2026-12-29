import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  createCategoryBody,
  deleteCategoryQuery,
  listCategoriesQuery,
  reorderCategoriesBody,
  updateCategoryBody,
  type CreateCategoryBody,
  type DeleteCategoryQuery,
  type ListCategoriesQuery,
  type ReorderCategoriesBody,
  type UpdateCategoryBody,
} from '../schemas/category.js';
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  reorderCategories,
} from '../services/categories.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

// Dipasang di /workspaces/:workspaceId/categories setelah authenticate() dan requireWorkspace.
export function categoryRouter() {
  const router = Router();
  const manage = requireRole('owner', 'admin');

  router.get('/', validate({ query: listCategoriesQuery }), async (req, res) => {
    const { scope } = req.validated?.query as ListCategoriesQuery;

    res.json({ categories: await listCategories(req.workspace!.id, scope) });
  });

  router.post('/', manage, validate({ body: createCategoryBody }), async (req, res) => {
    const body = req.validated?.body as CreateCategoryBody;

    res.status(201).json({ category: await createCategory({ ...actor(req), ...body }) });
  });

  router.put('/order', manage, validate({ body: reorderCategoriesBody }), async (req, res) => {
    const body = req.validated?.body as ReorderCategoriesBody;

    res.json({ categories: await reorderCategories({ ...actor(req), ...body }) });
  });

  router.patch('/:categoryId', manage, validate({ body: updateCategoryBody }), async (req, res) => {
    const { name } = req.validated?.body as UpdateCategoryBody;
    const categoryId = String(req.params.categoryId);

    res.json({ category: await renameCategory({ ...actor(req), categoryId, name }) });
  });

  router.delete('/:categoryId', manage, validate({ query: deleteCategoryQuery }), async (req, res) => {
    const { moveTo } = req.validated?.query as DeleteCategoryQuery;
    const categoryId = String(req.params.categoryId);

    await deleteCategory({ ...actor(req), categoryId, moveTo });

    res.status(204).end();
  });

  return router;
}
