import { Router, type Response } from 'express';

import { validate } from '../middleware/validate.js';
import {
  listWorkspacePaymentsQuery,
  type ListWorkspacePaymentsQuery,
} from '../schemas/payment.js';
import { listProjectsQuery, type ListProjectsQuery } from '../schemas/project.js';
import { listProspectsQuery, type ListProspectsQuery } from '../schemas/prospect.js';
import {
  exportPaymentsCsv,
  exportProjectsCsv,
  exportProspectsCsv,
} from '../services/exports.js';

const exportProspectsQuery = listProspectsQuery.omit({ page: true, limit: true });
const exportProjectsQuery = listProjectsQuery.omit({ page: true, limit: true });
const exportPaymentsQuery = listWorkspacePaymentsQuery.omit({ page: true, limit: true });

function sendCsv(res: Response, name: string, csv: string) {
  const date = new Date().toISOString().slice(0, 10);
  res
    .set('Content-Type', 'text/csv; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="bizzlab-${name}-${date}.csv"`)
    .send(csv);
}

// Dipasang di /workspaces/:workspaceId/exports setelah authenticate() dan requireWorkspace.
export function exportRouter() {
  const router = Router();

  router.get('/prospects', validate({ query: exportProspectsQuery }), async (req, res) => {
    const query = req.validated?.query as Omit<ListProspectsQuery, 'page' | 'limit'>;
    const csv = await exportProspectsCsv(req.workspace!.id, query);
    sendCsv(res, 'prospects', csv);
  });

  router.get('/projects', validate({ query: exportProjectsQuery }), async (req, res) => {
    const query = req.validated?.query as Omit<ListProjectsQuery, 'page' | 'limit'>;
    const csv = await exportProjectsCsv(req.workspace!.id, query);
    sendCsv(res, 'projects', csv);
  });

  router.get('/payments', validate({ query: exportPaymentsQuery }), async (req, res) => {
    const query = req.validated?.query as Omit<ListWorkspacePaymentsQuery, 'page' | 'limit'>;
    const csv = await exportPaymentsCsv(req.workspace!.id, query);
    sendCsv(res, 'payments', csv);
  });

  return router;
}
