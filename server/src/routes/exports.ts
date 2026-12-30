import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';

import type { AppEnv } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/workspace.js';
import {
  listWorkspacePaymentsQuery,
  type ListWorkspacePaymentsQuery,
} from '../schemas/payment.js';
import { listProjectsQuery, type ListProjectsQuery } from '../schemas/project.js';
import { listProspectsQuery, type ListProspectsQuery } from '../schemas/prospect.js';
import { recordAudit } from '../services/audit.js';
import {
  exportPaymentsCsv,
  exportProjectsCsv,
  exportProspectsCsv,
} from '../services/exports.js';
import { AppError } from '../utils/app-error.js';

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

async function auditExport(input: {
  workspaceId: string;
  actorId: string;
  resource: 'prospects' | 'projects' | 'payments';
  rowCount: number;
}): Promise<void> {
  await mongoose.connection.transaction(async (session) => {
    await recordAudit(
      {
        workspaceId: input.workspaceId,
        actorId: input.actorId,
        action: `export.${input.resource}`,
        entityType: 'export',
        entityId: input.workspaceId,
        metadata: { resource: input.resource, rowCount: input.rowCount },
      },
      session,
    );
  });
}

// Dipasang di /workspaces/:workspaceId/exports setelah authenticate() dan requireWorkspace.
// Ekspor massal dibatasi untuk Owner dan Admin guna mencegah eksfiltrasi data klien/keuangan oleh Member.
export function exportRouter(env: Pick<AppEnv, 'EXPORT_RATE_LIMIT_MAX'>) {
  const router = Router();

  const exportLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.EXPORT_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `export:${req.user!.id}`,
    handler: () => {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Terlalu banyak permintaan ekspor CSV. Coba lagi beberapa saat lagi',
      );
    },
  });

  router.use(requireRole('owner', 'admin'));
  router.use(exportLimiter);

  router.get('/prospects', validate({ query: exportProspectsQuery }), async (req, res) => {
    const query = req.validated?.query as Omit<ListProspectsQuery, 'page' | 'limit'>;
    const { csv, rowCount } = await exportProspectsCsv(req.workspace!.id, query);
    await auditExport({
      workspaceId: req.workspace!.id,
      actorId: req.user!.id,
      resource: 'prospects',
      rowCount,
    });
    sendCsv(res, 'prospects', csv);
  });

  router.get('/projects', validate({ query: exportProjectsQuery }), async (req, res) => {
    const query = req.validated?.query as Omit<ListProjectsQuery, 'page' | 'limit'>;
    const { csv, rowCount } = await exportProjectsCsv(req.workspace!.id, query);
    await auditExport({
      workspaceId: req.workspace!.id,
      actorId: req.user!.id,
      resource: 'projects',
      rowCount,
    });
    sendCsv(res, 'projects', csv);
  });

  router.get('/payments', validate({ query: exportPaymentsQuery }), async (req, res) => {
    const query = req.validated?.query as Omit<ListWorkspacePaymentsQuery, 'page' | 'limit'>;
    const { csv, rowCount } = await exportPaymentsCsv(req.workspace!.id, query);
    await auditExport({
      workspaceId: req.workspace!.id,
      actorId: req.user!.id,
      resource: 'payments',
      rowCount,
    });
    sendCsv(res, 'payments', csv);
  });

  return router;
}
