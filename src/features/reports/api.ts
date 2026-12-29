import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const reportRange = z.enum(['30d', '90d', '12m', 'all']);
const paymentMethod = z.enum(['bank_transfer', 'cash', 'e_wallet', 'qris', 'other']);

const dashboardReport = z.object({
  range: reportRange,
  generatedAt: z.string(),
  overview: z.object({
    activeProspectsCount: z.number(),
    activeProspectsValue: z.number(),
    wonProspectsCount: z.number(),
    lostProspectsCount: z.number(),
    winRate: z.number().nullable(),
    activeProjectsCount: z.number(),
    totalProjectsCount: z.number(),
    regularProjectsCount: z.number(),
    proBonoProjectsCount: z.number(),
    totalProjectValue: z.number(),
    totalPaid: z.number(),
    totalOutstanding: z.number(),
    collectionRate: z.number().nullable(),
  }),
  pipeline: z.object({
    stages: z.array(
      z.object({
        stageId: z.string(),
        name: z.string(),
        type: z.enum(['open', 'won', 'lost']),
        count: z.number(),
        totalValue: z.number(),
      }),
    ),
    byCategory: z.array(
      z.object({
        categoryId: z.string(),
        name: z.string(),
        count: z.number(),
        totalValue: z.number(),
      }),
    ),
    conversion: z.object({
      wonProspectsCount: z.number(),
      convertedProjectsCount: z.number(),
      unconvertedWonCount: z.number(),
      wonStageId: z.string().nullable(),
    }),
  }),
  projects: z.object({
    byStatus: z.array(
      z.object({
        statusId: z.string(),
        name: z.string(),
        type: z.enum(['active', 'completed', 'cancelled']),
        count: z.number(),
        totalValue: z.number(),
      }),
    ),
    byBusinessCategory: z.array(
      z.object({
        categoryId: z.string(),
        name: z.string(),
        count: z.number(),
        totalValue: z.number(),
      }),
    ),
    byCategory: z.object({
      regular: z.object({ count: z.number(), totalValue: z.number() }),
      pro_bono: z.object({ count: z.number(), totalValue: z.number() }),
    }),
    byPaymentStatus: z.object({
      unpaid: z.number(),
      partial: z.number(),
      paid: z.number(),
      n_a: z.number(),
    }),
  }),
  revenue: z.object({
    periodPaidTotal: z.number(),
    periodPaymentCount: z.number(),
    byMethod: z.array(
      z.object({
        method: paymentMethod,
        count: z.number(),
        totalAmount: z.number(),
      }),
    ),
    monthlyTrend: z.array(
      z.object({
        month: z.string(),
        totalAmount: z.number(),
        paymentCount: z.number(),
      }),
    ),
  }),
  activity: z.object({
    summary: z.object({
      totalEvents: z.number(),
      prospectsCreated: z.number(),
      projectsCreated: z.number(),
      prospectsConverted: z.number(),
      paymentsRecorded: z.number(),
    }),
    recent: z.array(
      z.object({
        id: z.string(),
        action: z.string(),
        entityType: z.string(),
        entityName: z.string().nullable(),
        targetPath: z.string().nullable(),
        amount: z.number().nullable(),
        actorName: z.string(),
        createdAt: z.string(),
      }),
    ),
  }),
});

export type ReportRange = z.infer<typeof reportRange>;
export type DashboardReport = z.infer<typeof dashboardReport>;

export const REPORT_RANGE_LABEL: Record<ReportRange, string> = {
  '30d': '30 hari terakhir',
  '90d': '90 hari terakhir',
  '12m': '12 bulan terakhir',
  all: 'Semua waktu',
};

const monthFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});

export function formatYearMonth(ym: string): string {
  const [year, month] = ym.split('-').map(Number);
  if (!year || !month) return ym;
  return monthFormatter.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const num = (abs / 1_000_000_000)
      .toFixed(abs % 1_000_000_000 === 0 ? 0 : 1)
      .replace('.', ',');
    return `${sign}Rp${num}M`;
  }
  if (abs >= 1_000_000) {
    const num = (abs / 1_000_000)
      .toFixed(abs % 1_000_000 === 0 ? 0 : 1)
      .replace('.', ',');
    return `${sign}Rp${num}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}Rp${abs}`;
}

export const reportsKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'reports'] as const;

export const dashboardReportQuery = (workspaceId: string, range: ReportRange) =>
  queryOptions({
    queryKey: [...reportsKey(workspaceId), 'dashboard', range],
    queryFn: async ({ signal }) =>
      (
        await api.request(
          `/workspaces/${workspaceId}/reports/dashboard?range=${encodeURIComponent(range)}`,
          {
            signal,
            schema: z.object({ report: dashboardReport }),
          },
        )
      ).report,
    placeholderData: keepPreviousData,
  });