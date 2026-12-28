import { Router } from 'express';

import { validate } from '../middleware/validate.js';
import {
  dashboardReportQuery,
  type DashboardReportQuery,
} from '../schemas/report.js';
import { getDashboardReport } from '../services/reports.js';

// Dipasang di /workspaces/:workspaceId/reports setelah authenticate() dan requireWorkspace.
export function reportRouter() {
  const router = Router();

  router.get('/dashboard', validate({ query: dashboardReportQuery }), async (req, res) => {
    const query = req.validated?.query as DashboardReportQuery;

    res.json({ report: await getDashboardReport(req.workspace!.id, query) });
  });

  return router;
}