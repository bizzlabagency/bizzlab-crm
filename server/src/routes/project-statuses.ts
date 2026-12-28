import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  createProjectStatusBody,
  deleteProjectStatusQuery,
  reorderProjectStatusesBody,
  updateProjectStatusBody,
  type CreateProjectStatusBody,
  type DeleteProjectStatusQuery,
  type ReorderProjectStatusesBody,
  type UpdateProjectStatusBody,
} from '../schemas/project-status.js';
import {
  createProjectStatus,
  deleteProjectStatus,
  listProjectStatuses,
  renameProjectStatus,
  reorderProjectStatuses,
} from '../services/project-statuses.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

// Dipasang setelah authenticate() dan requireWorkspace.
export function projectStatusRouter() {
  const router = Router();
  const manage = requireRole('owner', 'admin');

  router.get('/', async (req, res) => {
    res.json({ statuses: await listProjectStatuses(req.workspace!.id) });
  });

  router.post('/', manage, validate({ body: createProjectStatusBody }), async (req, res) => {
    const body = req.validated?.body as CreateProjectStatusBody;

    res.status(201).json({ status: await createProjectStatus({ ...actor(req), ...body }) });
  });

  router.put('/order', manage, validate({ body: reorderProjectStatusesBody }), async (req, res) => {
    const { statusIds } = req.validated?.body as ReorderProjectStatusesBody;

    res.json({ statuses: await reorderProjectStatuses({ ...actor(req), statusIds }) });
  });

  router.patch('/:statusId', manage, validate({ body: updateProjectStatusBody }), async (req, res) => {
    const { name } = req.validated?.body as UpdateProjectStatusBody;
    const statusId = String(req.params.statusId);

    res.json({ status: await renameProjectStatus({ ...actor(req), statusId, name }) });
  });

  router.delete('/:statusId', manage, validate({ query: deleteProjectStatusQuery }), async (req, res) => {
    const { moveTo } = req.validated?.query as DeleteProjectStatusQuery;
    const statusId = String(req.params.statusId);

    await deleteProjectStatus({ ...actor(req), statusId, moveTo });

    res.status(204).end();
  });

  return router;
}