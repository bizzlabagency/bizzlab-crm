import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  createProspectBody,
  listProspectsQuery,
  updateProspectBody,
  type CreateProspectBody,
  type ListProspectsQuery,
  type UpdateProspectBody,
} from '../schemas/prospect.js';
import {
  createProspect,
  deleteProspect,
  getProspect,
  listProspects,
  updateProspect,
} from '../services/prospects.js';
import { listProspectActivities } from '../services/prospect-activities.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

// Dipasang setelah authenticate() dan requireWorkspace.
export function prospectRouter() {
  const router = Router();

  router.get('/', validate({ query: listProspectsQuery }), async (req, res) => {
    const query = req.validated?.query as ListProspectsQuery;

    res.json(await listProspects(req.workspace!.id, query));
  });

  router.post('/', validate({ body: createProspectBody }), async (req, res) => {
    const data = req.validated?.body as CreateProspectBody;

    res.status(201).json({ prospect: await createProspect({ ...actor(req), data }) });
  });

  router.get('/:prospectId', async (req, res) => {
    const prospectId = String(req.params.prospectId);

    res.json({ prospect: await getProspect(req.workspace!.id, prospectId) });
  });

  router.get('/:prospectId/activities', async (req, res) => {
    const prospectId = String(req.params.prospectId);

    res.json({ activities: await listProspectActivities(req.workspace!.id, prospectId) });
  });

  router.patch('/:prospectId', validate({ body: updateProspectBody }), async (req, res) => {
    const data = req.validated?.body as UpdateProspectBody;
    const prospectId = String(req.params.prospectId);

    res.json({ prospect: await updateProspect({ ...actor(req), prospectId, data }) });
  });

  router.delete('/:prospectId', requireRole('owner', 'admin'), async (req, res) => {
    await deleteProspect({ ...actor(req), prospectId: String(req.params.prospectId) });

    res.status(204).end();
  });

  return router;
}
