import mongoose from 'mongoose';

import {
  PLAN_LIMITS,
  resolveEffectivePlan,
  resolveEffectivePlanExpiresAt,
  type UserPlan,
} from '../config/plans.js';
import { Category } from '../models/category.js';
import { Membership } from '../models/membership.js';
import {
  PlanEvent,
  type PlanEventSource,
} from '../models/plan-event.js';
import { ProjectStatus } from '../models/project-status.js';
import { Stage } from '../models/stage.js';
import { User } from '../models/user.js';
import { getWorkspaceOwnerId, type WorkspaceFields } from '../models/workspace.js';
import { AppError } from '../utils/app-error.js';
import {
  countOwnedWorkspaces,
  resolveWorkspacePlanMap,
} from './entitlements.js';

export interface SetUserPlanInput {
  email: string;
  plan: UserPlan;
  expiresAt: Date | null;
  source: PlanEventSource;
  note?: string;
  actorLabel?: string;
}

export async function setUserPlan(input: SetUserPlanInput) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const nextExpiresAt = input.plan === 'pro' ? input.expiresAt : null;

  let result!: {
    userId: string;
    email: string;
    previousPlan: UserPlan;
    nextPlan: UserPlan;
    planExpiresAt: Date | null;
  };

  await mongoose.connection.transaction(async (session) => {
    const user = await User.findOne({ email: normalizedEmail }).session(session);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', `Akun dengan email ${normalizedEmail} tidak ditemukan`);
    }

    const previousPlan = resolveEffectivePlan(user);
    const previousExpiresAt = resolveEffectivePlanExpiresAt(user);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          plan: input.plan,
          planExpiresAt: nextExpiresAt,
        },
        $inc: { planLockVersion: 1 },
      },
      { session },
    );

    await PlanEvent.create(
      [
        {
          userId: user._id,
          previousPlan,
          nextPlan: input.plan,
          previousExpiresAt,
          nextExpiresAt,
          source: input.source,
          note: input.note?.trim() ?? '',
          actorLabel: input.actorLabel?.trim() || 'system',
        },
      ],
      { session },
    );

    result = {
      userId: user._id.toString(),
      email: user.email,
      previousPlan,
      nextPlan: input.plan,
      planExpiresAt: nextExpiresAt,
    };
  });

  return result;
}

export async function getAccountBillingSummary(userId: string) {
  const user = await User.findById(userId)
    .select('name email plan planExpiresAt')
    .lean();

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'Akun tidak ditemukan');
  }

  const plan = resolveEffectivePlan(user);
  const planExpiresAt = resolveEffectivePlanExpiresAt(user);
  const ownedWorkspaces = await countOwnedWorkspaces(user._id);

  const memberships = await Membership.find({ userId: user._id })
    .sort({ createdAt: 1 })
    .populate<{
      workspaceId: (WorkspaceFields & { _id: mongoose.Types.ObjectId }) | null;
    }>('workspaceId');

  const activeWorkspaces = memberships.flatMap((m) =>
    m.workspaceId ? [{ workspace: m.workspaceId, role: m.role }] : [],
  );

  const planMap = await resolveWorkspacePlanMap(
    activeWorkspaces.map((item) => item.workspace),
  );

  const workspaceSummaries = await Promise.all(
    activeWorkspaces.map(async ({ workspace, role }) => {
      const wsId = workspace._id;
      const [customStages, customProjectStatuses, customProspectCategories, customProjectCategories] =
        await Promise.all([
          Stage.countDocuments({ workspaceId: wsId, isDefault: false }),
          ProjectStatus.countDocuments({ workspaceId: wsId, isDefault: false }),
          Category.countDocuments({ workspaceId: wsId, scope: 'prospect', isDefault: false }),
          Category.countDocuments({ workspaceId: wsId, scope: 'project', isDefault: false }),
        ]);

      return {
        id: wsId.toString(),
        name: workspace.name,
        role,
        isBillingOwner: getWorkspaceOwnerId(workspace).toString() === userId,
        plan: planMap.get(wsId.toString()) ?? 'free',
        customCounts: {
          stages: customStages,
          projectStatuses: customProjectStatuses,
          prospectCategories: customProspectCategories,
          projectCategories: customProjectCategories,
        },
      };
    }),
  );

  const events = await PlanEvent.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean<
      Array<{
        _id: mongoose.Types.ObjectId;
        previousPlan: UserPlan;
        nextPlan: UserPlan;
        nextExpiresAt: Date | null;
        source: PlanEventSource;
        note: string;
        createdAt: Date;
      }>
    >();

  return {
    plan,
    planExpiresAt,
    limits: PLAN_LIMITS[plan],
    catalog: {
      free: PLAN_LIMITS.free,
      pro: PLAN_LIMITS.pro,
    },
    usage: {
      ownedWorkspaces,
    },
    workspaces: workspaceSummaries,
    recentEvents: events.map((event) => ({
      id: event._id.toString(),
      previousPlan: event.previousPlan,
      nextPlan: event.nextPlan,
      nextExpiresAt: event.nextExpiresAt,
      source: event.source,
      note: event.note,
      createdAt: event.createdAt,
    })),
  };
}
