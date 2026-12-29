import mongoose, { type ClientSession, type Types } from 'mongoose';

import { Category } from '../models/category.js';
import { Membership, type Role } from '../models/membership.js';
import { Project, type ProjectFields } from '../models/project.js';
import { ProjectStatus } from '../models/project-status.js';
import { Prospect, type ProspectFields } from '../models/prospect.js';
import { Stage } from '../models/stage.js';
import type {
  ConvertProspectBody,
  CreateProjectBody,
  ListProjectsQuery,
  UpdateProjectBody,
} from '../schemas/project.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { resolveDefaultCategoryId } from './categories.js';
import { notifyUser } from './notifications.js';
import { sumActiveProjectPayments } from './payments.js';
import { lockWorkspace } from './workspace-lock.js';

const AUDIT_FIELDS = [
  'name',
  'company',
  'description',
  'statusId',
  'categoryId',
  'category',
  'value',
  'currency',
  'ownerId',
  'prospectId',
] as const;

type ProjectRecord = ProjectFields & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

type ProspectRecord = ProspectFields & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

interface Actor {
  workspaceId: string;
  actorId: string;
}

const toPublicProject = (p: ProjectRecord) => ({
  id: p._id.toString(),
  name: p.name,
  company: p.company,
  description: p.description,
  statusId: p.statusId.toString(),
  categoryId: p.categoryId?.toString() ?? null,
  category: p.category,
  value: p.value,
  currency: p.currency,
  ownerId: p.ownerId?.toString() ?? null,
  prospectId: p.prospectId?.toString() ?? null,
  version: p.version,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

const proBonoValueInvalid = () =>
  new AppError(400, 'PRO_BONO_VALUE_INVALID', 'Proyek Pro Bono harus memiliki nilai Rp0');

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isDuplicateKeyError = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 11000;

async function findActive(
  workspaceId: string,
  projectId: string,
  session: ClientSession | null = null,
): Promise<ProjectRecord> {
  if (!/^[a-f0-9]{24}$/i.test(projectId)) throw notFound();

  const project = await Project.findOne({
    _id: projectId,
    workspaceId,
    deletedAt: null,
  })
    .session(session)
    .lean<ProjectRecord>();

  if (!project) throw notFound();
  return project;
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
    statusId,
    categoryId,
    ownerId,
  }: {
    statusId?: string | undefined;
    categoryId?: string | undefined;
    ownerId?: string | null | undefined;
  },
  session: ClientSession,
): Promise<void> {
  if (statusId && !(await ProjectStatus.exists({ _id: statusId, workspaceId }).session(session))) {
    throw new AppError(400, 'INVALID_PROJECT_STATUS', 'Status proyek tidak valid');
  }
  if (
    categoryId &&
    !(await Category.exists({ _id: categoryId, workspaceId, scope: 'project' }).session(session))
  ) {
    throw new AppError(400, 'INVALID_CATEGORY', 'Kategori proyek tidak valid');
  }
  if (ownerId && !(await Membership.exists({ workspaceId, userId: ownerId }).session(session))) {
    throw new AppError(400, 'INVALID_OWNER', 'Penanggung jawab harus anggota workspace');
  }
}

async function resolveDefaultStatusId(
  workspaceId: string,
  session: ClientSession,
): Promise<string> {
  const first = await ProjectStatus.findOne({ workspaceId, type: 'active' })
    .sort({ position: 1 })
    .session(session);

  if (!first) {
    throw new AppError(409, 'PROJECT_STATUS_MISSING', 'Status proyek belum disiapkan');
  }

  return first.id as string;
}

export async function listProjects(workspaceId: string, query: ListProjectsQuery) {
  const { q, statusId, categoryId, category, ownerId, prospectId, sort, page, limit } = query;
  const match = q
    ? mongoose.trusted({ $regex: escapeRegex(q), $options: 'i' })
    : undefined;

  const filter = {
    workspaceId,
    deletedAt: null,
    ...(statusId && { statusId }),
    ...(categoryId && { categoryId }),
    ...(category && { category }),
    ...(ownerId && { ownerId }),
    ...(prospectId && { prospectId }),
    ...(match && {
      $or: [{ name: match }, { company: match }, { description: match }],
    }),
  };

  const skip = (page - 1) * limit;
  const load = () => {
    if (sort === 'name') {
      // Collation: huruf besar dan kecil diurutkan setara.
      return Project.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .collation({ locale: 'id', strength: 2 })
        .lean<ProjectRecord[]>();
    }
    if (sort === 'value') {
      return Project.find(filter)
        .sort({ value: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean<ProjectRecord[]>();
    }
    return Project.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean<ProjectRecord[]>();
  };

  const [items, total] = await Promise.all([load(), Project.countDocuments(filter)]);

  return { projects: items.map(toPublicProject), total, page, limit };
}

export async function getProject(workspaceId: string, projectId: string) {
  return toPublicProject(await findActive(workspaceId, projectId));
}

export function createProject(input: Actor & { data: CreateProjectBody }) {
  const { workspaceId, actorId, data } = input;

  return mutate(input, async (session) => {
    await assertReferences(workspaceId, data, session);

    const category = data.category ?? 'regular';
    const value = data.value ?? 0;

    if (category === 'pro_bono' && value !== 0) {
      throw proBonoValueInvalid();
    }

    const statusId = data.statusId ?? (await resolveDefaultStatusId(workspaceId, session));
    const categoryId =
      data.categoryId ?? (await resolveDefaultCategoryId(workspaceId, 'project', session));
    const id = new mongoose.Types.ObjectId();

    await Project.create(
      [
        {
          ...data,
          _id: id,
          workspaceId,
          statusId,
          categoryId,
          prospectId: null,
          category,
          value,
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
        action: 'project.created',
        entityType: 'project',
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
        type: 'project.assigned',
        title: `Proyek ditugaskan: ${created.name}`,
        body: created.company
          ? `Anda ditugaskan sebagai penanggung jawab proyek ${created.name} (${created.company}).`
          : `Anda ditugaskan sebagai penanggung jawab proyek ${created.name}.`,
        targetPath: `/projects/${created._id.toString()}`,
      },
      session,
    );

    return toPublicProject(created);
  });
}

export function convertProspectToProject(
  input: Actor & { prospectId: string; data: ConvertProspectBody },
) {
  const { workspaceId, actorId, prospectId, data } = input;

  return mutate(input, async (session) => {
    if (!/^[a-f0-9]{24}$/i.test(prospectId)) throw notFound();

    const prospect = await Prospect.findOne({
      _id: prospectId,
      workspaceId,
      deletedAt: null,
    })
      .session(session)
      .lean<ProspectRecord>();

    if (!prospect) throw notFound();

    const stage = await Stage.findOne({
      _id: prospect.stageId,
      workspaceId,
    })
      .session(session)
      .lean();

    if (!stage || stage.type !== 'won') {
      throw new AppError(
        409,
        'PROSPECT_NOT_WON',
        'Hanya prospek dengan tahap menang yang dapat dikonversi menjadi proyek',
      );
    }

    // Cek konversi ganda (termasuk proyek yang sudah di-soft-delete).
    const existing = await Project.findOne({
      workspaceId,
      prospectId: prospect._id,
    })
      .select('_id')
      .session(session)
      .lean();

    if (existing) {
      throw new AppError(
        409,
        'PROSPECT_ALREADY_CONVERTED',
        'Prospek ini sudah pernah dikonversi menjadi proyek',
        { projectId: existing._id.toString() },
      );
    }

    await assertReferences(workspaceId, data, session);

    const category = data.category ?? 'regular';
    if (category === 'pro_bono' && data.value !== undefined && data.value !== 0) {
      throw proBonoValueInvalid();
    }

    const value = category === 'pro_bono' ? 0 : (data.value ?? prospect.value);
    const statusId = data.statusId ?? (await resolveDefaultStatusId(workspaceId, session));

    let categoryId: Types.ObjectId | string;
    if (data.categoryId) {
      categoryId = data.categoryId;
    } else {
      let matchedProjectCategoryId: Types.ObjectId | null = null;
      if (prospect.categoryId) {
        const prospectCat = await Category.findOne({
          _id: prospect.categoryId,
          workspaceId,
          scope: 'prospect',
        })
          .select('nameKey')
          .session(session)
          .lean();
        if (prospectCat) {
          const sameNameProjectCat = await Category.findOne({
            workspaceId,
            scope: 'project',
            nameKey: prospectCat.nameKey,
          })
            .select('_id')
            .session(session)
            .lean();
          if (sameNameProjectCat) matchedProjectCategoryId = sameNameProjectCat._id;
        }
      }
      categoryId =
        matchedProjectCategoryId ??
        (await resolveDefaultCategoryId(workspaceId, 'project', session));
    }

    let ownerId: Types.ObjectId | string | null;
    if (data.ownerId !== undefined) {
      ownerId = data.ownerId;
    } else if (
      prospect.ownerId &&
      (await Membership.exists({ workspaceId, userId: prospect.ownerId }).session(session))
    ) {
      ownerId = prospect.ownerId;
    } else {
      ownerId = actorId;
    }

    const id = new mongoose.Types.ObjectId();

    try {
      await Project.create(
        [
          {
            _id: id,
            workspaceId,
            statusId,
            categoryId,
            prospectId: prospect._id,
            name: data.name ?? prospect.name,
            company: data.company ?? prospect.company,
            description: data.description ?? '',
            category,
            value,
            currency: prospect.currency,
            ownerId,
            createdBy: actorId,
          },
        ],
        { session },
      );
    } catch (error: unknown) {
      if (isDuplicateKeyError(error)) {
        throw new AppError(
          409,
          'PROSPECT_ALREADY_CONVERTED',
          'Prospek ini sudah pernah dikonversi menjadi proyek',
        );
      }
      throw error;
    }

    const created = await findActive(workspaceId, id.toString(), session);

    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'project.created',
        entityType: 'project',
        entityId: id,
        changes: diffChanges(null, created, AUDIT_FIELDS),
        metadata: {
          source: 'prospect_conversion',
          prospectId: prospect._id,
          prospectName: prospect.name,
        },
      },
      session,
    );

    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'prospect.converted',
        entityType: 'prospect',
        entityId: prospect._id,
        changes: {},
        metadata: {
          projectId: id,
          projectName: created.name,
        },
      },
      session,
    );

    await notifyUser(
      {
        workspaceId,
        recipientId: created.ownerId,
        actorId,
        type: 'project.assigned',
        title: `Proyek ditugaskan: ${created.name}`,
        body: created.company
          ? `Anda ditugaskan sebagai penanggung jawab proyek ${created.name} (${created.company}).`
          : `Anda ditugaskan sebagai penanggung jawab proyek ${created.name}.`,
        targetPath: `/projects/${created._id.toString()}`,
      },
      session,
    );

    return toPublicProject(created);
  });
}

