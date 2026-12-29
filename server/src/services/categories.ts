import mongoose, { type ClientSession, type Types } from 'mongoose';

import {
  Category,
  CATEGORY_SCOPES,
  type CategoryFields,
  type CategoryScope,
} from '../models/category.js';
import { Membership } from '../models/membership.js';
import { Project } from '../models/project.js';
import { Prospect } from '../models/prospect.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { assertCanAddCustomCategory } from './entitlements.js';
import { lockWorkspace } from './workspace-lock.js';

export const MAX_CATEGORIES_PER_SCOPE = 50;

export const DEFAULT_PROSPECT_CATEGORIES: readonly string[] = [
  'General',
  'SaaS Service',
  'Website Development',
  'E-commerce Development',
  'Mobile Application',
  'Software Development',
  'UI/UX Design',
  'Graphic Design',
  'Branding & Identity',
  'Digital Marketing',
  'SEO Services',
  'Social Media Management',
  'Content Creation',
  'Video Production',
  'Accounting Services',
  'Tax & Financial Consulting',
  'Business Consulting',
  'IT Infrastructure',
  'Cloud Services',
  'Business Automation',
  'Maintenance & Technical Support',
  'Other Services',
];

export const DEFAULT_PROJECT_CATEGORIES: readonly string[] = [
  'General',
  'Website Development',
  'E-commerce Development',
  'SaaS Development',
  'Mobile Application Development',
  'Custom Software Development',
  'UI/UX Design',
  'Graphic Design',
  'Branding & Identity',
  'Digital Marketing',
  'SEO Optimization',
  'Social Media Management',
  'Content Production',
  'Video Production',
  'Accounting & Bookkeeping',
  'Tax & Financial Services',
  'Business Consulting',
  'IT Infrastructure',
  'Cloud Implementation',
  'Business Process Automation',
  'Maintenance & Support',
  'Other Projects',
];

const DEFAULTS_BY_SCOPE: Record<CategoryScope, readonly string[]> = {
  prospect: DEFAULT_PROSPECT_CATEGORIES,
  project: DEFAULT_PROJECT_CATEGORIES,
};

const AUDIT_FIELDS = ['scope', 'name', 'position'] as const;

type CategoryRecord = CategoryFields & { _id: Types.ObjectId };

interface Actor {
  workspaceId: string;
  actorId: string;
}

export const toCategoryNameKey = (name: string): string =>
  name.normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();

const toPublicCategory = (category: CategoryRecord) => ({
  id: category._id.toString(),
  scope: category.scope,
  name: category.name,
  position: category.position,
});

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
const duplicateName = () =>
  new AppError(409, 'CATEGORY_NAME_TAKEN', 'Nama kategori sudah dipakai');

const findCategories = (
  workspaceId: string | Types.ObjectId,
  scope: CategoryScope,
  session: ClientSession | null = null,
) => Category.find({ workspaceId, scope }).sort({ position: 1 }).session(session);

export async function listCategories(
  workspaceId: string,
  scope?: CategoryScope | undefined,
) {
  const filter = scope ? { workspaceId, scope } : { workspaceId };
  const items = await Category.find(filter)
    .sort({ scope: 1, position: 1 })
    .lean<CategoryRecord[]>();
  return items.map(toPublicCategory);
}

// Cari kategori default ('General', atau kategori pertama berdasarkan urutan) untuk scope tertentu.
export async function resolveDefaultCategoryId(
  workspaceId: string | Types.ObjectId,
  scope: CategoryScope,
  session: ClientSession,
): Promise<Types.ObjectId> {
  const general = await Category.findOne({
    workspaceId,
    scope,
    nameKey: 'general',
  })
    .select('_id')
    .session(session)
    .lean();

  if (general) return general._id;

  const first = await Category.findOne({ workspaceId, scope })
    .sort({ position: 1 })
    .select('_id')
    .session(session)
    .lean();

  if (!first) {
    throw new AppError(409, 'CATEGORIES_MISSING', 'Kategori workspace belum disiapkan');
  }

  return first._id;
}

