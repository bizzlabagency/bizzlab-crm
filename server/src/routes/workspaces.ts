import { randomBytes } from 'node:crypto';

import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose, { type Types } from 'mongoose';

import type { AppEnv } from '../config/env.js';
import type { UserPlan } from '../config/plans.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { requireRole, requireWorkspace } from '../middleware/workspace.js';
import { Membership, type Role } from '../models/membership.js';
import {
  getWorkspaceOwnerId,
  Workspace,
  type WorkspaceFields,
} from '../models/workspace.js';
import { inviteBody, type InviteBody } from '../schemas/invitation.js';
import {
  memberRoleBody,
  workspaceBody,
  type MemberRoleBody,
  type WorkspaceBody,
} from '../schemas/workspace.js';
import {
  assertCanCreateWorkspace,
  getWorkspaceEffectivePlan,
  resolveWorkspacePlanMap,
} from '../services/entitlements.js';
import {
  createInvitation,
  listInvitations,
  revokeInvitation,
} from '../services/invitations.js';
import {
  changeMemberRole,
  listMembers,
  removeMember,
} from '../services/members.js';
import { initializeDefaultCategories } from '../services/categories.js';
import { initializeDefaultProjectStatuses } from '../services/project-statuses.js';
import { createSessionService } from '../services/session.js';
import { initializeDefaultStages } from '../services/stages.js';
import { buildWorkspaceInviteMessage } from '../services/email-templates.js';
import type { Mailer } from '../services/mailer.js';
import { AppError } from '../utils/app-error.js';
import { categoryRouter } from './categories.js';
import { exportRouter } from './exports.js';
import { notificationRouter } from './notifications.js';
import { workspacePaymentRouter } from './payments.js';
import { projectStatusRouter } from './project-statuses.js';
import { projectRouter } from './projects.js';
import { prospectRouter } from './prospects.js';
import { reportRouter } from './reports.js';
import { stageRouter } from './stages.js';

const toPublicWorkspace = (
  workspace: WorkspaceFields & { _id: Types.ObjectId },
  role: Role,
  plan: UserPlan,
  currentUserId: string,
) => ({
  id: workspace._id.toString(),
  name: workspace.name,
  slug: workspace.slug,
  role,
  plan,
  isBillingOwner: getWorkspaceOwnerId(workspace).toString() === currentUserId,
});

const toSlug = (name: string): string => {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

  return `${base || 'workspace'}-${randomBytes(4).toString('hex')}`;
};

