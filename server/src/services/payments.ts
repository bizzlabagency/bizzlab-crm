import mongoose, { type ClientSession, type PipelineStage, type Types } from 'mongoose';

import { Membership, type Role } from '../models/membership.js';
import {
  Payment,
  type PaymentFields,
  type PaymentStatus,
} from '../models/payment.js';
import { Project, type ProjectCategory, type ProjectFields } from '../models/project.js';
import type {
  CreatePaymentBody,
  ListWorkspacePaymentsQuery,
  UpdatePaymentBody,
} from '../schemas/payment.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { notifyUser } from './notifications.js';
import { lockWorkspace } from './workspace-lock.js';

const AUDIT_FIELDS = [
  'label',
  'amount',
  'currency',
  'paidAt',
  'method',
  'notes',
] as const;

type PaymentRecord = PaymentFields & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

type ProjectRecord = ProjectFields & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

interface Actor {
  workspaceId: string;
  actorId: string;
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const numberId = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const formatRupiah = (value: number) =>
  value < 0 ? `-Rp${numberId.format(Math.abs(value))}` : `Rp${numberId.format(value)}`;

const toPublicPayment = (p: PaymentRecord) => ({
  id: p._id.toString(),
  projectId: p.projectId.toString(),
  label: p.label,
  amount: p.amount,
  currency: p.currency,
  paidAt: p.paidAt,
  method: p.method,
  notes: p.notes,
  version: p.version,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

export function computePaymentSummary(
  project: { category: ProjectCategory; value: number },
  rawTotalPaid: number,
): {
  totalPaid: number;
  outstandingBalance: number;
  paymentStatus: PaymentStatus;
} {
  if (project.category === 'pro_bono' || project.value === 0) {
    return {
      totalPaid: 0,
      outstandingBalance: 0,
      paymentStatus: 'n_a',
    };
  }

  const totalPaid = Math.max(0, rawTotalPaid);
  const outstandingBalance = Math.max(0, project.value - totalPaid);
  const paymentStatus: PaymentStatus =
    totalPaid === 0
      ? 'unpaid'
      : totalPaid < project.value
        ? 'partial'
        : 'paid';

  return { totalPaid, outstandingBalance, paymentStatus };
}

export async function sumActiveProjectPayments(
  workspaceId: string | Types.ObjectId,
  projectId: string | Types.ObjectId,
  session: ClientSession | null = null,
  excludePaymentId?: Types.ObjectId | undefined,
): Promise<number> {
  const rows = await Payment.find({
    workspaceId,
    projectId,
    deletedAt: null,
  })
    .select('_id amount')
    .session(session)
    .lean<Array<{ _id: Types.ObjectId; amount: number }>>();

  return rows.reduce(
    (sum, row) =>
      excludePaymentId && row._id.equals(excludePaymentId) ? sum : sum + row.amount,
    0,
  );
}

async function findActiveProject(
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

async function findActivePayment(
  workspaceId: string,
  projectId: string,
  paymentId: string,
  session: ClientSession | null = null,
): Promise<PaymentRecord> {
  if (!/^[a-f0-9]{24}$/i.test(paymentId)) throw notFound();

  const payment = await Payment.findOne({
    _id: paymentId,
    workspaceId,
    projectId,
    deletedAt: null,
  })
    .session(session)
    .lean<PaymentRecord>();

  if (!payment) throw notFound();
  return payment;
}

// Semua mutasi pembayaran: transaksi, workspace dikunci, role dicek ulang di dalam kunci.
async function mutatePayment<T>(
  { workspaceId, actorId }: Actor,
  work: (session: ClientSession, role: Role) => Promise<T>,
): Promise<T> {
  let result!: T;

  await mongoose.connection.transaction(async (session) => {
    await lockWorkspace(workspaceId, session);

    const actor = await Membership.findOne({ workspaceId, userId: actorId }).session(session);
    if (!actor) throw notFound();
    if (actor.role === 'member') {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
    }

    result = await work(session, actor.role);
  });

  return result;
}

export async function listWorkspacePayments(
  workspaceId: string,
  query: ListWorkspacePaymentsQuery,
) {
  const { q, paymentStatus, category, sort, page, limit } = query;
  const wsObjectId = new mongoose.Types.ObjectId(workspaceId);

  const filterMatch: Record<string, unknown> = {};
  if (category) filterMatch.category = category;
  if (paymentStatus) filterMatch.paymentStatus = paymentStatus;
  if (q) {
    const regex = { $regex: escapeRegex(q), $options: 'i' };
    filterMatch.$or = [{ projectName: regex }, { company: regex }];
  }

  const sortStage: Record<string, 1 | -1> =
    sort === 'name'
      ? { projectName: 1, _id: 1 }
      : sort === 'value'
        ? { value: -1, updatedAt: -1, _id: -1 }
        : sort === 'paid'
          ? { totalPaid: -1, updatedAt: -1, _id: -1 }
          : sort === 'outstanding'
            ? { outstandingBalance: -1, updatedAt: -1, _id: -1 }
            : { updatedAt: -1, _id: -1 };

  const baseStages: PipelineStage[] = [
    { $match: { workspaceId: wsObjectId, deletedAt: null } },
    {
      $lookup: {
        from: Payment.collection.name,
        let: { pid: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$workspaceId', wsObjectId] },
                  { $eq: ['$projectId', '$$pid'] },
                  { $eq: ['$deletedAt', null] },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              totalPaid: { $sum: '$amount' },
              paymentCount: { $sum: 1 },
              lastPaidAt: { $max: '$paidAt' },
            },
          },
        ],
        as: 'payAgg',
      },
    },
    {
      $addFields: {
        payDoc: { $arrayElemAt: ['$payAgg', 0] },
      },
    },
    {
      $addFields: {
        rawTotalPaid: { $ifNull: ['$payDoc.totalPaid', 0] },
        isNaPayment: {
          $or: [{ $eq: ['$category', 'pro_bono'] }, { $eq: ['$value', 0] }],
        },
      },
    },
    {
      $addFields: {
        clampedPaid: { $max: [0, '$rawTotalPaid'] },
      },
    },
    {
      $project: {
        _id: 1,
        projectName: '$name',
        company: 1,
        category: 1,
        value: 1,
        currency: 1,
        updatedAt: 1,
        totalPaid: { $cond: ['$isNaPayment', 0, '$clampedPaid'] },
        outstandingBalance: {
          $cond: [
            '$isNaPayment',
            0,
            { $max: [0, { $subtract: ['$value', '$clampedPaid'] }] },
          ],
        },
        paymentStatus: {
          $cond: [
            '$isNaPayment',
            'n_a',
            {
              $cond: [
                { $eq: ['$clampedPaid', 0] },
                'unpaid',
                {
                  $cond: [{ $lt: ['$clampedPaid', '$value'] }, 'partial', 'paid'],
                },
              ],
            },
          ],
        },
        paymentCount: {
          $cond: [
            { $eq: ['$category', 'pro_bono'] },
            0,
            { $ifNull: ['$payDoc.paymentCount', 0] },
          ],
        },
        lastPaidAt: {
          $cond: [
            { $eq: ['$category', 'pro_bono'] },
            null,
            { $ifNull: ['$payDoc.lastPaidAt', null] },
          ],
        },
      },
    },
  ];

  const filterPipeline: PipelineStage.FacetPipelineStage[] =
    Object.keys(filterMatch).length > 0 ? [{ $match: filterMatch }] : [];

  const agg = Project.aggregate<{
    summary: Array<{
      totalProjectValue: number;
      totalPaid: number;
      totalOutstanding: number;
      unpaid: number;
      partial: number;
      paid: number;
      n_a: number;
    }>;
    total: Array<{ count: number }>;
    items: Array<{
      _id: Types.ObjectId;
      projectName: string;
      company: string;
      category: ProjectCategory;
      value: number;
      currency: string;
      totalPaid: number;
      outstandingBalance: number;
      paymentStatus: PaymentStatus;
      paymentCount: number;
      lastPaidAt: Date | null;
    }>;
  }>([
    ...baseStages,
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalProjectValue: { $sum: '$value' },
              totalPaid: { $sum: '$totalPaid' },
              totalOutstanding: { $sum: '$outstandingBalance' },
              unpaid: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'unpaid'] }, 1, 0] },
              },
              partial: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'partial'] }, 1, 0] },
              },
              paid: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] },
              },
              n_a: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'n_a'] }, 1, 0] },
              },
            },
          },
        ],
        total: [...filterPipeline, { $count: 'count' }],
        items: [
          ...filterPipeline,
          { $sort: sortStage },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $project: { updatedAt: 0 } },
        ],
      },
    },
  ]);

  if (sort === 'name') {
    agg.collation({ locale: 'id', strength: 2 });
  }

  const [facet] = await agg;
  const s = facet?.summary[0];

  const summary = {
    totalProjectValue: s?.totalProjectValue ?? 0,
    totalPaid: s?.totalPaid ?? 0,
    totalOutstanding: s?.totalOutstanding ?? 0,
    counts: {
      unpaid: s?.unpaid ?? 0,
      partial: s?.partial ?? 0,
      paid: s?.paid ?? 0,
      n_a: s?.n_a ?? 0,
    },
  };

  const items = (facet?.items ?? []).map(({ _id, ...item }) => ({
    projectId: _id.toString(),
    ...item,
  }));

  return {
    summary,
    items,
    total: facet?.total[0]?.count ?? 0,
    page,
    limit,
  };
}