async function mutateCategories<T>(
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
  scope: CategoryScope,
  ids: readonly Types.ObjectId[],
  session: ClientSession,
): Promise<void> {
  for (const [index, _id] of ids.entries()) {
    await Category.updateOne(
      { _id, workspaceId, scope },
      { $set: { position: -(index + 1) } },
      { session },
    );
  }

  for (const [index, _id] of ids.entries()) {
    await Category.updateOne(
      { _id, workspaceId, scope },
      { $set: { position: index } },
      { session },
    );
  }
}

// Idempoten per scope: hanya mengisi scope yang belum punya kategori.
// Pemanggil menyediakan transaksi.
export async function initializeDefaultCategories(input: {
  workspaceId: Types.ObjectId;
  actorId: Types.ObjectId | string | null;
  source: 'workspace_created' | 'backfill';
  session: ClientSession;
}): Promise<boolean> {
  const { workspaceId, actorId, source, session } = input;
  let initializedAny = false;

  for (const scope of CATEGORY_SCOPES) {
    if (await Category.exists({ workspaceId, scope }).session(session)) continue;

    const docs = DEFAULTS_BY_SCOPE[scope].map((name, position) => ({
      _id: new mongoose.Types.ObjectId(),
      workspaceId,
      scope,
      name,
      nameKey: toCategoryNameKey(name),
      position,
      isDefault: true,
    }));

    await Category.insertMany(docs, { session });
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'category.defaults_initialized',
        entityType: 'workspace',
        entityId: workspaceId,
        metadata: { source, scope, count: docs.length },
      },
      session,
    );
    initializedAny = true;
  }

  return initializedAny;
}

export function createCategory(
  input: Actor & { scope: CategoryScope; name: string },
) {
  const { workspaceId, actorId, scope, name } = input;

  return mutateCategories(input, async (session) => {
    const categories = await findCategories(workspaceId, scope, session);
    const nameKey = toCategoryNameKey(name);

    if (categories.some((c) => c.nameKey === nameKey)) throw duplicateName();
    if (categories.length >= MAX_CATEGORIES_PER_SCOPE) {
      throw new AppError(
        409,
        'CATEGORY_LIMIT',
        `Maksimal ${MAX_CATEGORIES_PER_SCOPE} kategori per jenis`,
      );
    }

    const customCount = categories.filter((c) => !c.isDefault).length;
    await assertCanAddCustomCategory(workspaceId, scope, customCount, session);

    const category: CategoryRecord = {
      _id: new mongoose.Types.ObjectId(),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      scope,
      name,
      nameKey,
      position: categories.length,
      isDefault: false,
    };

    await Category.create([category], { session });
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'category.created',
        entityType: 'category',
        entityId: category._id,
        changes: diffChanges(null, category, AUDIT_FIELDS),
      },
      session,
    );

    return toPublicCategory(category);
  });
}

export function renameCategory(
  input: Actor & { categoryId: string; name: string },
) {
  const { workspaceId, actorId, categoryId, name } = input;

  return mutateCategories(input, async (session) => {
    if (!/^[a-f0-9]{24}$/i.test(categoryId)) throw notFound();

    const current = await Category.findOne({ _id: categoryId, workspaceId }).session(session);
    if (!current) throw notFound();

    const categories = await findCategories(workspaceId, current.scope, session);
    const nameKey = toCategoryNameKey(name);

    if (categories.some((c) => c.id !== categoryId && c.nameKey === nameKey)) {
      throw duplicateName();
    }

    const before = toPublicCategory(current);
    const after = { ...before, name };
    const changes = diffChanges(before, after, AUDIT_FIELDS);
    if (Object.keys(changes).length === 0) return before;

    await Category.updateOne(
      { _id: current._id, workspaceId },
      { $set: { name, nameKey } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'category.updated',
        entityType: 'category',
        entityId: current._id,
        changes,
      },
      session,
    );

    return after;
  });
}

