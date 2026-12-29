import { Router } from 'express';

import type { AppEnv } from '../config/env.js';
import { authenticate } from '../middleware/authenticate.js';
import { getAccountBillingSummary } from '../services/billing.js';
import { createSessionService } from '../services/session.js';

export function billingRouter({ env }: { env: AppEnv }) {
  const router = Router();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.use(authenticate(createSessionService(env)));

  router.get('/summary', async (req, res) => {
    const summary = await getAccountBillingSummary(req.user!.id);
    res.json(summary);
  });

  return router;
}
