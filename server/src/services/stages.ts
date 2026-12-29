import mongoose, { type ClientSession, type Types } from 'mongoose';

import { Membership } from '../models/membership.js';
import { Prospect } from '../models/prospect.js';
import { Stage, type StageFields, type StageType } from '../models/stage.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { assertCanAddCustomStage } from './entitlements.js';
import { lockWorkspace } from './workspace-lock.js';

export const MAX_STAGES = 30;

export const DEFAULT_STAGES: ReadonlyArray<{ name: string; type: StageType }> = [
  { name: 'New Lead', type: 'open' },
  { name: 'Contacted', type: 'open' },
  { name: 'Interested', type: 'open' },
  { name: 'Meeting', type: 'open' },
  { name: 'Proposal', type: 'open' },
  { name: 'Won', type: 'won' },
  { name: 'Lost', type: 'lost' },
];

const AUDIT_FIELDS = ['name', 'type', 'position'] as const;

type StageRecord = StageFields & { _id: Types.ObjectId };

interface Actor {
  workspaceId: string;
  actorId: string;
}

const toNameKey = (name: string): string =>
  name.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();

const toPublicStage = (stage: StageRecord) => ({
  id: stage._id.toString(),
  name: stage.name,
  type: stage.type,
  position: stage.position,
});

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
const duplicateName = () =>
  new AppError(409, 'STAGE_NAME_TAKEN', 'Nama tahap sudah dipakai');

const findStages = (workspaceId: string, session: ClientSession | null = null) =>
  Stage.find({ workspaceId }).sort({ position: 1 }).session(session);

export async function listStages(workspaceId: string) {
  return (await findStages(workspaceId)).map(toPublicStage);
}

// Semua perubahan pipeline: satu transaksi, workspace dikunci, role dicek
// ulang di dalam kunci (bisa berubah setelah middleware requireRole).
async function mutatePipeline<T>(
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
    await Stage.updateOne(
      { _id, workspaceId },
      { $set: { position: -(index + 1) } },
      { session },
    );
  }

  for (const [index, _id] of ids.entries()) {
    await Stage.updateOne(
      { _id, workspaceId },
      { $set: { position: index } },
      { session },
    );
  }
}

// Idempoten: tidak melakukan apa pun jika workspace sudah punya stage.
// Pemanggil menyediakan transaksi.
export async function initializeDefaultStages(input: {
  workspaceId: Types.ObjectId;
  actorId: Types.ObjectId | string | null;
  source: 'workspace_created' | 'backfill';
  session: ClientSession;
}): Promise<boolean> {
  const { workspaceId, actorId, source, session } = input;

  if (await Stage.exists({ workspaceId }).session(session)) return false;

  const stages = DEFAULT_STAGES.map((stage, position) => ({
    ...stage,
    _id: new mongoose.Types.ObjectId(),
    workspaceId,
    nameKey: toNameKey(stage.name),
    position,
    isDefault: true,
  }));

  await Stage.insertMany(stages, { session });
  await recordAudit(
    {
      workspaceId,
      actorId,
      action: 'stage.defaults_initialized',
      entityType: 'workspace',
      entityId: workspaceId,
      metadata: { source, stages: stages.map(toPublicStage) },
    },
    session,
  );

  return true;
}

export function createStage(input: Actor & { name: string; type: StageType }) {
  const { workspaceId, actorId, name, type } = input;

  return mutatePipeline(input, async (session) => {
    const stages = await findStages(workspaceId, session);
    const nameKey = toNameKey(name);

    if (stages.some((s) => s.nameKey === nameKey)) throw duplicateName();
    if (stages.length >= MAX_STAGES) {
      throw new AppError(409, 'STAGE_LIMIT', `Maksimal ${MAX_STAGES} tahap`);
    }

    const customCount = stages.filter((s) => !s.isDefault).length;
    await assertCanAddCustomStage(workspaceId, customCount, session);

    const stage: StageRecord = {
      _id: new mongoose.Types.ObjectId(),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      name,
      nameKey,
      type,
      position: stages.length,
      isDefault: false,
    };

    await Stage.create([stage], { session });
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'stage.created',
        entityType: 'stage',
        entityId: stage._id,
        changes: diffChanges(null, stage, AUDIT_FIELDS),
      },
      session,
    );

    return toPublicStage(stage);
  });
}

