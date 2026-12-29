import mongoose, { type ClientSession, type Types } from 'mongoose';

import {
  PLAN_LIMITS,
  resolveEffectivePlan,
  type UserPlan,
} from '../config/plans.js';
import type { CategoryScope } from '../models/category.js';
import { User } from '../models/user.js';
import { getWorkspaceOwnerId, Workspace } from '../models/workspace.js';
import { AppError } from '../utils/app-error.js';

export type PlanLimitedFeature =
  | 'workspaces'
  | 'team_invitations'
  | 'custom_stages'
  | 'custom_project_statuses'
  | 'custom_prospect_categories'
  | 'custom_project_categories'
  | 'theme_customization';

export function createPlanLimitError(input: {
  feature: PlanLimitedFeature;
  current: number;
  limit: number;
  message: string;
}): AppError {
  return new AppError(403, 'PLAN_LIMIT_EXCEEDED', input.message, {
    feature: input.feature,
    current: input.current,
    limit: input.limit,
    requiredPlan: 'pro',
  });
}

export async function lockUserForPlan(
  userId: string | Types.ObjectId,
  session: ClientSession,
) {
  const user = await User.findOneAndUpdate(
    { _id: userId },
    { $inc: { planLockVersion: 1 } },
    { session, returnDocument: 'after' },
  );

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'Akun tidak ditemukan');
  }

  return user;
}

export async function countOwnedWorkspaces(
  userId: string | Types.ObjectId,
  session?: ClientSession,
): Promise<number> {
  const id =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

  return Workspace.countDocuments(
    mongoose.trusted({
      $or: [
        { ownerId: id },
        { ownerId: null, createdBy: id },
        { ownerId: mongoose.trusted({ $exists: false }), createdBy: id },
      ],
    }),
  ).session(session ?? null);
}

export async function assertCanCreateWorkspace(
  userId: Types.ObjectId,
  session: ClientSession,
): Promise<UserPlan> {
  const user = await lockUserForPlan(userId, session);
  const plan = resolveEffectivePlan(user);
  const limits = PLAN_LIMITS[plan];
  const current = await countOwnedWorkspaces(userId, session);

  if (current >= limits.maxOwnedWorkspaces) {
    throw createPlanLimitError({
      feature: 'workspaces',
      current,
      limit: limits.maxOwnedWorkspaces,
      message:
        plan === 'free'
          ? 'Paket Free hanya dapat memiliki 1 workspace. Upgrade ke Pro untuk membuat banyak workspace.'
          : 'Jumlah workspace milik Anda telah mencapai batas sistem.',
    });
  }

  return plan;
}

export async function getWorkspaceEffectivePlan(
  workspaceId: string | Types.ObjectId,
  session?: ClientSession,
): Promise<UserPlan> {
  const workspace = await Workspace.findById(workspaceId)
    .select('ownerId createdBy')
    .session(session ?? null)
    .lean();

  if (!workspace) {
    throw new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
  }

  const ownerId = getWorkspaceOwnerId(workspace);
  const owner = await User.findById(ownerId)
    .select('plan planExpiresAt')
    .session(session ?? null)
    .lean();

  return resolveEffectivePlan(owner);
}

export async function resolveWorkspacePlanMap(
  workspaces: ReadonlyArray<{
    _id: Types.ObjectId;
    ownerId?: Types.ObjectId;
    createdBy: Types.ObjectId;
  }>,
): Promise<Map<string, UserPlan>> {
  const ownerIds = Array.from(
    new Set(workspaces.map((ws) => getWorkspaceOwnerId(ws).toString())),
  ).map((id) => new mongoose.Types.ObjectId(id));

  const owners = ownerIds.length
    ? await User.find({ _id: mongoose.trusted({ $in: ownerIds }) })
        .select('plan planExpiresAt')
        .lean()
    : [];

  const planByOwner = new Map<string, UserPlan>();
  for (const owner of owners) {
    planByOwner.set(owner._id.toString(), resolveEffectivePlan(owner));
  }

  const result = new Map<string, UserPlan>();
  for (const ws of workspaces) {
    const ownerId = getWorkspaceOwnerId(ws).toString();
    result.set(ws._id.toString(), planByOwner.get(ownerId) ?? 'free');
  }

  return result;
}

export async function assertCanInviteMembers(
  workspaceId: string | Types.ObjectId,
  session: ClientSession,
): Promise<void> {
  const plan = await getWorkspaceEffectivePlan(workspaceId, session);
  const limits = PLAN_LIMITS[plan];

  if (!limits.canInviteMembers) {
    throw createPlanLimitError({
      feature: 'team_invitations',
      current: 0,
      limit: 0,
      message:
        'Workspace paket Free tidak dapat mengundang Admin atau Member. Upgrade pemilik workspace ke Pro untuk kolaborasi tim.',
    });
  }
}

export async function assertCanAddCustomStage(
  workspaceId: string | Types.ObjectId,
  customCount: number,
  session: ClientSession,
): Promise<void> {
  const plan = await getWorkspaceEffectivePlan(workspaceId, session);
  const limits = PLAN_LIMITS[plan];

  if (plan === 'free' && customCount >= limits.maxCustomStages) {
    throw createPlanLimitError({
      feature: 'custom_stages',
      current: customCount,
      limit: limits.maxCustomStages,
      message: `Paket Free dibatasi maksimal ${limits.maxCustomStages} penambahan tahap pipeline kustom. Upgrade ke Pro untuk tahap tak terbatas.`,
    });
  }
}

export async function assertCanAddCustomProjectStatus(
  workspaceId: string | Types.ObjectId,
  customCount: number,
  session: ClientSession,
): Promise<void> {
  const plan = await getWorkspaceEffectivePlan(workspaceId, session);
  const limits = PLAN_LIMITS[plan];

  if (plan === 'free' && customCount >= limits.maxCustomProjectStatuses) {
    throw createPlanLimitError({
      feature: 'custom_project_statuses',
      current: customCount,
      limit: limits.maxCustomProjectStatuses,
      message: `Paket Free dibatasi maksimal ${limits.maxCustomProjectStatuses} penambahan status proyek kustom. Upgrade ke Pro untuk status tak terbatas.`,
    });
  }
}

export async function assertCanAddCustomCategory(
  workspaceId: string | Types.ObjectId,
  scope: CategoryScope,
  customCount: number,
  session: ClientSession,
): Promise<void> {
  const plan = await getWorkspaceEffectivePlan(workspaceId, session);
  const limits = PLAN_LIMITS[plan];
  const limit =
    scope === 'prospect'
      ? limits.maxCustomProspectCategories
      : limits.maxCustomProjectCategories;

  if (plan === 'free' && customCount >= limit) {
    throw createPlanLimitError({
      feature:
        scope === 'prospect'
          ? 'custom_prospect_categories'
          : 'custom_project_categories',
      current: customCount,
      limit,
      message: `Paket Free dibatasi maksimal ${limit} penambahan kategori ${
        scope === 'prospect' ? 'prospek' : 'proyek'
      } kustom. Upgrade ke Pro untuk kategori penuh.`,
    });
  }
}
