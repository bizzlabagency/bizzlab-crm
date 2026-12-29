import mongoose, { type Types } from 'mongoose';

import { AuditLog, type AuditLogFields } from '../models/audit-log.js';
import { Category, type CategoryFields } from '../models/category.js';
import { Payment, type PaymentFields, type PaymentMethod } from '../models/payment.js';
import { Project, type ProjectFields } from '../models/project.js';
import { ProjectStatus, type ProjectStatusFields } from '../models/project-status.js';
import { Prospect, type ProspectFields } from '../models/prospect.js';
import { Stage, type StageFields } from '../models/stage.js';
import { User } from '../models/user.js';
import type { DashboardReportQuery, ReportRange } from '../schemas/report.js';
import { computePaymentSummary } from './payments.js';

type StageRow = Pick<StageFields, 'name' | 'type' | 'position'> & { _id: Types.ObjectId };
type CategoryRow = Pick<CategoryFields, 'scope' | 'name' | 'position'> & {
  _id: Types.ObjectId;
};
type ProspectRow = Pick<ProspectFields, 'name' | 'stageId' | 'categoryId' | 'value'> & {
  _id: Types.ObjectId;
};
type ProjectStatusRow = Pick<ProjectStatusFields, 'name' | 'type' | 'position'> & {
  _id: Types.ObjectId;
};
type ProjectRow = Pick<
  ProjectFields,
  'name' | 'statusId' | 'categoryId' | 'category' | 'value' | 'prospectId'