export function workspaceRouter({ env, mailer }: { env: AppEnv; mailer: Mailer }) {
  const router = Router();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.use(authenticate(createSessionService(env)));

  // Workspace, Owner pertama, pipeline default, dan status proyek default
  // dibuat dalam satu transaksi.
  router.post('/', validate({ body: workspaceBody }), async (req, res) => {
    const { name } = req.validated?.body as WorkspaceBody;
    const userId = new mongoose.Types.ObjectId(req.user!.id);
    const workspaceId = new mongoose.Types.ObjectId();
    const slug = toSlug(name);

    let ownerPlan: UserPlan = 'free';

    await mongoose.connection.transaction(async (session) => {
      ownerPlan = await assertCanCreateWorkspace(userId, session);

      await Workspace.create(
        [{ _id: workspaceId, name, slug, createdBy: userId, ownerId: userId }],
        { session },
      );
      await Membership.create(
        [{ workspaceId, userId, role: 'owner' }],
        { session },
      );
      await initializeDefaultStages({
        workspaceId,
        actorId: userId,
        source: 'workspace_created',
        session,
      });
      await initializeDefaultProjectStatuses({
        workspaceId,
        actorId: userId,
        source: 'workspace_created',
        session,
      });
      await initializeDefaultCategories({
        workspaceId,
        actorId: userId,
        source: 'workspace_created',
        session,
      });
    });

    res.status(201).json({
      workspace: toPublicWorkspace(
        { _id: workspaceId, name, slug, createdBy: userId, ownerId: userId },
        'owner',
        ownerPlan,
        req.user!.id,
      ),
    });
  });

  // Hanya workspace tempat user menjadi anggota.
  router.get('/', async (req, res) => {
    const memberships = await Membership.find({ userId: req.user!.id })
      .sort({ createdAt: 1 })
      .populate<{
        workspaceId: (WorkspaceFields & { _id: Types.ObjectId }) | null;
      }>('workspaceId');

    const populated = memberships.flatMap((m) =>
      m.workspaceId ? [{ workspace: m.workspaceId, role: m.role }] : [],
    );

    const planMap = await resolveWorkspacePlanMap(
      populated.map((item) => item.workspace),
    );

    res.json({
      workspaces: populated.map(({ workspace, role }) =>
        toPublicWorkspace(
          workspace,
          role,
          planMap.get(workspace._id.toString()) ?? 'free',
          req.user!.id,
        ),
      ),
    });
  });

  router.get('/:workspaceId', requireWorkspace, async (req, res) => {
    const workspace = await Workspace.findById(req.workspace!.id);

    if (!workspace) {
      throw new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
    }

    const plan = await getWorkspaceEffectivePlan(workspace._id);

    res.json({
      workspace: toPublicWorkspace(
        workspace,
        req.workspace!.role,
        plan,
        req.user!.id,
      ),
    });
  });

  router.patch(
    '/:workspaceId',
    requireWorkspace,
    requireRole('owner', 'admin'),
    validate({ body: workspaceBody }),
    async (req, res) => {
      const { name } = req.validated?.body as WorkspaceBody;

      const workspace = await Workspace.findByIdAndUpdate(
        req.workspace!.id,
        { $set: { name } },
        { returnDocument: 'after' },
      );

      if (!workspace) {
        throw new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
      }

      const plan = await getWorkspaceEffectivePlan(workspace._id);

      res.json({
        workspace: toPublicWorkspace(
          workspace,
          req.workspace!.role,
          plan,
          req.user!.id,
        ),
      });
    },
  );

  router.get('/:workspaceId/members', requireWorkspace, async (req, res) => {
    res.json({ members: await listMembers(req.workspace!.id) });
  });

  router.patch(
    '/:workspaceId/members/:userId',
    requireWorkspace,
    validate({ body: memberRoleBody }),
    async (req, res) => {
      const { role } = req.validated?.body as MemberRoleBody;

      await changeMemberRole({
        workspaceId: req.workspace!.id,
        actorId: req.user!.id,
        targetId: String(req.params.userId),
        role,
      });

      res.status(204).end();
    },
  );

  // Mengeluarkan anggota, atau keluar sendiri jika userId = diri sendiri.
  router.delete(
    '/:workspaceId/members/:userId',
    requireWorkspace,
    async (req, res) => {
      await removeMember({
        workspaceId: req.workspace!.id,
        actorId: req.user!.id,
        targetId: String(req.params.userId),
      });

      res.status(204).end();
    },
  );

  const inviteLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: env.INVITE_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `invite:${req.workspace!.id}`,
    handler: () => {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Terlalu banyak pengiriman undangan. Coba lagi beberapa saat lagi',
      );
    },
  });

  router.post(
    '/:workspaceId/invitations',
    requireWorkspace,
    requireRole('owner', 'admin'),
    inviteLimiter,
    validate({ body: inviteBody }),
    async (req, res) => {
      const { email, role } = req.validated?.body as InviteBody;

      const { token, ...invitation } = await createInvitation({
        secret: env.SESSION_SECRET,
        workspaceId: req.workspace!.id,
        actorId: req.user!.id,
        email,
        role,
      });

      const link = `${env.APP_PUBLIC_URL}/invite#token=${token}`;
      const workspace = await Workspace.findById(req.workspace!.id)
        .select('name')
        .lean();

      let emailSent = false;
      try {
        await mailer.send(
          buildWorkspaceInviteMessage({
            to: email,
            workspaceName: workspace?.name ?? 'BizzLab CRM',
            inviterName: req.user!.name,
            role,
            inviteUrl: link,
            expiresDays: 7,
            appPublicUrl: env.APP_PUBLIC_URL,
          }),
        );
        emailSent = true;
      } catch (error: unknown) {
        req.log.error(
          { err: error, workspaceId: req.workspace!.id, invitationId: invitation.id },
          'Gagal mengirim email undangan workspace',
        );
      }

      // Token hanya ditampilkan sekali. Ditaruh setelah # agar
      // tidak terkirim ke server saat link dibuka.
      res.status(201).json({
        invitation,
        link,
        emailSent,
      });
    },
  );

  router.get(
    '/:workspaceId/invitations',
    requireWorkspace,
    requireRole('owner', 'admin'),
    async (req, res) => {
      res.json({ invitations: await listInvitations(req.workspace!.id) });
    },
  );

  router.delete(
    '/:workspaceId/invitations/:invitationId',
    requireWorkspace,
    requireRole('owner', 'admin'),
    async (req, res) => {
      await revokeInvitation({
        workspaceId: req.workspace!.id,
        actorId: req.user!.id,
        invitationId: String(req.params.invitationId),
      });

      res.status(204).end();
    },
  );

  router.use('/:workspaceId/stages', requireWorkspace, stageRouter());
  router.use('/:workspaceId/categories', requireWorkspace, categoryRouter());
  router.use('/:workspaceId/prospects', requireWorkspace, prospectRouter());
  router.use('/:workspaceId/project-statuses', requireWorkspace, projectStatusRouter());
  router.use('/:workspaceId/projects', requireWorkspace, projectRouter());
  router.use('/:workspaceId/payments', requireWorkspace, workspacePaymentRouter());
  router.use('/:workspaceId/reports', requireWorkspace, reportRouter(env));
  router.use('/:workspaceId/exports', requireWorkspace, exportRouter(env));
  router.use('/:workspaceId/notifications', requireWorkspace, notificationRouter());

  return router;
}