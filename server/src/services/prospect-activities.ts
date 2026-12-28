import mongoose from 'mongoose';

import { AuditLog } from '../models/audit-log.js';
import { Stage } from '../models/stage.js';
import { User } from '../models/user.js';
import { getProspect } from './prospects.js';

// Timeline untuk pengguna, dibaca dari audit log. Audit log sendiri tidak diubah.
export async function listProspectActivities(workspaceId: string, prospectId: string) {
  // 404 jika prospek bukan milik workspace ini atau sudah dihapus.
  const { id } = await getProspect(workspaceId, prospectId);

  const logs = await AuditLog.find({
    workspaceId,
    $or: [
      { entityType: 'prospect', entityId: id },
      // Perpindahan akibat tahap dihapus hanya tercatat di audit tahap.
      { action: 'stage.deleted', 'metadata.movedProspectIds': id },
    ],
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .lean();

  const [stages, removed] = await Promise.all([
    Stage.find({ workspaceId }).lean(),
    AuditLog.find({ workspaceId, action: 'stage.deleted' }).lean(),
  ]);
  const stageNames = new Map<string, unknown>([
    ...removed.map((log) => [String(log.entityId), log.changes.name?.before] as const),
    ...stages.map((s) => [String(s._id), s.name] as const),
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
  const display = (field: string, value: unknown) => {
    if (value === null || value === undefined) return null;
    if (field === 'stageId') return stageName(value);
    if (field === 'ownerId') return userNames.get(String(value)) ?? 'Pengguna tidak dikenal';
    return value;
  };

  return logs.map((log) => {
    const moved = log.action === 'stage.deleted';
    const changes =
      log.action === 'prospect.updated'
        ? Object.entries(log.changes).map(([field, c]) => ({
            field,
            before: display(field, c.before),
            after: display(field, c.after),
          }))
        : moved
          ? [{ field: 'stageId', before: stageName(log.entityId), after: stageName(log.metadata.movedToStageId) }]
          : [];

    return {
      id: String(log._id),
      action: moved ? 'prospect.stage_removed' : log.action,
      actorName: userNames.get(String(log.actorId)) ?? 'Sistem',
      createdAt: log.createdAt,
      changes,
    };
  });
}
