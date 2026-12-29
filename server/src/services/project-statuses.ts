import mongoose, { type ClientSession, type Types } from 'mongoose';

import { Membership } from '../models/membership.js';
import { Project } from '../models/project.js';
import {
  ProjectStatus,
  type ProjectStatusFields,
  type ProjectStatusType,
} from '../models/project-status.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { assertCanAddCustomProjectStatus } from './entitlements.js';
import { lockWorkspace } from './workspace-lock.js';

export const MAX_PROJECT_STATUSES = 30;

export const DEFAULT_PROJECT_STATUSES: ReadonlyArray<{
  name: string;
  type: ProjectStatusType;
}> = [
  { name: 'Planning', type: 'active' },
  { name: 'In Progress', type: 'active' },
  { name: 'Review', type: 'active' },
  { name: 'Completed', type: 'completed' },
  { name: 'Cancelled', type: 'cancelled' },
];

const AUDIT_FIELDS = ['name', 'type', 'position'] as const;

type ProjectStatusRecord = ProjectStatusFields & { _id: Types.ObjectId };

interface Actor {
  workspaceId: string;
  actorId: string;
}

const toNameKey = (name: string): string =>
  name.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();

const toPublicStatus = (status: ProjectStatusRecord) => ({
  id: status._id.toString(),
  name: status.name,
  type: status.type,
  position: status.position,
});

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
const duplicateName = () =>
  new AppError(409, 'PROJECT_STATUS_NAME_TAKEN', 'Nama status proyek sudah dipakai');

const findStatuses = (workspaceId: string, session: ClientSession | null = null) =>
  ProjectStatus.find({ workspaceId }).sort({ position: 1 }).session(session);

export async function listProjectStatuses(workspaceId: string) {
  return (await findStatuses(workspaceId)).map(toPublicStatus);
}

// Semua perubahan status proyek: satu transaksi, workspace dikunci, role dicek
// ulang di dalam kunci (bisa berubah setelah middleware requireRole).
async function mutateStatuses<T>(
  { workspaceId, actorId }: Actor,
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  let result!: T;

  await mongoose.connection.transaction(async (session) => {
    await lockWorkspace(workspaceId, session);

    const actor = await Membership.findOne({
      workspaceId,
      userId: actorId,
    }).session(session);
    if (!actor) throw notFound();
    if (actor.role === 'member') {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
    }

    result = await work(session);
  });

  return result;
}

// Dua tahap (posisi negatif dulu) agar unique index posisi tidak bentrok.
async function renumber(
  workspaceId: string,
  ids: readonly Types.ObjectId[],
  session: ClientSession,
): Promise<void> {
  for (const [index, _id] of ids.entries()) {
    await ProjectStatus.updateOne(
      { _id, workspaceId },
      { $set: { position: -(index + 1) } },
      { session },
    );
  }

  for (const [index, _id] of ids.entries()) {
    await ProjectStatus.updateOne(
      { _id, workspaceId },
      { $set: { position: index } },
      { session },
    );
  }
}

// Idempoten: tidak melakukan apa pun jika workspace sudah punya status proyek.
// Pemanggil menyediakan transaksi.
export async function initializeDefaultProjectStatuses(input: {
  workspaceId: Types.ObjectId;
  actorId: Types.ObjectId | string | null;
  source: 'workspace_created' | 'backfill';
  session: ClientSession;
}): Promise<boolean> {
  const { workspaceId, actorId, source, session } = input;

  if (await ProjectStatus.exists({ workspaceId }).session(session)) return false;

  const statuses = DEFAULT_PROJECT_STATUSES.map((status, position) => ({
    ...status,
    _id: new mongoose.Types.ObjectId(),
    workspaceId,
    nameKey: toNameKey(status.name),
    position,
    isDefault: true,
  }));

  await ProjectStatus.insertMany(statuses, { session });
  await recordAudit(
    {
      workspaceId,
      actorId,
      action: 'project_status.defaults_initialized',
      entityType: 'workspace',
      entityId: workspaceId,
      metadata: { source, statuses: statuses.map(toPublicStatus) },
    },
    session,
  );

  return true;
}

export function createProjectStatus(
  input: Actor & { name: string; type: ProjectStatusType },
) {
  const { workspaceId, actorId, name, type } = input;

  return mutateStatuses(input, async (session) => {
    const statuses = await findStatuses(workspaceId, session);
    const nameKey = toNameKey(name);

    if (statuses.some((s) => s.nameKey === nameKey)) throw duplicateName();
    if (statuses.length >= MAX_PROJECT_STATUSES) {
      throw new AppError(
        409,
        'PROJECT_STATUS_LIMIT',
        `Maksimal ${MAX_PROJECT_STATUSES} status proyek`,
      );
    }

    const customCount = statuses.filter((s) => !s.isDefault).length;
    await assertCanAddCustomProjectStatus(workspaceId, customCount, session);

    const status: ProjectStatusRecord = {
      _id: new mongoose.Types.ObjectId(),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      name,
      nameKey,
      type,
      position: statuses.length,
      isDefault: false,
    };

    await ProjectStatus.create([status], { session });
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'project_status.created',
        entityType: 'project_status',
        entityId: status._id,
        changes: diffChanges(null, status, AUDIT_FIELDS),
      },
      session,
    );

    return toPublicStatus(status);
  });
}