export async function listProjectPayments(workspaceId: string, projectId: string) {
  const project = await findActiveProject(workspaceId, projectId);
  const payments = await Payment.find({
    workspaceId,
    projectId: project._id,
    deletedAt: null,
  })
    .sort({ paidAt: -1, createdAt: -1, _id: -1 })
    .lean<PaymentRecord[]>();

  const rawTotalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const financial = computePaymentSummary(project, rawTotalPaid);

  return {
    summary: {
      projectId: project._id.toString(),
      category: project.category,
      projectValue: project.value,
      currency: project.currency,
      ...financial,
    },
    payments: payments.map(toPublicPayment),
  };
}

export function createPayment(
  input: Actor & { projectId: string; data: CreatePaymentBody },
) {
  const { workspaceId, actorId, projectId, data } = input;

  return mutatePayment(input, async (session) => {
    const project = await findActiveProject(workspaceId, projectId, session);

    if (project.category === 'pro_bono') {
      throw new AppError(
        409,
        'PROJECT_PRO_BONO_NO_PAYMENT',
        'Proyek Pro Bono tidak menerima pencatatan pembayaran',
      );
    }

    const currentPaid = await sumActiveProjectPayments(workspaceId, project._id, session);
    const remaining = project.value - currentPaid;

    if (data.amount > remaining) {
      throw new AppError(
        409,
        'PAYMENT_EXCEEDS_PROJECT_VALUE',
        'Nominal pembayaran melebihi sisa tagihan proyek',
        { remaining: Math.max(0, remaining) },
      );
    }

    const id = new mongoose.Types.ObjectId();
    await Payment.create(
      [
        {
          ...data,
          _id: id,
          workspaceId,
          projectId: project._id,
          currency: project.currency,
          createdBy: actorId,
        },
      ],
      { session },
    );

    const created = await findActivePayment(workspaceId, project._id.toString(), id.toString(), session);
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'payment.created',
        entityType: 'payment',
        entityId: id,
        changes: diffChanges(null, created, AUDIT_FIELDS),
        metadata: {
          projectId: project._id,
          projectName: project.name,
        },
      },
      session,
    );

    await notifyUser(
      {
        workspaceId,
        recipientId: project.ownerId,
        actorId,
        type: 'payment.recorded',
        title: `Pembayaran baru: ${project.name}`,
        body: `${created.label} sebesar ${formatRupiah(created.amount)} dicatat.`,
        targetPath: `/projects/${project._id.toString()}`,
      },
      session,
    );

    return toPublicPayment(created);
  });
}

