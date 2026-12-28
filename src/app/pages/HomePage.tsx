import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { formatRupiah } from '@/features/prospects/format';
import {
  dashboardReportQuery,
  REPORT_RANGE_LABEL,
  type ReportRange,
} from '@/features/reports/api';
import { PipelineReportCard } from '@/features/reports/components/PipelineReportCard';
import { ProjectPerformanceCard } from '@/features/reports/components/ProjectPerformanceCard';
import { RecentActivityCard } from '@/features/reports/components/RecentActivityCard';
import { RevenueReportCard } from '@/features/reports/components/RevenueReportCard';
import { useWorkspace } from '@/features/workspace/context';

const VALID_RANGES = new Set<ReportRange>(['30d', '90d', '12m', 'all']);

export function HomePage() {
  const { active } = useWorkspace();
  // key: reset state saat berpindah workspace.
  return <Dashboard key={active.id} />;
}

function Dashboard() {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const [params, setParams] = useSearchParams();
  const rawRange = params.get('range') as ReportRange | null;
  const range: ReportRange = rawRange && VALID_RANGES.has(rawRange) ? rawRange : '12m';

  const reportQuery = useQuery(dashboardReportQuery(active.id, range));
  const report = reportQuery.data;

  const setRange = (next: ReportRange) => {
    setParams(next === '12m' ? {} : { range: next }, { replace: true });
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Halo, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Ringkasan performa bisnis workspace {active.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="dashboard-range">
            Periode laporan
          </label>
          <select
            id="dashboard-range"
            value={range}
            onChange={(e) => setRange(e.target.value as ReportRange)}
            className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
          >
            {Object.entries(REPORT_RANGE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            isLoading={reportQuery.isFetching && !reportQuery.isPending}
            onClick={() => void reportQuery.refetch()}
          >
            Muat ulang
          </Button>
        </div>
      </div>

      {reportQuery.error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-danger">
          <p>{getErrorMessage(reportQuery.error)}</p>
          <Button variant="secondary" onClick={() => void reportQuery.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/prospects" className="block">
          <Card className="h-full p-5 transition-colors hover:bg-canvas/50 sm:p-5">
            <p className="text-sm text-muted">Prospek aktif</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {report ? report.overview.activeProspectsCount : '—'}
            </p>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {report
                ? `Potensi ${formatRupiah(report.overview.activeProspectsValue)}`
                : 'Memuat…'}
            </p>
          </Card>
        </Link>

        <Link to="/projects" className="block">
          <Card className="h-full p-5 transition-colors hover:bg-canvas/50 sm:p-5">
            <p className="text-sm text-muted">Proyek berjalan</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {report ? report.overview.activeProjectsCount : '—'}
            </p>
            <p className="mt-1 text-xs text-muted">
              {report
                ? `Dari ${report.overview.totalProjectsCount} proyek (${report.overview.proBonoProjectsCount} Pro Bono)`
                : 'Memuat…'}
            </p>
          </Card>
        </Link>

        <Link to="/payments" className="block">
          <Card className="h-full p-5 transition-colors hover:bg-canvas/50 sm:p-5">
            <p className="text-sm text-muted">Total dibayar</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {report ? formatRupiah(report.overview.totalPaid) : '—'}
            </p>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {report
                ? report.overview.collectionRate !== null
                  ? `${report.overview.collectionRate}% dari ${formatRupiah(report.overview.totalProjectValue)}`
                  : 'Belum ada nilai kontrak'
                : 'Memuat…'}
            </p>
          </Card>
        </Link>

        <Link to="/payments?sort=outstanding" className="block">
          <Card className="h-full p-5 transition-colors hover:bg-canvas/50 sm:p-5">
            <p className="text-sm text-muted">Sisa tagihan</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {report ? formatRupiah(report.overview.totalOutstanding) : '—'}
            </p>
            <p className="mt-1 text-xs text-muted">
              {report
                ? `${report.projects.byPaymentStatus.unpaid + report.projects.byPaymentStatus.partial} proyek belum lunas`
                : 'Memuat…'}
            </p>
          </Card>
        </Link>
      </div>

      {report ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <PipelineReportCard
            pipeline={report.pipeline}
            winRate={report.overview.winRate}
          />
          <ProjectPerformanceCard projects={report.projects} />
          <RevenueReportCard revenue={report.revenue} range={range} />
          <RecentActivityCard activity={report.activity} range={range} />
        </div>
      ) : (
        !reportQuery.error && (
          <p className="mt-6 text-sm text-muted">Memuat laporan bisnis…</p>
        )
      )}
    </>
  );
}