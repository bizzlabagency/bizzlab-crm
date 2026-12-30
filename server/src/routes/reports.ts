import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { AppEnv } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import {
  dashboardReportQuery,
  type DashboardReportQuery,
} from '../schemas/report.js';
import { getDashboardReport } from '../services/reports.js';
import { AppError } from '../utils/app-error.js';

// Dipasang di /workspaces/:workspaceId/reports setelah authenticate() dan requireWorkspace.
export function reportRouter(env: Pick<AppEnv, 'REPORT_RATE_LIMIT_MAX'>) {
  const router = Router();

  const reportLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.REPORT_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `report:${req.user!.id}`,
    handler: () => {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Terlalu banyak permintaan laporan. Coba lagi beberapa saat lagi',
      );
    },
  });

  router.use(reportLimiter);

  router.get('/dashboard', validate({ query: dashboardReportQuery }), async (req, res) => {
    const query = req.validated?.query as DashboardReportQuery;

    res.json({ report: await getDashboardReport(req.workspace!.id, query) });
  });

  return router;
}