import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import type { InteractionEntityType } from '../models/interaction.js';
import {
  createInteractionBody,
  listInteractionsQuery,
  type CreateInteractionBody,
  type ListInteractionsQuery,
} from '../schemas/interaction.js';
import {
  createInteraction,
  deleteInteraction,
  listInteractions,
} from '../services/interactions.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

const param = (req: Request, key: string) =>
  String((req.params as Record<string, unknown>)[key] ?? '');

// Dipasang di /:prospectId/interactions atau /:projectId/interactions.
export function interactionRouter(
  entityType: InteractionEntityType,
  paramKey: 'prospectId' | 'projectId',
) {
  const router = Router({ mergeParams: true });

  router.get('/', validate({ query: listInteractionsQuery }), async (req, res) => {
    const query = req.validated?.query as ListInteractionsQuery;
    const entityId = param(req, paramKey);

    res.json(await listInteractions(req.workspace!.id, entityType, entityId, query));
  });

  router.post('/', validate({ body: createInteractionBody }), async (req, res) => {
    const data = req.validated?.body as CreateInteractionBody;
    const entityId = param(req, paramKey);

    res.status(201).json({
      interaction: await createInteraction({
        ...actor(req),
        entityType,
        entityId,
        data,
      }),
    });
  });

  router.delete('/:interactionId', async (req, res) => {
    const entityId = param(req, paramKey);
    const interactionId = param(req, 'interactionId');

    await deleteInteraction({
      ...actor(req),
      entityType,
      entityId,
      interactionId,
    });

    res.status(204).end();
  });

  return router;
}