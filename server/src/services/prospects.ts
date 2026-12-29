import mongoose, { type ClientSession, type Types } from 'mongoose';

import { Category } from '../models/category.js';
import { Membership, type Role } from '../models/membership.js';
import { Prospect, type ProspectFields } from '../models/prospect.js';
import { Stage } from '../models/stage.js';
import type {
  CreateProspectBody,
  ListProspectsQuery,
  UpdateProspectBody,
} from '../schemas/prospect.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { resolveDefaultCategoryId } from './categories.js';
import { notifyUser } from './notifications.js';
import { lockWorkspace } from './workspace-lock.js';

const AUDIT_FIELDS = [
  'name',
  'company',
  'email',
  'phone',
  'stageId',
  'categoryId',
  'value',
  'currency',
  'ownerId',
  'nextFollowUpAt',
] as const;

type ProspectRecord = ProspectFields & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

interface Actor {
  workspaceId: string;
  actorId: string;
}

const toPublicProspect = (p: ProspectRecord) => ({
  id: p._id.toString(),
  name: p.name,
  company: p.company,
  email: p.email,
  phone: p.phone,
  stageId: p.stageId.toString(),
  categoryId: p.categoryId?.toString() ?? null,
  value: p.value,
  currency: p.currency,
  ownerId: p.ownerId?.toString() ?? null,
  nextFollowUpAt: p.nextFollowUpAt,
  version: p.version,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findActive(
  workspaceId: string,
  prospectId: string,
  session: ClientSession | null = null,
): Promise<ProspectRecord> {
  if (!/^[a-f0-9]{24}$/i.test(prospectId)) throw notFound();

  const prospect = await Prospect.findOne({
    _id: prospectId,
    workspaceId,
    deletedAt: null,
  })
    .session(session)
    .lean<ProspectRecord>();

  if (!prospect) throw notFound();
  return prospect;
}

export async function listProspects(workspaceId: string, query: ListProspectsQuery) {
  const { q, stageId, categoryId, ownerId, sort, page, limit } = query;
  const match = q
    ? mongoose.trusted({ $regex: escapeRegex(q), $options: 'i' })
    : undefined;

  const filter = {
    workspaceId,
    deletedAt: null,
    ...(stageId && { stageId }),
    ...(categoryId && { categoryId }),
    ...(ownerId && { ownerId }),
    ...(match && {
      $or: [{ name: match }, { company: match }, { email: match }, { phone: match }],
    }),
  };

  const skip = (page - 1) * limit;
  const fetch = (where: typeof filter & Record<string, unknown>, order: Record<string, 1 | -1>, offset: number, size: number) =>
    Prospect.find(where).sort(order).skip(offset).limit(size).lean<ProspectRecord[]>();

  const load = async () => {
    if (sort === 'name') {
      // Collation: huruf besar dan kecil diurutkan setara.
      return fetch(filter, { name: 1, _id: 1 }, skip, limit).collation({ locale: 'id', strength: 2 });
    }
    if (sort === 'value') return fetch(filter, { value: -1, _id: -1 }, skip, limit);
    if (sort !== 'followup') return fetch(filter, { updatedAt: -1, _id: -1 }, skip, limit);

    // MongoDB menaruh null paling awal, jadi yang tanpa jadwal diambil terpisah.
    const scheduled = { ...filter, nextFollowUpAt: mongoose.trusted({ $ne: null }) };
    const count = await Prospect.countDocuments(scheduled);
    const first = skip < count ? await fetch(scheduled, { nextFollowUpAt: 1, _id: 1 }, skip, limit) : [];
    if (first.length === limit) return first;

    const rest = await fetch(
      { ...filter, nextFollowUpAt: null },
      { updatedAt: -1, _id: -1 },
      Math.max(0, skip - count),
      limit - first.length,
    );
    return [...first, ...rest];
  };

  const [items, total] = await Promise.all([load(), Prospect.countDocuments(filter)]);

  return { prospects: items.map(toPublicProspect), total, page, limit };
}

export async function getProspect(workspaceId: string, prospectId: string) {
  return toPublicProspect(await findActive(workspaceId, prospectId));
}

// Satu transaksi per perubahan; membership dibaca ulang di dalam kunci.
async function mutate<T>(
  { workspaceId, actorId }: Actor,
  work: (session: ClientSession, role: Role) => Promise<T>,
): Promise<T> {
  let result!: T;

  await mongoose.connection.transaction(async (session) => {
    await lockWorkspace(workspaceId, session);

    const actor = await Membership.findOne({ workspaceId, userId: actorId }).session(session);
    if (!actor) throw notFound();

    result = await work(session, actor.role);
  });

  return result;
}

// Referensi dari client harus milik workspace yang sama.
async function assertReferences(
  workspaceId: string,
  {
    stageId,
    categoryId,
    ownerId,
  }: {
    stageId?: string | undefined;
    categoryId?: string | undefined;
    ownerId?: string | null | undefined;
  },
  session: ClientSession,
): Promise<void> {
  if (stageId && !(await Stage.exists({ _id: stageId, workspaceId }).session(session))) {
    throw new AppError(400, 'INVALID_STAGE', 'Tahap tidak valid');
  }
  if (
    categoryId &&
    !(await Category.exists({ _id: categoryId, workspaceId, scope: 'prospect' }).session(session))
  ) {
    throw new AppError(400, 'INVALID_CATEGORY', 'Kategori prospek tidak valid');
  }
  if (ownerId && !(await Membership.exists({ workspaceId, userId: ownerId }).session(session))) {
    throw new AppError(400, 'INVALID_OWNER', 'Penanggung jawab harus anggota workspace');
  }
}

export function createProspect(input: Actor & { data: CreateProspectBody }) {
  const { workspaceId, actorId, data } = input;

  return mutate(input, async (session) => {
    await assertReferences(workspaceId, data, session);

    let stageId = data.stageId;
    if (!stageId) {
      const first = await Stage.findOne({ workspaceId, type: 'open' })
        .sort({ position: 1 })
        .session(session);
      if (!first) {
        throw new AppError(409, 'PIPELINE_MISSING', 'Pipeline belum disiapkan');
      }
      stageId = first.id as string;
    }

    const categoryId =
      data.categoryId ?? (await resolveDefaultCategoryId(workspaceId, 'prospect', session));

    const id = new mongoose.Types.ObjectId();
    await Prospect.create(
      [
        {
          ...data,
          _id: id,
          workspaceId,
          stageId,
          categoryId,
          ownerId: data.ownerId === undefined ? actorId : data.ownerId,
          createdBy: actorId,
        },
      ],
      { session },
    );

    const created = await findActive(workspaceId, id.toString(), session);
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'prospect.created',
        entityType: 'prospect',
        entityId: id,
        changes: diffChanges(null, created, AUDIT_FIELDS),
      },
      session,
    );

    await notifyUser(
      {
        workspaceId,
        recipientId: created.ownerId,
        actorId,
        type: 'prospect.assigned',
        title: `Prospek ditugaskan: ${created.name}`,
        body: created.company
          ? `Anda ditugaskan sebagai penanggung jawab prospek ${created.name} (${created.company}).`
          : `Anda ditugaskan sebagai penanggung jawab prospek ${created.name}.`,
        targetPath: `/prospects/${created._id.toString()}`,
      },
      session,
    );

    return toPublicProspect(created);
  });
}

