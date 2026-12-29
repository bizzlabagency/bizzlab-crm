import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { followUpsQuery } from '@/features/notifications/api';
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
import { isEnhancedTheme } from '@/lib/semantic-badges';

const VALID_RANGES = new Set<ReportRange>(['30d', '90d', '12m', 'all']);
const RANGE_TABS: ReadonlyArray<{ value: ReportRange; shortLabel: string }> = [
  { value: '30d', shortLabel: '30 Hari' },
  { value: '90d', shortLabel: '90 Hari' },
  { value: '12m', shortLabel: '12 Bulan' },
  { value: 'all', shortLabel: 'Semua' },
];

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
  const isProStudio = user?.theme === 'pro';
  const enhancedColors = isEnhancedTheme(user?.theme);

  const reportQuery = useQuery(dashboardReportQuery(active.id, range));
  const followUpQuery = useQuery(followUpsQuery(active.id, 'mine'));
  const report = reportQuery.data;

  const setRange = (next: ReportRange) => {
    setParams(next === '12m' ? {} : { range: next }, { replace: true });
  };

  const overdueFollowUps = followUpQuery.data?.counts.overdue ?? 0;
  const todayFollowUps = followUpQuery.data?.counts.today ?? 0;
  const unconvertedWon = report?.pipeline.conversion.unconvertedWonCount ?? 0;
  const wonStageId = report?.pipeline.conversion.wonStageId ?? null;
  const unpaidProjects = report
    ? report.projects.byPaymentStatus.unpaid + report.projects.byPaymentStatus.partial
    : 0;
  const totalOutstanding = report?.overview.totalOutstanding ?? 0;

  const hasAlerts =
    overdueFollowUps > 0 ||
    todayFollowUps > 0 ||
    unconvertedWon > 0 ||
    (unpaidProjects > 0 && totalOutstanding > 0);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Halo, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Ringkasan performa bisnis workspace {active.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isProStudio ? (
            <div
              role="group"
              aria-label="Periode laporan"
              className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
            >
              {RANGE_TABS.map((tab) => {
                const activeTab = range === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={activeTab}
                    onClick={() => setRange(tab.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      activeTab
                        ? 'bg-primary text-on-primary shadow-xs'
                        : 'text-muted hover:bg-surface-alt hover:text-text'
                    }`}
                  >
                    {tab.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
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
            </>
          )}
          <Button
            variant="secondary"
            isLoading={reportQuery.isFetching && !reportQuery.isPending}
            onClick={() =>
              void Promise.all([reportQuery.refetch(), followUpQuery.refetch()])
            }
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

      {report && (
        <section
          aria-label="Perlu perhatian"
          className="bizzlab-card mt-5 rounded-xl border border-border bg-surface p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Perlu Perhatian Hari Ini
            </p>
            {!hasAlerts && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                <CheckCircle2 size={14} aria-hidden />
                Semua aman — tidak ada tindak lanjut mendesak
              </span>
            )}
          </div>

          {hasAlerts && (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {overdueFollowUps > 0 && (
                <Link
                  to="/notifications?tab=followups"
                  className="inline-flex items-center gap-2 rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger transition-opacity hover:opacity-90"
                >
                  <AlertTriangle size={14} aria-hidden />
                  <span>{overdueFollowUps} follow-up terlambat</span>
                  <ArrowRight size={13} aria-hidden />
                </Link>
              )}

              {todayFollowUps > 0 && (
                <Link
                  to="/notifications?tab=followups"
                  className="inline-flex items-center gap-2 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-xs font-medium text-warning transition-opacity hover:opacity-90"
                >
                  <Clock size={14} aria-hidden />
                  <span>{todayFollowUps} follow-up hari ini</span>
                  <ArrowRight size={13} aria-hidden />
                </Link>
              )}

              {unconvertedWon > 0 && (
                <Link
                  to={
                    wonStageId
                      ? `/prospects?stageId=${encodeURIComponent(wonStageId)}`
                      : '/prospects'
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-success-border bg-success-soft px-3 py-2 text-xs font-medium text-success transition-opacity hover:opacity-90"
                >
                  <Sparkles size={14} aria-hidden />
                  <span>{unconvertedWon} prospek Won siap dikonversi ke proyek</span>
                  <ArrowRight size={13} aria-hidden />
                </Link>
              )}

              {unpaidProjects > 0 && totalOutstanding > 0 && (
                <Link
                  to="/payments?sort=outstanding"
                  className="inline-flex items-center gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-xs font-medium text-info transition-opacity hover:opacity-90"
                >
                  <Wallet size={14} aria-hidden />
                  <span className="tabular-nums">
                    {unpaidProjects} proyek belum lunas · {formatRupiah(totalOutstanding)}
                  </span>
                  <ArrowRight size={13} aria-hidden />
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/prospects" className="group block">
          <Card className="bizzlab-card-interactive h-full p-5 group-hover:border-primary/40 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">Prospek aktif</p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-info-soft text-info">
                <Users size={16} aria-hidden />
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <p className="bizzlab-kpi-value text-2xl font-bold tabular-nums">
                {report ? report.overview.activeProspectsCount : '—'}
              </p>
              {report && report.overview.winRate !== null && (
                <span className="rounded-full border border-success-border bg-success-soft px-2 py-0.5 text-xs font-semibold text-success tabular-nums">
                  Win {report.overview.winRate}%
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted tabular-nums">
              {report
                ? `Potensi ${formatRupiah(report.overview.activeProspectsValue)}`
                : 'Memuat…'}
            </p>
          </Card>
        </Link>

        <Link to="/projects" className="group block">
          <Card className="bizzlab-card-interactive h-full p-5 group-hover:border-primary/40 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">Proyek berjalan</p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <FolderKanban size={16} aria-hidden />
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <p className="bizzlab-kpi-value text-2xl font-bold tabular-nums">
                {report ? report.overview.activeProjectsCount : '—'}
              </p>
              {report && (
                <span className="text-xs text-muted tabular-nums">
                  / {report.overview.totalProjectsCount} total
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted">
              {report
                ? `${report.overview.regularProjectsCount} Reguler · ${report.overview.proBonoProjectsCount} Pro Bono`
                : 'Memuat…'}
            </p>
          </Card>
        </Link>

        <Link to="/payments" className="group block">
          <Card className="bizzlab-card-interactive h-full p-5 group-hover:border-primary/40 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">Total dibayar</p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-success-soft text-success">
                <CheckCircle2 size={16} aria-hidden />
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
              <p className="bizzlab-kpi-value text-2xl font-bold tabular-nums">
                {report ? formatRupiah(report.overview.totalPaid) : '—'}
              </p>
              {report && report.overview.collectionRate !== null && (
                <span className="rounded-full border border-success-border bg-success-soft px-2 py-0.5 text-xs font-semibold text-success tabular-nums">
                  {report.overview.collectionRate}%
                </span>
              )}
            </div>
            {report && report.overview.collectionRate !== null ? (
              <div className="mt-2">
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-alt">
                  <div
                    className="h-full rounded-full bg-success transition-all duration-300"
                    style={{ width: `${Math.min(100, report.overview.collectionRate)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted tabular-nums">
                  Dari kontrak {formatRupiah(report.overview.totalProjectValue)}
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-muted">
                {report ? 'Belum ada nilai kontrak' : 'Memuat…'}
              </p>
            )}
          </Card>
        </Link>

        <Link to="/payments?sort=outstanding" className="group block">
          <Card className="bizzlab-card-interactive h-full p-5 group-hover:border-primary/40 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">Sisa tagihan</p>
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  totalOutstanding > 0
                    ? 'bg-warning-soft text-warning'
                    : 'bg-success-soft text-success'
                }`}
              >
                <Wallet size={16} aria-hidden />
              </span>
            </div>
            <p className="bizzlab-kpi-value mt-2.5 text-2xl font-bold tabular-nums">
              {report ? formatRupiah(report.overview.totalOutstanding) : '—'}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {report
                ? unpaidProjects > 0
                  ? `${unpaidProjects} proyek menunggu pelunasan`
                  : 'Seluruh proyek kontrak sudah lunas'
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
            enhancedColors={enhancedColors}
          />
          <ProjectPerformanceCard
            projects={report.projects}
            enhancedColors={enhancedColors}
          />
          <RevenueReportCard
            revenue={report.revenue}
            range={range}
            proStudio={isProStudio}
          />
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
