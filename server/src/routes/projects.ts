import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  createProjectBody,
  listProjectActivitiesQuery,
  listProjectsQuery,
  updateProjectBody,
  type CreateProjectBody,
  type ListProjectActivitiesQuery,
  type ListProjectsQuery,
  type UpdateProjectBody,
} from '../schemas/project.js';
import { listProjectActivities } from '../services/project-activities.js';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from '../services/projects.js';
import { interactionRouter } from './interactions.js';
import { projectPaymentRouter } from './payments.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

// Dipasang setelah authenticate() dan requireWorkspace.
export function projectRouter() {
  const router = Router();

  router.get('/', validate({ query: listProjectsQuery }), async (req, res) => {
    const query = req.validated?.query as ListProjectsQuery;

    res.json(await listProjects(req.workspace!.id, query));
  });

  router.post('/', validate({ body: createProjectBody }), async (req, res) => {
    const data = req.validated?.body as CreateProjectBody;

    res.status(201).json({ project: await createProject({ ...actor(req), data }) });
  });

  router.get('/:projectId', async (req, res) => {
    const projectId = String(req.params.projectId);

    res.json({ project: await getProject(req.workspace!.id, projectId) });
  });

  router.get(
    '/:projectId/activities',
    validate({ query: listProjectActivitiesQuery }),
    async (req, res) => {
      const query = req.validated?.query as ListProjectActivitiesQuery;
      const projectId = String(req.params.projectId);

      res.json(await listProjectActivities(req.workspace!.id, projectId, query));
    },
  );

  router.use('/:projectId/interactions', interactionRouter('project', 'projectId'));
  router.use('/:projectId/payments', projectPaymentRouter());

  router.patch('/:projectId', validate({ body: updateProjectBody }), async (req, res) => {
    const data = req.validated?.body as UpdateProjectBody;
    const projectId = String(req.params.projectId);

    res.json({ project: await updateProject({ ...actor(req), projectId, data }) });
  });

  router.delete('/:projectId', requireRole('owner', 'admin'), async (req, res) => {
    await deleteProject({ ...actor(req), projectId: String(req.params.projectId) });

    res.status(204).end();
  });

  return router;
}