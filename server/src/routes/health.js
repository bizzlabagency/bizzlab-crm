import { Router } from 'express';

export function healthRouter({ isReady }) {
  const router = Router();
  // Liveness: proses hidup.
  router.get('/live', (_req, res) => res.json({ status: 'ok' }));
  // Readiness: siap menerima traffic (database bisa di-ping).
  router.get('/ready', async (_req, res) => {
    const ready = await isReady();
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
  });
  return router;
}
