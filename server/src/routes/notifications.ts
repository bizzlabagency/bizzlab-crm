import { Router } from 'express';

import { validate } from '../middleware/validate.js';
import {
  listFollowUpsQuery,
  listNotificationsQuery,
  type ListFollowUpsQuery,
  type ListNotificationsQuery,
} from '../schemas/notification.js';
import {
  listFollowUps,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications.js';

// Dipasang di /workspaces/:workspaceId/notifications.
export function notificationRouter() {
  const router = Router();

  router.get('/', validate({ query: listNotificationsQuery }), async (req, res) => {
    const query = req.validated?.query as ListNotificationsQuery;

    res.json(await listNotifications(req.workspace!.id, req.user!.id, query));
  });

  router.get('/follow-ups', validate({ query: listFollowUpsQuery }), async (req, res) => {
    const query = req.validated?.query as ListFollowUpsQuery;

    res.json(await listFollowUps(req.workspace!.id, req.user!.id, query));
  });

  router.post('/read-all', async (req, res) => {
    await markAllNotificationsRead(req.workspace!.id, req.user!.id);

    res.status(204).end();
  });

  router.patch('/:notificationId/read', async (req, res) => {
    await markNotificationRead(
      req.workspace!.id,
      req.user!.id,
      String(req.params.notificationId),
    );

    res.status(204).end();
  });

  return router;
}