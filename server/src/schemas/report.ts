import { z } from 'zod';

export const REPORT_RANGES = ['30d', '90d', '12m', 'all'] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];

export const dashboardReportQuery = z.strictObject({
  range: z.enum(REPORT_RANGES).default('12m'),
});
export type DashboardReportQuery = z.infer<typeof dashboardReportQuery>;