export function renameStage(input: Actor & { stageId: string; name: string }) {
  const { workspaceId, actorId, stageId, name } = input;

  return mutatePipeline(input, async (session) => {
    const stages = await findStages(workspaceId, session);
    const stage = stages.find((s) => s.id === stageId);
    if (!stage) throw notFound();

    const nameKey = toNameKey(name);
    if (stages.some((s) => s.id !== stageId && s.nameKey === nameKey)) {
      throw duplicateName();
    }

    const before = toPublicStage(stage);
    const after = { ...before, name };
    const changes = diffChanges(before, after, AUDIT_FIELDS);
    if (Object.keys(changes).length === 0) return before;

    await Stage.updateOne(
      { _id: stage._id, workspaceId },
      { $set: { name, nameKey } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'stage.updated',
        entityType: 'stage',
        entityId: stage._id,
        changes,
      },
      session,
    );

    return after;
  });
}

export function reorderStages(input: Actor & { stageIds: string[] }) {
  const { workspaceId, actorId, stageIds } = input;

  return mutatePipeline(input, async (session) => {
    const stages = await findStages(workspaceId, session);
    const byId = new Map(stages.map((s) => [s.id as string, s]));
    const ordered = stageIds.flatMap((id) => byId.get(id) ?? []);

    // Daftar harus memuat setiap stage tepat satu kali.
    if (
      stageIds.length !== stages.length ||
      ordered.length !== stages.length ||
      new Set(stageIds).size !== stageIds.length
    ) {
      throw new AppError(
        409,
        'STAGE_ORDER_MISMATCH',
        'Daftar tahap tidak sesuai. Muat ulang lalu coba lagi',
      );
    }

    const before = stages.map((s) => s.id as string);

    if (before.join() !== stageIds.join()) {
      await renumber(workspaceId, ordered.map((s) => s._id), session);
      await recordAudit(
        {
          workspaceId,
          actorId,
          action: 'stage.reordered',
          entityType: 'workspace',
          entityId: workspaceId,
          changes: { order: { before, after: stageIds } },
        },
        session,
      );
    }

    return (await findStages(workspaceId, session)).map(toPublicStage);
  });
}

export function deleteStage(
  input: Actor & { stageId: string; moveTo?: string | undefined },
) {
  const { workspaceId, actorId, stageId, moveTo } = input;

  return mutatePipeline(input, async (session) => {
    const stages = await findStages(workspaceId, session);
    const stage = stages.find((s) => s.id === stageId);
    if (!stage) throw notFound();

    if (stages.filter((s) => s.type === stage.type).length === 1) {
      throw new AppError(
        409,
        'LAST_STAGE_OF_TYPE',
        'Pipeline harus punya minimal satu tahap open, won, dan lost',
      );
    }

    const target = stages.find((s) => s.id === moveTo);
    if (moveTo !== undefined && (!target || moveTo === stageId)) {
      throw new AppError(400, 'INVALID_TARGET_STAGE', 'Tahap tujuan tidak valid');
    }

    // Prospek terhapus (soft delete) ikut dipindahkan agar tidak menggantung.
    const used = await Prospect.find({ workspaceId, stageId: stage._id })
      .select('_id deletedAt')
      .session(session);
    const activeCount = used.filter((p) => !p.deletedAt).length;

    if (activeCount > 0 && !target) {
      throw new AppError(
        409,
        'STAGE_IN_USE',
        'Tahap masih dipakai. Pilih tahap tujuan',
        { prospectCount: activeCount },
      );
    }

    // Jika hanya dipakai prospek terhapus, pakai tahap lain setipe.
    const destination =
      target ?? stages.find((s) => s.id !== stageId && s.type === stage.type)!;

    if (used.length > 0) {
      await Prospect.updateMany(
        { workspaceId, stageId: stage._id },
        { $set: { stageId: destination._id }, $inc: { version: 1 } },
        { session },
      );
    }

    await Stage.deleteOne({ _id: stage._id, workspaceId }, { session });
    await renumber(
      workspaceId,
      stages.filter((s) => s.id !== stageId).map((s) => s._id),
      session,
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'stage.deleted',
        entityType: 'stage',
        entityId: stage._id,
        changes: diffChanges(toPublicStage(stage), null, AUDIT_FIELDS),
        metadata:
          used.length > 0
            ? {
                movedToStageId: destination._id,
                stageNames: { before: stage.name, after: destination.name },
                movedProspectIds: used.map((p) => p._id),
              }
            : {},
      },
      session,
    );
  });
}
