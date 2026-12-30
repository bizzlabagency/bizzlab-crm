import mongoose, { type PipelineStage, type Types } from 'mongoose';

import { AuditLog, type AuditLogFields } from '../models/audit-log.js';
import { Category, type CategoryFields } from '../models/category.js';
import { Payment, type PaymentMethod } from '../models/payment.js';
import { Project } from '../models/project.js';
import { ProjectStatus, type ProjectStatusFields } from '../models/project-status.js';
import { Prospect } from '../models/prospect.js';
import { Stage, type StageFields } from '../models/stage.js';
import { User } from '../models/user.js';
import type { DashboardReportQuery, ReportRange } from '../schemas/report.js';

type StageRow = Pick<StageFields, 'name' | 'type' | 'position'> & { _id: Types.ObjectId };
type CategoryRow = Pick<CategoryFields, 'scope' | 'name' | 'position'> & {
  _id: Types.ObjectId;
};
type ProjectStatusRow = Pick<ProjectStatusFields, 'name' | 'type' | 'position'> & {
  _id: Types.ObjectId;
};
type AuditRow = AuditLogFields & { _id: Types.ObjectId };

const BUSINESS_ENTITY_TYPES = [
  'prospect',
  'project',
  'payment',
  'stage',
  'project_status',
];

const RECENT_AUDIT_LIMIT = 10;

const toYearMonth = (date: Date): string => date.toISOString().slice(0, 7);

function rangeStart(range: ReportRange, now: Date): Date | null {
  if (range === '30d') return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (range === '90d') return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  if (range === '12m') {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  }
  return null;
}

function buildTwelveMonthKeys(now: Date): string[] {
  const keys: string[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    keys.push(toYearMonth(date));
  }
  return keys;
}

