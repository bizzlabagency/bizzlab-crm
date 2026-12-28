import { Router, type Request } from 'express';

import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  createPaymentBody,
  listWorkspacePaymentsQuery,
  updatePaymentBody,
  type CreatePaymentBody,
  type ListWorkspacePaymentsQuery,
  type UpdatePaymentBody,
} from '../schemas/payment.js';
import {
  createPayment,
  deletePayment,
  listProjectPayments,
  listWorkspacePayments,
  updatePayment,
} from '../services/payments.js';

const actor = (req: Request) => ({
  workspaceId: req.workspace!.id,
  actorId: req.user!.id,
});

const param = (req: Request, key: string) =>
  String((req.params as Record<string, unknown>)[key] ?? '');

// Dipasang di /workspaces/:workspaceId/payments.
export function workspacePaymentRouter() {
  const router = Router();

  router.get('/', validate({ query: listWorkspacePaymentsQuery }), async (req, res) => {
    const query = req.validated?.query as ListWorkspacePaymentsQuery;

    res.json(await listWorkspacePayments(req.workspace!.id, query));
  });

  return router;
}

// Dipasang di /workspaces/:workspaceId/projects/:projectId/payments.
export function projectPaymentRouter() {
  const router = Router({ mergeParams: true });
  const manage = requireRole('owner', 'admin');

  router.get('/', async (req, res) => {
    const projectId = param(req, 'projectId');

    res.json(await listProjectPayments(req.workspace!.id, projectId));
  });

  router.post('/', manage, validate({ body: createPaymentBody }), async (req, res) => {
    const data = req.validated?.body as CreatePaymentBody;
    const projectId = param(req, 'projectId');

    res.status(201).json({
      payment: await createPayment({ ...actor(req), projectId, data }),
    });
  });

  router.patch('/:paymentId', manage, validate({ body: updatePaymentBody }), async (req, res) => {
    const data = req.validated?.body as UpdatePaymentBody;
    const projectId = param(req, 'projectId');
    const paymentId = param(req, 'paymentId');

    res.json({
      payment: await updatePayment({ ...actor(req), projectId, paymentId, data }),
    });
  });

  router.delete('/:paymentId', manage, async (req, res) => {
    const projectId = param(req, 'projectId');
    const paymentId = param(req, 'paymentId');

    await deletePayment({ ...actor(req), projectId, paymentId });

    res.status(204).end();
  });

  return router;
}