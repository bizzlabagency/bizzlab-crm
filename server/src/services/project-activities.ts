import mongoose from 'mongoose';

import { AuditLog } from '../models/audit-log.js';
import { ProjectStatus } from '../models/project-status.js';
import { User } from '../models/user.js';
import type { ListProjectActivitiesQuery } from '../schemas/project.js';
import { getProject } from './projects.js';

const PAYMENT_ACTIONS = new Set([
  'payment.created',
  'payment.updated',
  'payment.deleted',
]);

// Timeline untuk pengguna, dibaca dari audit log. Audit log sendiri tidak diubah.
export async function listProjectActivities(
  workspaceId: string,
  projectId: string,
  { page, limit }: ListProjectActivitiesQuery,
) {
  // 404 jika proyek bukan milik workspace ini atau sudah dihapus.
  const { id } = await getProject(workspaceId, projectId);

  const filter = {
    workspaceId,
    $or: [
      { entityType: 'project', entityId: id },
      // Perpindahan akibat status dihapus hanya tercatat di audit status.
      { action: 'project_status.deleted', 'metadata.movedProjectIds': id },
      // Pencatatan, perubahan, dan pembatalan pembayaran milik proyek ini.
      { entityType: 'payment', 'metadata.projectId': id },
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

  const [statuses, removed] = await Promise.all([
    ProjectStatus.find({ workspaceId }).lean(),
    AuditLog.find({ workspaceId, action: 'project_status.deleted' }).lean(),
  ]);
  const statusNames = new Map<string, unknown>([
    ...removed.map((log) => [String(log.entityId), log.changes.name?.before] as const),
    ...statuses.map((s) => [String(s._id), s.name] as const),
  ]);

  const userIds = new Set<string>();
  for (const log of logs) {
    const owner = log.changes.ownerId;
    for (const value of [log.actorId, owner?.before, owner?.after]) {
      if (value) userIds.add(String(value));
    }
  }
  const users = await User.find({ _id: mongoose.trusted({ $in: [...userIds] }) })
    .select('name')
    .lean();
  const userNames = new Map(users.map((u) => [String(u._id), u.name]));

  const statusName = (value: unknown) =>
    String(statusNames.get(String(value)) ?? 'Status terhapus');
  const display = (field: string, value: unknown) => {
    if (value === null || value === undefined) return null;
    if (field === 'statusId') return statusName(value);
    if (field === 'ownerId') return userNames.get(String(value)) ?? 'Pengguna tidak dikenal';
    return value;
  };

  const activities = logs.map((log) => {
    const moved = log.action === 'project_status.deleted';
    const converted =
      log.action === 'project.created' && log.metadata.source === 'prospect_conversion';
    const isPayment = PAYMENT_ACTIONS.has(log.action);
    // Nama status saat kejadian. Log lama tidak menyimpannya: pakai nama terkini.
    const names = (log.metadata.statusNames ?? {}) as { before?: string; after?: string };
    const changes =
      log.action === 'project.updated'
        ? Object.entries(log.changes).map(([field, c]) => ({
            field,
            before: (field === 'statusId' && names.before) || display(field, c.before),
            after: (field === 'statusId' && names.after) || display(field, c.after),
          }))
        : isPayment
          ? Object.entries(log.changes)
              .filter(([field]) => field !== 'currency')
              .map(([field, c]) => ({
                field,
                before: display(field, c.before),
                after: display(field, c.after),
              }))
          : moved
            ? [
                {
                  field: 'statusId',
                  before: String(log.changes.name?.before ?? statusName(log.entityId)),
                  after: names.after ?? statusName(log.metadata.movedToStatusId),
                },
              ]
            : [];

    return {
      id: String(log._id),
      action: moved
        ? 'project.status_removed'
        : converted
          ? 'project.converted_from_prospect'
          : log.action,
      actorName: userNames.get(String(log.actorId)) ?? 'Sistem',
      createdAt: log.createdAt,
      changes,
    };
  });

  return { activities, total, page, limit };
}