> & { _id: Types.ObjectId };
type PaymentRow = Pick<PaymentFields, 'projectId' | 'amount' | 'paidAt' | 'method'> & {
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

export async function getDashboardReport(
  workspaceId: string,
  { range }: DashboardReportQuery,
) {
  const now = new Date();
  const since = rangeStart(range, now);

  const auditFilter: Record<string, unknown> = {
    workspaceId,
    entityType: mongoose.trusted({ $in: BUSINESS_ENTITY_TYPES }),
    ...(since ? { createdAt: mongoose.trusted({ $gte: since }) } : {}),
  };

  const [
    stages,
    categories,
    prospects,
    projectStatuses,
    projects,
    convertedProjects,
    allActivePayments,
    auditLogs,
  ] = await Promise.all([
    Stage.find({ workspaceId })
      .sort({ position: 1 })
      .select('_id name type position')
      .lean<StageRow[]>(),
    Category.find({ workspaceId })
      .sort({ scope: 1, position: 1 })
      .select('_id scope name position')
      .lean<CategoryRow[]>(),
    Prospect.find({ workspaceId, deletedAt: null })
      .select('_id name stageId categoryId value')
      .lean<ProspectRow[]>(),
    ProjectStatus.find({ workspaceId })
      .sort({ position: 1 })
      .select('_id name type position')
      .lean<ProjectStatusRow[]>(),
    Project.find({ workspaceId, deletedAt: null })
      .select('_id name statusId categoryId category value prospectId')
      .lean<ProjectRow[]>(),
    Project.find({ workspaceId, prospectId: mongoose.trusted({ $ne: null }) })
      .select('prospectId')
      .lean<Array<{ prospectId: Types.ObjectId | null }>>(),
    Payment.find({ workspaceId, deletedAt: null })
      .select('_id projectId amount paidAt method')
      .lean<PaymentRow[]>(),
    AuditLog.find(auditFilter)
      .sort({ createdAt: -1, _id: -1 })
      .lean<AuditRow[]>(),
  ]);

  // 1. Sales Pipeline Reporting
  const stageById = new Map(stages.map((s) => [s._id.toString(), s]));
  const prospectById = new Map(prospects.map((p) => [p._id.toString(), p]));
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

  let activeProspectsCount = 0;
  let activeProspectsValue = 0;
  let wonProspectsCount = 0;
  let lostProspectsCount = 0;
  let unconvertedWonCount = 0;
  const convertedProspectIds = new Set(
    convertedProjects.flatMap((p) => (p.prospectId ? [p.prospectId.toString()] : [])),
  );
  const wonStageId = stages.find((s) => s.type === 'won')?._id.toString() ?? null;

  for (const prospect of prospects) {
    const sid = prospect.stageId.toString();
    const bucket = pipelineMap.get(sid);
    if (bucket) {
      bucket.count += 1;
      bucket.totalValue += prospect.value;
    }

    if (prospect.categoryId) {
      const catBucket = prospectCategoryMap.get(prospect.categoryId.toString());
      if (catBucket) {
        catBucket.count += 1;
        catBucket.totalValue += prospect.value;
      }
    }

    const stage = stageById.get(sid);
    if (stage?.type === 'open') {
      activeProspectsCount += 1;
      activeProspectsValue += prospect.value;
    } else if (stage?.type === 'won') {
      wonProspectsCount += 1;
      if (!convertedProspectIds.has(prospect._id.toString())) {
        unconvertedWonCount += 1;
      }
    } else if (stage?.type === 'lost') {
      lostProspectsCount += 1;
    }
  }

  // 2. Project Performance & Financial Snapshot
  const statusById = new Map(projectStatuses.map((s) => [s._id.toString(), s]));
  const projectById = new Map(projects.map((p) => [p._id.toString(), p]));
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

  // Hanya pembayaran yang terkait proyek aktif (tidak di-soft-delete).
  const activePayments = allActivePayments.filter((pay) =>
    projectById.has(pay.projectId.toString()),
  );
  const paidByProject = new Map<string, number>();
  for (const pay of activePayments) {
    const pid = pay.projectId.toString();
    paidByProject.set(pid, (paidByProject.get(pid) ?? 0) + pay.amount);
  }

  let activeProjectsCount = 0;
  let regularProjectsCount = 0;
  let regularProjectsValue = 0;
  let proBonoProjectsCount = 0;
  let convertedProjectsCount = 0;
  let totalProjectValue = 0;
  let totalPaid = 0;
  let totalOutstanding = 0;

  const byPaymentStatus = {
    unpaid: 0,
    partial: 0,
    paid: 0,
    n_a: 0,
  };

  for (const project of projects) {
    const pid = project._id.toString();
    const statusId = project.statusId.toString();
    const statusBucket = statusMap.get(statusId);
    if (statusBucket) {
      statusBucket.count += 1;
      statusBucket.totalValue += project.value;
    }

    if (project.categoryId) {
      const catBucket = projectCategoryMap.get(project.categoryId.toString());
      if (catBucket) {
        catBucket.count += 1;
        catBucket.totalValue += project.value;
      }
    }

    const status = statusById.get(statusId);
    if (status?.type === 'active') activeProjectsCount += 1;
    if (project.prospectId) convertedProjectsCount += 1;

    if (project.category === 'pro_bono') {
      proBonoProjectsCount += 1;
    } else {
      regularProjectsCount += 1;
      regularProjectsValue += project.value;
    }

    const financial = computePaymentSummary(project, paidByProject.get(pid) ?? 0);
    totalProjectValue += project.value;
    totalPaid += financial.totalPaid;
    totalOutstanding += financial.outstandingBalance;
    byPaymentStatus[financial.paymentStatus] += 1;
  }

  // 3. Revenue & Payment Reports (mengikuti filter range)
  const periodPayments = since
    ? activePayments.filter((pay) => pay.paidAt.getTime() >= since.getTime())
    : activePayments;

  let periodPaidTotal = 0;
  const methodTotals = new Map<PaymentMethod, { method: PaymentMethod; count: number; totalAmount: number }>();
  const monthTotals = new Map<string, { month: string; totalAmount: number; paymentCount: number }>();

  if (range === '12m') {
    for (const month of buildTwelveMonthKeys(now)) {
      monthTotals.set(month, { month, totalAmount: 0, paymentCount: 0 });
    }
  }

  for (const pay of periodPayments) {
    periodPaidTotal += pay.amount;

    const methodEntry = methodTotals.get(pay.method) ?? {
      method: pay.method,
      count: 0,
      totalAmount: 0,
    };
    methodEntry.count += 1;
    methodEntry.totalAmount += pay.amount;
    methodTotals.set(pay.method, methodEntry);

    const month = toYearMonth(pay.paidAt);
    const monthEntry = monthTotals.get(month) ?? {
      month,
      totalAmount: 0,
      paymentCount: 0,
    };
    monthEntry.totalAmount += pay.amount;
    monthEntry.paymentCount += 1;
    monthTotals.set(month, monthEntry);
  }

  const byMethod = [...methodTotals.values()].sort(
    (a, b) => b.totalAmount - a.totalAmount || a.method.localeCompare(b.method),
  );
  const monthlyTrend = [...monthTotals.values()].sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  // 4. Business Activity Insights (mengikuti filter range)
  let prospectsCreated = 0;
  let projectsCreated = 0;
  let prospectsConverted = 0;
  let paymentsRecorded = 0;

  for (const log of auditLogs) {
    if (log.action === 'prospect.created') prospectsCreated += 1;
    else if (log.action === 'project.created') projectsCreated += 1;
    else if (log.action === 'prospect.converted') prospectsConverted += 1;
    else if (log.action === 'payment.created') paymentsRecorded += 1;
  }

  const recentLogs = auditLogs.slice(0, 10);
  const actorIds = new Set<string>();
  for (const log of recentLogs) {
    if (log.actorId) actorIds.add(log.actorId.toString());
  }
  const users =
    actorIds.size > 0
      ? await User.find({ _id: mongoose.trusted({ $in: [...actorIds] }) })
          .select('name')
          .lean()
      : [];
  const userNames = new Map(users.map((u) => [String(u._id), u.name]));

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
      totalProjectsCount: projects.length,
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
      periodPaymentCount: periodPayments.length,
      byMethod,
      monthlyTrend,
    },
    activity: {
      summary: {
        totalEvents: auditLogs.length,
        prospectsCreated,
        projectsCreated,
        prospectsConverted,
        paymentsRecorded,
      },
      recent,
    },
  };
}