function roundPercent(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function pickString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function pickNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

const isObjectId = (value: string): boolean => /^[a-f0-9]{24}$/i.test(value);

export async function getDashboardReport(
  workspaceId: string,
  { range }: DashboardReportQuery,
) {
  const now = new Date();
  const since = rangeStart(range, now);
  const wsObjectId = new mongoose.Types.ObjectId(workspaceId);

  const auditMatch: Record<string, unknown> = {
    workspaceId: wsObjectId,
    entityType: { $in: BUSINESS_ENTITY_TYPES },
    ...(since ? { createdAt: { $gte: since } } : {}),
  };

  const auditFindFilter: Record<string, unknown> = {
    workspaceId,
    entityType: mongoose.trusted({ $in: BUSINESS_ENTITY_TYPES }),
    ...(since ? { createdAt: mongoose.trusted({ $gte: since }) } : {}),
  };

  // Lookup referensi berukuran kecil (dibatasi <= 30-50 per workspace).
  const [stages, categories, projectStatuses] = await Promise.all([
    Stage.find({ workspaceId })
      .sort({ position: 1 })
      .select('_id name type position')
      .lean<StageRow[]>(),
    Category.find({ workspaceId })
      .sort({ scope: 1, position: 1 })
      .select('_id scope name position')
      .lean<CategoryRow[]>(),
    ProjectStatus.find({ workspaceId })
      .sort({ position: 1 })
      .select('_id name type position')
      .lean<ProjectStatusRow[]>(),
  ]);

  const wonStageIds = stages.filter((s) => s.type === 'won').map((s) => s._id);
  const activeStatusIds = projectStatuses
    .filter((s) => s.type === 'active')
    .map((s) => s._id);

  // Agregasi seluruh metrik di MongoDB agar memori Node.js tetap O(1) terhadap jumlah data.
  const prospectPipeline: PipelineStage[] = [
    { $match: { workspaceId: wsObjectId, deletedAt: null } },
    {
      $facet: {
        byStage: [
          {
            $group: {
              _id: '$stageId',
              count: { $sum: 1 },
              totalValue: { $sum: '$value' },
            },
          },
        ],
        byCategory: [
          { $match: { categoryId: { $ne: null } } },
          {
            $group: {
              _id: '$categoryId',
              count: { $sum: 1 },
              totalValue: { $sum: '$value' },
            },
          },
        ],
        unconvertedWon:
          wonStageIds.length > 0
            ? [
                { $match: { stageId: { $in: wonStageIds } } },
                {
                  $lookup: {
                    from: Project.collection.name,
                    let: { pid: '$_id' },
                    pipeline: [
                      {
                        $match: {
                          $expr: {
                            $and: [
                              { $eq: ['$workspaceId', wsObjectId] },
                              { $eq: ['$prospectId', '$$pid'] },
                            ],
                          },
                        },
                      },
                      { $project: { _id: 1 } },
                      { $limit: 1 },
                    ],
                    as: 'converted',
                  },
                },
                { $match: { converted: { $size: 0 } } },
                { $count: 'count' },
              ]
            : [{ $limit: 0 }],
      },
    },
  ];

  const projectPipeline: PipelineStage[] = [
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
          { $group: { _id: null, totalPaid: { $sum: '$amount' } } },
        ],
        as: 'payAgg',
      },
    },
    {
      $addFields: {
        rawPaid: { $ifNull: [{ $arrayElemAt: ['$payAgg.totalPaid', 0] }, 0] },
      },
    },
    {
      $addFields: {
        isNaPayment: {
          $or: [{ $eq: ['$category', 'pro_bono'] }, { $eq: ['$value', 0] }],
        },
        clampedPaid: { $max: [0, '$rawPaid'] },
      },
    },
    {
      $addFields: {
        effectivePaid: { $cond: ['$isNaPayment', 0, '$clampedPaid'] },
        outstanding: {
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
      },
    },
    {
      $facet: {
        overview: [
          {
            $group: {
              _id: null,
              totalProjectsCount: { $sum: 1 },
              activeProjectsCount: {
                $sum: {
                  $cond: [{ $in: ['$statusId', activeStatusIds] }, 1, 0],
                },
              },
              regularProjectsCount: {
                $sum: { $cond: [{ $eq: ['$category', 'pro_bono'] }, 0, 1] },
              },
              regularProjectsValue: {
                $sum: {
                  $cond: [{ $eq: ['$category', 'pro_bono'] }, 0, '$value'],
                },
              },
              proBonoProjectsCount: {
                $sum: { $cond: [{ $eq: ['$category', 'pro_bono'] }, 1, 0] },
              },
              convertedProjectsCount: {
                $sum: { $cond: [{ $ne: ['$prospectId', null] }, 1, 0] },
              },
              totalProjectValue: { $sum: '$value' },
              totalPaid: { $sum: '$effectivePaid' },
              totalOutstanding: { $sum: '$outstanding' },
            },
          },
        ],
        byStatus: [
          {
            $group: {
              _id: '$statusId',
              count: { $sum: 1 },
              totalValue: { $sum: '$value' },
            },
          },
        ],
        byBusinessCategory: [
          { $match: { categoryId: { $ne: null } } },
          {
            $group: {
              _id: '$categoryId',
              count: { $sum: 1 },
              totalValue: { $sum: '$value' },
            },
          },
        ],
        byPaymentStatus: [
          {
            $group: {
              _id: '$paymentStatus',
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];

  const revenuePipeline: PipelineStage[] = [
    {
      $match: {
        workspaceId: wsObjectId,
        deletedAt: null,
        ...(since ? { paidAt: { $gte: since } } : {}),
      },
    },
    {
      $lookup: {
        from: Project.collection.name,
        let: { pid: '$projectId' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$_id', '$$pid'] },
                  { $eq: ['$workspaceId', wsObjectId] },
                  { $eq: ['$deletedAt', null] },
                ],
              },
            },
          },
          { $project: { _id: 1 } },
          { $limit: 1 },
        ],
        as: 'activeProject',
      },
    },
    { $match: { activeProject: { $ne: [] } } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              periodPaidTotal: { $sum: '$amount' },
              periodPaymentCount: { $sum: 1 },
            },
          },
        ],
        byMethod: [
          {
            $group: {
              _id: '$method',
              count: { $sum: 1 },
              totalAmount: { $sum: '$amount' },
            },
          },
        ],
        monthlyTrend: [
          {
            $group: {
              _id: {
                $dateToString: {
                  format: '%Y-%m',
                  date: '$paidAt',
                  timezone: 'UTC',
                },
              },
              totalAmount: { $sum: '$amount' },
              paymentCount: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];

  const [prospectAggResult, projectAggResult, revenueAggResult, auditActionCounts, recentLogs] =
    await Promise.all([
      Prospect.aggregate<{
        byStage: Array<{ _id: Types.ObjectId; count: number; totalValue: number }>;
        byCategory: Array<{ _id: Types.ObjectId; count: number; totalValue: number }>;
        unconvertedWon: Array<{ count: number }>;
      }>(prospectPipeline),
      Project.aggregate<{
        overview: Array<{
          totalProjectsCount: number;
          activeProjectsCount: number;
          regularProjectsCount: number;
          regularProjectsValue: number;
          proBonoProjectsCount: number;
          convertedProjectsCount: number;
          totalProjectValue: number;
          totalPaid: number;
          totalOutstanding: number;
        }>;
        byStatus: Array<{ _id: Types.ObjectId; count: number; totalValue: number }>;
        byBusinessCategory: Array<{ _id: Types.ObjectId; count: number; totalValue: number }>;
        byPaymentStatus: Array<{ _id: 'unpaid' | 'partial' | 'paid' | 'n_a'; count: number }>;
      }>(projectPipeline),
      Payment.aggregate<{
        totals: Array<{ periodPaidTotal: number; periodPaymentCount: number }>;
        byMethod: Array<{ _id: PaymentMethod; count: number; totalAmount: number }>;
        monthlyTrend: Array<{ _id: string; totalAmount: number; paymentCount: number }>;
      }>(revenuePipeline),
      AuditLog.aggregate<{ _id: string; count: number }>([
        { $match: auditMatch },
        { $group: { _id: '$action', count: { $sum: 1 } } },
      ]),
      AuditLog.find(auditFindFilter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(RECENT_AUDIT_LIMIT)
        .lean<AuditRow[]>(),
    ]);

  // 1. Sales Pipeline Reporting
  const stageById = new Map(stages.map((s) => [s._id.toString(), s]));
  const prospectCategoryMap = new Map(
    categories
      .filter((c) => c.scope === 'prospect')
      .map((c) => [
        c._id.toString(),
        {
          categoryId: c._id.toString(),
          name: c.name,
          position: c.position,
          count: 0,
          totalValue: 0,
        },
      ]),
  );
  const projectCategoryMap = new Map(
    categories
      .filter((c) => c.scope === 'project')
      .map((c) => [
        c._id.toString(),
        {
          categoryId: c._id.toString(),
          name: c.name,
          position: c.position,
          count: 0,
          totalValue: 0,
        },
      ]),
  );
  const pipelineMap = new Map(
    stages.map((s) => [
      s._id.toString(),
      {
        stageId: s._id.toString(),
        name: s.name,
        type: s.type,
        count: 0,
        totalValue: 0,
      },
    ]),
  );

  const prospectFacet = prospectAggResult[0];
  let activeProspectsCount = 0;
  let activeProspectsValue = 0;
  let wonProspectsCount = 0;
  let lostProspectsCount = 0;
  const unconvertedWonCount = prospectFacet?.unconvertedWon[0]?.count ?? 0;
  const wonStageId = stages.find((s) => s.type === 'won')?._id.toString() ?? null;

  for (const row of prospectFacet?.byStage ?? []) {
    const sid = row._id.toString();
    const bucket = pipelineMap.get(sid);
    if (bucket) {
      bucket.count = row.count;
      bucket.totalValue = row.totalValue;
    }

    const stage = stageById.get(sid);
    if (stage?.type === 'open') {
      activeProspectsCount += row.count;
      activeProspectsValue += row.totalValue;
    } else if (stage?.type === 'won') {
      wonProspectsCount += row.count;
    } else if (stage?.type === 'lost') {
      lostProspectsCount += row.count;
    }
  }

  for (const row of prospectFacet?.byCategory ?? []) {
    const catBucket = prospectCategoryMap.get(row._id.toString());
    if (catBucket) {
      catBucket.count = row.count;
      catBucket.totalValue = row.totalValue;
    }
  }

  // 2. Project Performance & Financial Snapshot
  const statusMap = new Map(
    projectStatuses.map((s) => [
      s._id.toString(),
      {
        statusId: s._id.toString(),
        name: s.name,
        type: s.type,
        count: 0,
        totalValue: 0,
      },
    ]),
  );

  const projectFacet = projectAggResult[0];
  const projOverview = projectFacet?.overview[0];
  const totalProjectsCount = projOverview?.totalProjectsCount ?? 0;
  const activeProjectsCount = projOverview?.activeProjectsCount ?? 0;
  const regularProjectsCount = projOverview?.regularProjectsCount ?? 0;
  const regularProjectsValue = projOverview?.regularProjectsValue ?? 0;
  const proBonoProjectsCount = projOverview?.proBonoProjectsCount ?? 0;
  const convertedProjectsCount = projOverview?.convertedProjectsCount ?? 0;
  const totalProjectValue = projOverview?.totalProjectValue ?? 0;
  const totalPaid = projOverview?.totalPaid ?? 0;
  const totalOutstanding = projOverview?.totalOutstanding ?? 0;

  for (const row of projectFacet?.byStatus ?? []) {
    const bucket = statusMap.get(row._id.toString());
    if (bucket) {
      bucket.count = row.count;
      bucket.totalValue = row.totalValue;
    }
  }

  for (const row of projectFacet?.byBusinessCategory ?? []) {
    const bucket = projectCategoryMap.get(row._id.toString());
    if (bucket) {
      bucket.count = row.count;
      bucket.totalValue = row.totalValue;
    }
  }

  const byPaymentStatus = {
    unpaid: 0,
    partial: 0,
    paid: 0,
    n_a: 0,
  };
  for (const row of projectFacet?.byPaymentStatus ?? []) {
    byPaymentStatus[row._id] = row.count;
  }

  // 3. Revenue & Payment Reports (mengikuti filter range)
  const revenueFacet = revenueAggResult[0];
  const periodPaidTotal = revenueFacet?.totals[0]?.periodPaidTotal ?? 0;
  const periodPaymentCount = revenueFacet?.totals[0]?.periodPaymentCount ?? 0;

  const byMethod = (revenueFacet?.byMethod ?? [])
    .map((row) => ({
      method: row._id,
      count: row.count,
      totalAmount: row.totalAmount,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount || a.method.localeCompare(b.method));

  const monthTotals = new Map<
    string,
    { month: string; totalAmount: number; paymentCount: number }
  >();
  if (range === '12m') {
    for (const month of buildTwelveMonthKeys(now)) {
      monthTotals.set(month, { month, totalAmount: 0, paymentCount: 0 });
    }
  }
  for (const row of revenueFacet?.monthlyTrend ?? []) {
    monthTotals.set(row._id, {
      month: row._id,
      totalAmount: row.totalAmount,
      paymentCount: row.paymentCount,
    });
  }
  const monthlyTrend = [...monthTotals.values()].sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  // 4. Business Activity Insights (mengikuti filter range)
  let totalEvents = 0;
  let prospectsCreated = 0;
  let projectsCreated = 0;
  let prospectsConverted = 0;
  let paymentsRecorded = 0;

  for (const row of auditActionCounts) {
    totalEvents += row.count;
    if (row._id === 'prospect.created') prospectsCreated = row.count;
    else if (row._id === 'project.created') projectsCreated = row.count;
    else if (row._id === 'prospect.converted') prospectsConverted = row.count;
    else if (row._id === 'payment.created') paymentsRecorded = row.count;
  }

  // Hanya ambil nama prospek, proyek, dan aktor yang muncul di 10 log terakhir.
  const actorIds = new Set<string>();
  const recentProspectIds = new Set<string>();
  const recentProjectIds = new Set<string>();

  for (const log of recentLogs) {
    if (log.actorId) actorIds.add(log.actorId.toString());
    if (log.entityType === 'prospect') {
      recentProspectIds.add(log.entityId.toString());
    } else if (log.entityType === 'project') {
      recentProjectIds.add(log.entityId.toString());
    } else if (log.entityType === 'payment') {
      const pid = pickString(log.metadata.projectId);
      if (pid && isObjectId(pid)) recentProjectIds.add(pid);
    }
  }

  const [users, recentProspects, recentProjects] = await Promise.all([
    actorIds.size > 0
      ? User.find({ _id: mongoose.trusted({ $in: [...actorIds] }) })
          .select('name')
          .lean()
      : [],
    recentProspectIds.size > 0
      ? Prospect.find({
          workspaceId,
          deletedAt: null,
          _id: mongoose.trusted({ $in: [...recentProspectIds] }),
        })
          .select('_id name')
          .lean<Array<{ _id: Types.ObjectId; name: string }>>()
      : [],
    recentProjectIds.size > 0
      ? Project.find({
          workspaceId,
          deletedAt: null,
          _id: mongoose.trusted({ $in: [...recentProjectIds] }),
        })
          .select('_id name')
          .lean<Array<{ _id: Types.ObjectId; name: string }>>()
      : [],
  ]);

  const userNames = new Map(users.map((u) => [String(u._id), u.name]));
  const prospectById = new Map(recentProspects.map((p) => [p._id.toString(), p]));
  const projectById = new Map(recentProjects.map((p) => [p._id.toString(), p]));

  const recent = recentLogs.map((log) => {
    const entityId = log.entityId.toString();
    let entityName: string | null = null;
    let targetPath: string | null = null;
    let amount: number | null = null;

    if (log.entityType === 'prospect') {
      const activeProspect = prospectById.get(entityId);
      entityName =
        activeProspect?.name ??
        pickString(log.changes.name?.after) ??
        pickString(log.changes.name?.before);
      if (activeProspect) targetPath = `/prospects/${entityId}`;
    } else if (log.entityType === 'project') {
      const activeProject = projectById.get(entityId);
      entityName =
        activeProject?.name ??
        pickString(log.changes.name?.after) ??
        pickString(log.changes.name?.before);
      if (activeProject) targetPath = `/projects/${entityId}`;
    } else if (log.entityType === 'payment') {
      const projectId = pickString(log.metadata.projectId);
      const activeProject = projectId ? projectById.get(projectId) : undefined;
      const paymentLabel =
        pickString(log.changes.label?.after) ?? pickString(log.changes.label?.before);
      const projectName = activeProject?.name ?? pickString(log.metadata.projectName);
      entityName =
        projectName && paymentLabel
          ? `${projectName} (${paymentLabel})`
          : (projectName ?? paymentLabel);
      amount =
        pickNumber(log.changes.amount?.after) ?? pickNumber(log.changes.amount?.before);
      if (activeProject && projectId) targetPath = `/projects/${projectId}`;
    } else {
      entityName =
        pickString(log.changes.name?.after) ?? pickString(log.changes.name?.before);
    }

    const action =
      log.action === 'project.created' && log.metadata.source === 'prospect_conversion'
        ? 'project.converted_from_prospect'
        : log.action;

    return {
      id: log._id.toString(),
      action,
      entityType: log.entityType,
      entityName,
      targetPath,
      amount,
      actorName: log.actorId ? (userNames.get(log.actorId.toString()) ?? 'Pengguna') : 'Sistem',
      createdAt: log.createdAt,
    };
  });

  return {
    range,
    generatedAt: now,
    overview: {
      activeProspectsCount,
      activeProspectsValue,
      wonProspectsCount,
      lostProspectsCount,
      winRate: roundPercent(wonProspectsCount, wonProspectsCount + lostProspectsCount),
      activeProjectsCount,
      totalProjectsCount,
      regularProjectsCount,
      proBonoProjectsCount,
      totalProjectValue,
      totalPaid,
      totalOutstanding,
      collectionRate: roundPercent(totalPaid, totalProjectValue),
    },
    pipeline: {
      stages: [...pipelineMap.values()],
      byCategory: [...prospectCategoryMap.values()]
        .filter((c) => c.count > 0)
        .sort(
          (a, b) =>
            b.count - a.count || b.totalValue - a.totalValue || a.position - b.position,
        )
        .map(({ position: _p, ...item }) => item),
      conversion: {
        wonProspectsCount,
        convertedProjectsCount,
        unconvertedWonCount,
        wonStageId,
      },
    },
    projects: {
      byStatus: [...statusMap.values()],
      byBusinessCategory: [...projectCategoryMap.values()]
        .filter((c) => c.count > 0)
        .sort(
          (a, b) =>
            b.totalValue - a.totalValue || b.count - a.count || a.position - b.position,
        )
        .map(({ position: _p, ...item }) => item),
      byCategory: {
        regular: { count: regularProjectsCount, totalValue: regularProjectsValue },
        pro_bono: { count: proBonoProjectsCount, totalValue: 0 },
      },
      byPaymentStatus,
    },
    revenue: {
      periodPaidTotal,
      periodPaymentCount,
      byMethod,
      monthlyTrend,
    },
    activity: {
      summary: {
        totalEvents,
        prospectsCreated,
        projectsCreated,
        prospectsConverted,
        paymentsRecorded,
      },
      recent,
    },
  };
}