export function updateProspect(
  input: Actor & { prospectId: string; data: UpdateProspectBody },
) {
  const { workspaceId, actorId, prospectId } = input;
  const { version, ...data } = input.data;

  return mutate(input, async (session) => {
    const before = await findActive(workspaceId, prospectId, session);

    if (before.version !== version) {
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        'Data sudah diubah pengguna lain. Muat ulang lalu coba lagi',
        { currentVersion: before.version },
      );
    }

    // Owner lama yang sudah dikeluarkan boleh tetap ada selama tidak diganti.
    await assertReferences(
      workspaceId,
      {
        stageId: data.stageId,
        categoryId: data.categoryId,
        ownerId: data.ownerId === before.ownerId?.toString() ? null : data.ownerId,
      },
      session,
    );

    const changes = diffChanges(before, { ...before, ...data } as ProspectRecord, AUDIT_FIELDS);
    if (Object.keys(changes).length === 0) return toPublicProspect(before);

    // Simpan nama tahap & kategori saat ini agar riwayat tidak berubah setelah rename.
    const metadata: Record<string, unknown> = {};
    if (changes.stageId) {
      const stages = await Stage.find({ workspaceId }).session(session).lean();
      const nameOf = (id: unknown) => stages.find((s) => String(s._id) === String(id))?.name;
      metadata.stageNames = { before: nameOf(before.stageId), after: nameOf(data.stageId) };
    }
    if (changes.categoryId) {
      const categories = await Category.find({ workspaceId, scope: 'prospect' })
        .session(session)
        .lean();
      const nameOf = (id: unknown) =>
        categories.find((c) => String(c._id) === String(id))?.name;
      metadata.categoryNames = {
        before: nameOf(before.categoryId),
        after: nameOf(data.categoryId),
      };
    }

    await Prospect.updateOne(
      { _id: before._id, workspaceId },
      { $set: data, $inc: { version: 1 } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'prospect.updated',
        entityType: 'prospect',
        entityId: before._id,
        changes,
        metadata,
      },
      session,
    );

    if (changes.ownerId && data.ownerId) {
      const nextName = data.name ?? before.name;
      await notifyUser(
        {
          workspaceId,
          recipientId: data.ownerId,
          actorId,
          type: 'prospect.assigned',
          title: `Prospek ditugaskan: ${nextName}`,
          body: `Anda ditugaskan sebagai penanggung jawab prospek ${nextName}.`,
          targetPath: `/prospects/${before._id.toString()}`,
        },
        session,
      );
    }

    return toPublicProspect(await findActive(workspaceId, prospectId, session));
  });
}

// Soft delete: data dan riwayatnya tetap tersimpan.
export function deleteProspect(input: Actor & { prospectId: string }) {
  const { workspaceId, actorId, prospectId } = input;

  return mutate(input, async (session, role) => {
    if (role === 'member') {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
    }

    const before = await findActive(workspaceId, prospectId, session);

    await Prospect.updateOne(
      { _id: before._id, workspaceId },
      { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'prospect.deleted',
        entityType: 'prospect',
        entityId: before._id,
        changes: diffChanges(before, null, AUDIT_FIELDS),
      },
      session,
    );
  });
}