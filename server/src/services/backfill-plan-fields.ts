import mongoose from 'mongoose';

import { Category } from '../models/category.js';
import { ProjectStatus } from '../models/project-status.js';
import { Stage } from '../models/stage.js';
import { User } from '../models/user.js';
import { Workspace } from '../models/workspace.js';
import {
  DEFAULT_PROJECT_CATEGORIES,
  DEFAULT_PROSPECT_CATEGORIES,
  toCategoryNameKey,
} from './categories.js';
import { DEFAULT_PROJECT_STATUSES } from './project-statuses.js';
import { DEFAULT_STAGES } from './stages.js';

const toNameKey = (name: string): string =>
  name.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();

export async function backfillPlanFields() {
  const defaultStageKeys = DEFAULT_STAGES.map((s) => toNameKey(s.name));
  const defaultStatusKeys = DEFAULT_PROJECT_STATUSES.map((s) => toNameKey(s.name));
  const defaultProspectCatKeys = DEFAULT_PROSPECT_CATEGORIES.map(toCategoryNameKey);
  const defaultProjectCatKeys = DEFAULT_PROJECT_CATEGORIES.map(toCategoryNameKey);

  // 1. Pastikan user lama memiliki plan='free' bila belum terset.
  const userRes = await User.updateMany(
    { plan: mongoose.trusted({ $exists: false }) },
    { $set: { plan: 'free', planExpiresAt: null } },
  );

  // 2. Pastikan setiap workspace memiliki ownerId (diambil dari createdBy).
  const workspacesWithoutOwner = await Workspace.find(
    mongoose.trusted({
      $or: [
        { ownerId: mongoose.trusted({ $exists: false }) },
        { ownerId: null },
      ],
    }),
  )
    .select('_id createdBy')
    .lean();

  for (const ws of workspacesWithoutOwner) {
    await Workspace.updateOne(
      { _id: ws._id },
      { $set: { ownerId: ws.createdBy } },
    );
  }

  // 3. Tandai default stages/statuses/categories lama yang belum memiliki field isDefault.
  const missingDefaultFilter = {
    isDefault: mongoose.trusted({ $exists: false }),
  };

  const stageRes = await Stage.updateMany(
    {
      ...missingDefaultFilter,
      nameKey: mongoose.trusted({ $in: defaultStageKeys }),
    },
    { $set: { isDefault: true } },
  );
  await Stage.updateMany(missingDefaultFilter, { $set: { isDefault: false } });

  const statusRes = await ProjectStatus.updateMany(
    {
      ...missingDefaultFilter,
      nameKey: mongoose.trusted({ $in: defaultStatusKeys }),
    },
    { $set: { isDefault: true } },
  );
  await ProjectStatus.updateMany(missingDefaultFilter, { $set: { isDefault: false } });

  const prospectCatRes = await Category.updateMany(
    {
      ...missingDefaultFilter,
      scope: 'prospect',
      nameKey: mongoose.trusted({ $in: defaultProspectCatKeys }),
    },
    { $set: { isDefault: true } },
  );
  const projectCatRes = await Category.updateMany(
    {
      ...missingDefaultFilter,
      scope: 'project',
      nameKey: mongoose.trusted({ $in: defaultProjectCatKeys }),
    },
    { $set: { isDefault: true } },
  );
  await Category.updateMany(missingDefaultFilter, { $set: { isDefault: false } });

  return {
    usersUpdated: userRes.modifiedCount,
    workspacesUpdated: workspacesWithoutOwner.length,
    defaultStagesMarked: stageRes.modifiedCount,
    defaultStatusesMarked: statusRes.modifiedCount,
    defaultCategoriesMarked:
      prospectCatRes.modifiedCount + projectCatRes.modifiedCount,
  };
}
