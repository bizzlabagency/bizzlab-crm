import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  createStageBody,
  deleteStageQuery,
  reorderStagesBody,
  updateStageBody,
  type CreateStageBody,
  type DeleteStageQuery,
  type ReorderStagesBody,
  type UpdateStageBody,
} from '../schemas/stage.js';
import {
  createStage,
  deleteStage,
  listStages,
  renameStage,
  reorderStages,
} from '../services/stages.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

// Dipasang setelah authenticate() dan requireWorkspace.
export function stageRouter() {
  const router = Router();
  const manage = requireRole('owner', 'admin');

  router.get('/', async (req, res) => {
    res.json({ stages: await listStages(req.workspace!.id) });
  });

  router.post('/', manage, validate({ body: createStageBody }), async (req, res) => {
    const body = req.validated?.body as CreateStageBody;

    res.status(201).json({ stage: await createStage({ ...actor(req), ...body }) });
  });

  router.put('/order', manage, validate({ body: reorderStagesBody }), async (req, res) => {
    const { stageIds } = req.validated?.body as ReorderStagesBody;

    res.json({ stages: await reorderStages({ ...actor(req), stageIds }) });
  });

  router.patch('/:stageId', manage, validate({ body: updateStageBody }), async (req, res) => {
    const { name } = req.validated?.body as UpdateStageBody;
    const stageId = String(req.params.stageId);

    res.json({ stage: await renameStage({ ...actor(req), stageId, name }) });
  });

  router.delete('/:stageId', manage, validate({ query: deleteStageQuery }), async (req, res) => {
    const { moveTo } = req.validated?.query as DeleteStageQuery;
    const stageId = String(req.params.stageId);

    await deleteStage({ ...actor(req), stageId, moveTo });

    res.status(204).end();
  });

  return router;
}