export function renameProjectStatus(
  input: Actor & { statusId: string; name: string },
) {
  const { workspaceId, actorId, statusId, name } = input;

  return mutateStatuses(input, async (session) => {
    const statuses = await findStatuses(workspaceId, session);
    const status = statuses.find((s) => s.id === statusId);
    if (!status) throw notFound();

    const nameKey = toNameKey(name);
    if (statuses.some((s) => s.id !== statusId && s.nameKey === nameKey)) {
      throw duplicateName();
    }

    const before = toPublicStatus(status);
    const after = { ...before, name };
    const changes = diffChanges(before, after, AUDIT_FIELDS);
    if (Object.keys(changes).length === 0) return before;

    await ProjectStatus.updateOne(
      { _id: status._id, workspaceId },
      { $set: { name, nameKey } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'project_status.updated',
        entityType: 'project_status',
        entityId: status._id,
        changes,
      },
      session,
    );

    return after;
  });
}

export function reorderProjectStatuses(
  input: Actor & { statusIds: string[] },
) {
  const { workspaceId, actorId, statusIds } = input;

  return mutateStatuses(input, async (session) => {
    const statuses = await findStatuses(workspaceId, session);
    const byId = new Map(statuses.map((s) => [s.id as string, s]));
    const ordered = statusIds.flatMap((id) => byId.get(id) ?? []);

    // Daftar harus memuat setiap status tepat satu kali.
    if (
      statusIds.length !== statuses.length ||
      ordered.length !== statuses.length ||
      new Set(statusIds).size !== statusIds.length
    ) {
      throw new AppError(
        409,
        'PROJECT_STATUS_ORDER_MISMATCH',
        'Daftar status proyek tidak sesuai. Muat ulang lalu coba lagi',
      );
    }

    const before = statuses.map((s) => s.id as string);

    if (before.join() !== statusIds.join()) {
      await renumber(workspaceId, ordered.map((s) => s._id), session);
      await recordAudit(
        {
          workspaceId,
          actorId,
          action: 'project_status.reordered',
          entityType: 'workspace',
          entityId: workspaceId,
          changes: { order: { before, after: statusIds } },
        },
        session,
      );
    }

    return (await findStatuses(workspaceId, session)).map(toPublicStatus);
  });
}

export function deleteProjectStatus(
  input: Actor & { statusId: string; moveTo?: string | undefined },
) {
  const { workspaceId, actorId, statusId, moveTo } = input;

  return mutateStatuses(input, async (session) => {
    const statuses = await findStatuses(workspaceId, session);
    const status = statuses.find((s) => s.id === statusId);
    if (!status) throw notFound();

    if (statuses.filter((s) => s.type === status.type).length === 1) {
      throw new AppError(
        409,
        'LAST_PROJECT_STATUS_OF_TYPE',
        'Workspace harus punya minimal satu status active, completed, dan cancelled',
      );
    }

    const target = statuses.find((s) => s.id === moveTo);
    if (moveTo !== undefined && (!target || moveTo === statusId)) {
      throw new AppError(400, 'INVALID_TARGET_PROJECT_STATUS', 'Status tujuan tidak valid');
    }

    // Proyek terhapus (soft delete) ikut dipindahkan agar tidak menggantung.
    const used = await Project.find({ workspaceId, statusId: status._id })
      .select('_id deletedAt')
      .session(session);
    const activeCount = used.filter((p) => !p.deletedAt).length;

    if (activeCount > 0 && !target) {
      throw new AppError(
        409,
        'PROJECT_STATUS_IN_USE',
        'Status masih dipakai. Pilih status tujuan',
        { projectCount: activeCount },
      );
    }

    // Jika hanya dipakai proyek terhapus, pakai status lain setipe.
    const destination =
      target ?? statuses.find((s) => s.id !== statusId && s.type === status.type)!;

    if (used.length > 0) {
      await Project.updateMany(
        { workspaceId, statusId: status._id },
        { $set: { statusId: destination._id }, $inc: { version: 1 } },
        { session },
      );
    }

    await ProjectStatus.deleteOne({ _id: status._id, workspaceId }, { session });
    await renumber(
      workspaceId,
      statuses.filter((s) => s.id !== statusId).map((s) => s._id),
      session,
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'project_status.deleted',
        entityType: 'project_status',
        entityId: status._id,
        changes: diffChanges(toPublicStatus(status), null, AUDIT_FIELDS),
        metadata:
          used.length > 0
            ? {
                movedToStatusId: destination._id,
                statusNames: { before: status.name, after: destination.name },
                movedProjectIds: used.map((p) => p._id),
              }
            : {},
      },
      session,
    );
  });
}