export function updateProject(
  input: Actor & { projectId: string; data: UpdateProjectBody },
) {
  const { workspaceId, actorId, projectId } = input;
  const { version, ...data } = input.data;

  return mutate(input, async (session) => {
    const before = await findActive(workspaceId, projectId, session);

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
        statusId: data.statusId,
        categoryId: data.categoryId,
        ownerId: data.ownerId === before.ownerId?.toString() ? null : data.ownerId,
      },
      session,
    );

    const nextCategory = data.category ?? before.category;
    const nextValue =
      data.value !== undefined
        ? data.value
        : data.category === 'pro_bono'
          ? 0
          : before.value;

    if (nextCategory === 'pro_bono' && nextValue !== 0) {
      throw proBonoValueInvalid();
    }

    // Jaga integritas terhadap pembayaran aktif yang sudah tercatat.
    if (data.category !== undefined || data.value !== undefined) {
      const totalPaid = await sumActiveProjectPayments(workspaceId, before._id, session);
      if (nextCategory === 'pro_bono' && totalPaid > 0) {
        throw new AppError(
          409,
          'PROJECT_HAS_PAYMENTS_PRO_BONO',
          'Proyek yang sudah memiliki pembayaran tidak dapat diubah menjadi Pro Bono',
          { totalPaid },
        );
      }
      if (nextValue < totalPaid) {
        throw new AppError(
          409,
          'PROJECT_VALUE_BELOW_PAID',
          'Nilai proyek tidak boleh lebih kecil dari total pembayaran yang sudah tercatat',
          { totalPaid },
        );
      }
    }

    const patch =
      data.category === 'pro_bono' && data.value === undefined
        ? { ...data, value: 0 }
        : data;

    const changes = diffChanges(before, { ...before, ...patch } as ProjectRecord, AUDIT_FIELDS);
    if (Object.keys(changes).length === 0) return toPublicProject(before);

    // Simpan nama status & kategori saat ini agar riwayat tidak berubah setelah rename.
    const metadata: Record<string, unknown> = {};
    if (changes.statusId) {
      const statuses = await ProjectStatus.find({ workspaceId }).session(session).lean();
      const nameOf = (id: unknown) => statuses.find((s) => String(s._id) === String(id))?.name;
      metadata.statusNames = { before: nameOf(before.statusId), after: nameOf(patch.statusId) };
    }
    if (changes.categoryId) {
      const categories = await Category.find({ workspaceId, scope: 'project' })
        .session(session)
        .lean();
      const nameOf = (id: unknown) =>
        categories.find((c) => String(c._id) === String(id))?.name;
      metadata.categoryNames = {
        before: nameOf(before.categoryId),
        after: nameOf(patch.categoryId),
      };
    }

    await Project.updateOne(
      { _id: before._id, workspaceId },
      { $set: patch, $inc: { version: 1 } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'project.updated',
        entityType: 'project',
        entityId: before._id,
        changes,
        metadata,
      },
      session,
    );

    if (changes.ownerId && patch.ownerId) {
      const nextName = patch.name ?? before.name;
      await notifyUser(
        {
          workspaceId,
          recipientId: patch.ownerId,
          actorId,
          type: 'project.assigned',
          title: `Proyek ditugaskan: ${nextName}`,
          body: `Anda ditugaskan sebagai penanggung jawab proyek ${nextName}.`,
          targetPath: `/projects/${before._id.toString()}`,
        },
        session,
      );
    }

    return toPublicProject(await findActive(workspaceId, projectId, session));
  });
}

// Soft delete: data dan riwayatnya tetap tersimpan.
export function deleteProject(input: Actor & { projectId: string }) {
  const { workspaceId, actorId, projectId } = input;

  return mutate(input, async (session, role) => {
    if (role === 'member') {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
    }

    const before = await findActive(workspaceId, projectId, session);

    await Project.updateOne(
      { _id: before._id, workspaceId },
      { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'project.deleted',
        entityType: 'project',
        entityId: before._id,
        changes: diffChanges(before, null, AUDIT_FIELDS),
      },
      session,
    );
  });
}