export function updatePayment(
  input: Actor & { projectId: string; paymentId: string; data: UpdatePaymentBody },
) {
  const { workspaceId, actorId, projectId, paymentId } = input;
  const { version, ...data } = input.data;

  return mutatePayment(input, async (session) => {
    const project = await findActiveProject(workspaceId, projectId, session);
    const before = await findActivePayment(workspaceId, project._id.toString(), paymentId, session);

    if (before.version !== version) {
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        'Data sudah diubah pengguna lain. Muat ulang lalu coba lagi',
        { currentVersion: before.version },
      );
    }

    const nextAmount = data.amount ?? before.amount;
    if (data.amount !== undefined) {
      const otherPaid = await sumActiveProjectPayments(
        workspaceId,
        project._id,
        session,
        before._id,
      );
      const maxAllowed = project.value - otherPaid;

      if (nextAmount > maxAllowed) {
        throw new AppError(
          409,
          'PAYMENT_EXCEEDS_PROJECT_VALUE',
          'Nominal pembayaran melebihi sisa tagihan proyek',
          { remaining: Math.max(0, maxAllowed) },
        );
      }
    }

    const changes = diffChanges(before, { ...before, ...data } as PaymentRecord, AUDIT_FIELDS);
    if (Object.keys(changes).length === 0) return toPublicPayment(before);

    await Payment.updateOne(
      { _id: before._id, workspaceId, projectId: project._id },
      { $set: data, $inc: { version: 1 } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'payment.updated',
        entityType: 'payment',
        entityId: before._id,
        changes,
        metadata: {
          projectId: project._id,
          projectName: project.name,
        },
      },
      session,
    );

    return toPublicPayment(
      await findActivePayment(workspaceId, project._id.toString(), paymentId, session),
    );
  });
}

// Soft delete (void): data dan riwayat audit tetap tersimpan.
export function deletePayment(
  input: Actor & { projectId: string; paymentId: string },
) {
  const { workspaceId, actorId, projectId, paymentId } = input;

  return mutatePayment(input, async (session) => {
    const project = await findActiveProject(workspaceId, projectId, session);
    const before = await findActivePayment(workspaceId, project._id.toString(), paymentId, session);

    await Payment.updateOne(
      { _id: before._id, workspaceId, projectId: project._id },
      { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
      { session },
    );
    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'payment.deleted',
        entityType: 'payment',
        entityId: before._id,
        changes: diffChanges(before, null, AUDIT_FIELDS),
        metadata: {
          projectId: project._id,
          projectName: project.name,
        },
      },
      session,
    );
  });
}