export function reorderCategories(
  input: Actor & { scope: CategoryScope; categoryIds: string[] },
) {
  const { workspaceId, actorId, scope, categoryIds } = input;

  return mutateCategories(input, async (session) => {
    const categories = await findCategories(workspaceId, scope, session);
    const byId = new Map(categories.map((c) => [c.id as string, c]));
    const ordered = categoryIds.flatMap((id) => byId.get(id) ?? []);

    if (
      categoryIds.length !== categories.length ||
      ordered.length !== categories.length ||
      new Set(categoryIds).size !== categoryIds.length
    ) {
      throw new AppError(
        409,
        'CATEGORY_ORDER_MISMATCH',
        'Daftar kategori tidak sesuai. Muat ulang lalu coba lagi',
      );
    }

    const before = categories.map((c) => c.id as string);

    if (before.join() !== categoryIds.join()) {
      await renumber(
        workspaceId,
        scope,
        ordered.map((c) => c._id),
        session,
      );
      await recordAudit(
        {
          workspaceId,
          actorId,
          action: 'category.reordered',
          entityType: 'workspace',
          entityId: workspaceId,
          changes: { order: { before, after: categoryIds } },
          metadata: { scope },
        },
        session,
      );
    }

    return (await findCategories(workspaceId, scope, session)).map(toPublicCategory);
  });
}

export function deleteCategory(
  input: Actor & { categoryId: string; moveTo?: string | undefined },
) {
  const { workspaceId, actorId, categoryId, moveTo } = input;

  return mutateCategories(input, async (session) => {
    if (!/^[a-f0-9]{24}$/i.test(categoryId)) throw notFound();

    const current = await Category.findOne({ _id: categoryId, workspaceId }).session(session);
    if (!current) throw notFound();

    const categories = await findCategories(workspaceId, current.scope, session);
    if (categories.length <= 1) {
      throw new AppError(
        409,
        'LAST_CATEGORY',
        'Workspace harus punya minimal satu kategori untuk setiap jenis',
      );
    }

    const target = categories.find((c) => c.id === moveTo);
    if (moveTo !== undefined && (!target || moveTo === categoryId)) {
      throw new AppError(400, 'INVALID_TARGET_CATEGORY', 'Kategori tujuan tidak valid');
    }

    const used =
      current.scope === 'prospect'
        ? await Prospect.find({ workspaceId, categoryId: current._id })
            .select('_id deletedAt')
            .session(session)
        : await Project.find({ workspaceId, categoryId: current._id })
            .select('_id deletedAt')
            .session(session);

    const activeCount = used.filter((item) => !item.deletedAt).length;

    if (activeCount > 0 && !target) {
      throw new AppError(
        409,
        'CATEGORY_IN_USE',
        'Kategori masih dipakai. Pilih kategori tujuan',
        { count: activeCount, scope: current.scope },
      );
    }

    const destination =
      target ??
      categories.find((c) => c.id !== categoryId && c.nameKey === 'general') ??
      categories.find((c) => c.id !== categoryId)!;

    if (used.length > 0) {
      if (current.scope === 'prospect') {
        await Prospect.updateMany(
          { workspaceId, categoryId: current._id },
          { $set: { categoryId: destination._id }, $inc: { version: 1 } },
          { session },
        );
      } else {
        await Project.updateMany(
          { workspaceId, categoryId: current._id },
          { $set: { categoryId: destination._id }, $inc: { version: 1 } },
          { session },
        );
      }
    }

    await Category.deleteOne({ _id: current._id, workspaceId }, { session });
    await renumber(
      workspaceId,
      current.scope,
      categories.filter((c) => c.id !== categoryId).map((c) => c._id),
      session,
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'category.deleted',
        entityType: 'category',
        entityId: current._id,
        changes: diffChanges(toPublicCategory(current), null, AUDIT_FIELDS),
        metadata:
          used.length > 0
            ? {
                scope: current.scope,
                movedToCategoryId: destination._id,
                categoryNames: { before: current.name, after: destination.name },
                ...(current.scope === 'prospect'
                  ? { movedProspectIds: used.map((p) => p._id) }
                  : { movedProjectIds: used.map((p) => p._id) }),
              }
            : { scope: current.scope },
      },
      session,
    );
  });
}
