import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { PAYMENT_STATUS_LABEL, type PaymentStatus } from '@/features/payments/api';
import {
  PROJECT_CATEGORY_LABEL,
  PROJECT_STATUS_TYPE_LABEL,
} from '@/features/projects/api';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';
import {
  resolveCategoryTone,
  resolveProjectStatusTone,
  TONE_CLASSES,
} from '@/lib/semantic-badges';

const DEFAULT_STATUS_TONE = {
  active: 'primary',
  completed: 'success',
  cancelled: 'neutral',
} as const;

const PAYMENT_STATUS_STYLE: Record<
  PaymentStatus,
  { bar: string; dot: string; badge: string }
> = {
  paid: {
    bar: 'bg-success',
    dot: 'bg-success',
    badge: 'border-success-border bg-success-soft/75',
  },
  partial: {
    bar: 'bg-warning',
    dot: 'bg-warning',
    badge: 'border-warning-border bg-warning-soft/75',
  },
  unpaid: {
    bar: 'bg-danger',
    dot: 'bg-danger',
    badge: 'border-danger-border bg-danger-soft/75',
  },
  n_a: {
    bar: 'bg-muted/45',
    dot: 'bg-muted/60',
    badge: 'border-border bg-surface-alt/75',
  },
};

const PAYMENT_STATUS_ORDER: readonly PaymentStatus[] = ['paid', 'partial', 'unpaid', 'n_a'];

function buildStyledStatuses(
  statuses: DashboardReport['projects']['byStatus'],
  enhancedColors: boolean,
) {
  return statuses.map((status) => {
    const tone = enhancedColors
      ? resolveProjectStatusTone(status.statusId, statuses)
      : DEFAULT_STATUS_TONE[status.type];
    const classes = TONE_CLASSES[tone];
    return {
      ...status,
      bar: classes.bar,
      dot: classes.dot,
      pill: classes.pill,
    };
  });
}

export function ProjectPerformanceCard({
  projects,
  enhancedColors = false,
}: {
  projects: DashboardReport['projects'];
  enhancedColors?: boolean;
}) {
  const totalProjects =
    projects.byCategory.regular.count + projects.byCategory.pro_bono.count;
  const totalCategoryValue = projects.byBusinessCategory.reduce(
    (sum, c) => sum + c.totalValue,
    0,
  );
  const styledStatuses = buildStyledStatuses(projects.byStatus, enhancedColors);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Performa Proyek</h2>
          <p className="mt-0.5 text-xs text-muted">
            {PROJECT_CATEGORY_LABEL.regular}: {projects.byCategory.regular.count} (
            {formatRupiah(projects.byCategory.regular.totalValue)}) ·{' '}
            {PROJECT_CATEGORY_LABEL.pro_bono}: {projects.byCategory.pro_bono.count}
          </p>
        </div>
        <Link to="/projects" className="text-sm font-medium text-primary underline">
          Lihat proyek
        </Link>
      </div>

      {styledStatuses.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Status proyek belum disiapkan.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {styledStatuses.map((status) => {
            const widthPct =
              totalProjects > 0 && status.count > 0
                ? Math.max(4, Math.round((status.count / totalProjects) * 100))
                : 0;
            return (
              <li key={status.statusId}>
                <Link
                  to={`/projects?statusId=${encodeURIComponent(status.statusId)}`}
                  className="group -m-1.5 block rounded-lg p-1.5 transition-colors hover:bg-canvas"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="inline-flex min-w-0 items-center gap-2 font-medium group-hover:text-primary">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${status.dot}`} />
                      <span className="truncate">{status.name}</span>
                      {enhancedColors ? (
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${status.pill}`}
                        >
                          {PROJECT_STATUS_TYPE_LABEL[status.type]}
                        </span>
                      ) : (
                        <span className="text-xs font-normal text-muted">
                          ({PROJECT_STATUS_TYPE_LABEL[status.type]})
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      <strong className="font-semibold text-text">{status.count}</strong> ·{' '}
                      {formatRupiah(status.totalValue)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-alt">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${status.bar}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted">Berdasarkan kategori proyek</p>
          <Link
            to="/categories?scope=project"
            className="text-xs font-medium text-primary underline"
          >
            Kelola
          </Link>
        </div>
        {projects.byBusinessCategory.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada proyek berkategori.</p>
        ) : (
          <ul className="mt-2.5 grid gap-2.5">
            {projects.byBusinessCategory.map((cat) => {
              const sharePct =
                totalProjects > 0 ? Math.round((cat.count / totalProjects) * 100) : 0;
              const valueSharePct =
                totalCategoryValue > 0
                  ? Math.round((cat.totalValue / totalCategoryValue) * 100)
                  : sharePct;
              const widthPct =
                valueSharePct > 0
                  ? Math.max(2, valueSharePct)
                  : totalCategoryValue > 0 && cat.totalValue > 0
                    ? 2
                    : 0;
              const barColor = enhancedColors
                ? TONE_CLASSES[resolveCategoryTone(cat)].bar
                : 'bg-primary';
              return (
                <li key={cat.categoryId}>
                  <Link
                    to={`/projects?categoryId=${encodeURIComponent(cat.categoryId)}`}
                    className="group -m-1.5 block rounded-lg p-1.5 transition-colors hover:bg-canvas"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium group-hover:text-primary">
                        {cat.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted tabular-nums">
                        {cat.count} · {formatRupiah(cat.totalValue)} ({valueSharePct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-alt">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-xs font-medium text-muted">Status pembayaran proyek</p>
        {totalProjects > 0 && (
          <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-alt">
            {PAYMENT_STATUS_ORDER.map((key) => {
              const count = projects.byPaymentStatus[key];
              if (count === 0) return null;
              return (
                <div
                  key={key}
                  className={`${PAYMENT_STATUS_STYLE[key].bar} transition-all duration-300`}
                  style={{ width: `${(count / totalProjects) * 100}%` }}
                  title={`${PAYMENT_STATUS_LABEL[key]}: ${count}`}
                />
              );
            })}
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PAYMENT_STATUS_ORDER.map((key) => (
            <Link
              key={key}
              to={`/payments?paymentStatus=${key}`}
              className={`rounded-lg border px-3 py-2 text-center transition-opacity hover:opacity-85 ${PAYMENT_STATUS_STYLE[key].badge}`}
            >
              <span className="bizzlab-kpi-value block text-lg font-semibold tabular-nums">
                {projects.byPaymentStatus[key]}
              </span>
              <span className="mt-0.5 inline-flex items-center justify-center gap-1.5 text-xs leading-tight text-muted">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${PAYMENT_STATUS_STYLE[key].dot}`} />
                <span className="whitespace-nowrap">{PAYMENT_STATUS_LABEL[key]}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}
