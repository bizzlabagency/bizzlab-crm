import mongoose from 'mongoose';

import { AuditLog } from '../models/audit-log.js';
import { Category } from '../models/category.js';
import { Stage } from '../models/stage.js';
import { User } from '../models/user.js';
import type { ListActivitiesQuery } from '../schemas/prospect.js';
import { getProspect } from './prospects.js';

// Timeline untuk pengguna, dibaca dari audit log. Audit log sendiri tidak diubah.
export async function listProspectActivities(
  workspaceId: string,
  prospectId: string,
  { page, limit }: ListActivitiesQuery,
) {
  // 404 jika prospek bukan milik workspace ini atau sudah dihapus.
  const { id } = await getProspect(workspaceId, prospectId);

  const filter = {
    workspaceId,
    $or: [
      { entityType: 'prospect', entityId: id },
      // Perpindahan akibat tahap dihapus hanya tercatat di audit tahap.
      { action: 'stage.deleted', 'metadata.movedProspectIds': id },
      // Perpindahan akibat kategori dihapus hanya tercatat di audit kategori.
      { action: 'category.deleted', 'metadata.movedProspectIds': id },
    ],
  };
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  const [stages, removedStages, categories, removedCategories] = await Promise.all([
    Stage.find({ workspaceId }).lean(),
    AuditLog.find({ workspaceId, action: 'stage.deleted' }).lean(),
    Category.find({ workspaceId, scope: 'prospect' }).lean(),
    AuditLog.find({ workspaceId, action: 'category.deleted' }).lean(),
  ]);
  const stageNames = new Map<string, unknown>([
    ...removedStages.map((log) => [String(log.entityId), log.changes.name?.before] as const),
    ...stages.map((s) => [String(s._id), s.name] as const),
  ]);
  const categoryNames = new Map<string, unknown>([
    ...removedCategories.map((log) => [String(log.entityId), log.changes.name?.before] as const),
    ...categories.map((c) => [String(c._id), c.name] as const),
  ]);

  const userIds = new Set<string>();
  for (const log of logs) {
    const owner = log.changes.ownerId;
    for (const value of [log.actorId, owner?.before, owner?.after]) {
      if (value) userIds.add(String(value));
    }
  }
  const users = await User.find({ _id: mongoose.trusted({ $in: [...userIds] }) }).select('name').lean();
  const userNames = new Map(users.map((u) => [String(u._id), u.name]));

  const stageName = (value: unknown) => String(stageNames.get(String(value)) ?? 'Tahap terhapus');
  const categoryName = (value: unknown) =>
    String(categoryNames.get(String(value)) ?? 'Kategori terhapus');
  const display = (field: string, value: unknown) => {
    if (value === null || value === undefined) return null;
    if (field === 'stageId') return stageName(value);
    if (field === 'categoryId') return categoryName(value);
    if (field === 'ownerId') return userNames.get(String(value)) ?? 'Pengguna tidak dikenal';
    return value;
  };

  const activities = logs.map((log) => {
    const movedStage = log.action === 'stage.deleted';
    const movedCategory = log.action === 'category.deleted';
    // Nama tahap/kategori saat kejadian. Log lama tidak menyimpannya: pakai nama terkini.
    const sNames = (log.metadata.stageNames ?? {}) as { before?: string; after?: string };
    const cNames = (log.metadata.categoryNames ?? {}) as { before?: string; after?: string };
    const changes =
      log.action === 'prospect.updated'
        ? Object.entries(log.changes).map(([field, c]) => ({
            field,
            before:
              (field === 'stageId' && sNames.before) ||
              (field === 'categoryId' && cNames.before) ||
              display(field, c.before),
            after:
              (field === 'stageId' && sNames.after) ||
              (field === 'categoryId' && cNames.after) ||
              display(field, c.after),
          }))
        : movedStage
          ? [
              {
                field: 'stageId',
                before: String(log.changes.name?.before ?? stageName(log.entityId)),
                after: sNames.after ?? stageName(log.metadata.movedToStageId),
              },
            ]
          : movedCategory
            ? [
                {
                  field: 'categoryId',
                  before: String(log.changes.name?.before ?? categoryName(log.entityId)),
                  after: cNames.after ?? categoryName(log.metadata.movedToCategoryId),
                },
              ]
            : [];

    return {
      id: String(log._id),
      action: movedStage
        ? 'prospect.stage_removed'
        : movedCategory
          ? 'prospect.category_removed'
          : log.action,
      actorName: userNames.get(String(log.actorId)) ?? 'Sistem',
      createdAt: log.createdAt,
      changes,
    };
  });

  return { activities, total, page, limit };
}
