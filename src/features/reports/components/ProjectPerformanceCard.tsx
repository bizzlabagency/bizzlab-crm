import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { PAYMENT_STATUS_LABEL, type PaymentStatus } from '@/features/payments/api';
import {
  PROJECT_CATEGORY_LABEL,
  PROJECT_STATUS_TYPE_LABEL,
} from '@/features/projects/api';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';

const STATUS_STYLE = {
  active: { bar: 'bg-primary', dot: 'bg-primary' },
  completed: { bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  cancelled: { bar: 'bg-slate-400', dot: 'bg-slate-400' },
} as const;

const PAYMENT_STATUS_STYLE: Record<
  PaymentStatus,
  { bar: string; dot: string; badge: string }
> = {
  paid: {
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-200/70 bg-emerald-50/50',
  },
  partial: {
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
    badge: 'border-amber-200/70 bg-amber-50/50',
  },
  unpaid: {
    bar: 'bg-rose-500',
    dot: 'bg-rose-500',
    badge: 'border-rose-200/70 bg-rose-50/50',
  },
  n_a: {
    bar: 'bg-slate-300',
    dot: 'bg-slate-400',
    badge: 'border-border bg-canvas/60',
  },
};

const PAYMENT_STATUS_ORDER: readonly PaymentStatus[] = ['paid', 'partial', 'unpaid', 'n_a'];

export function ProjectPerformanceCard({
  projects,
}: {
  projects: DashboardReport['projects'];
}) {
  const maxCount = Math.max(1, ...projects.byStatus.map((s) => s.count));
  const maxCategoryCount = Math.max(
    1,
    ...projects.byBusinessCategory.map((c) => c.count),
  );
  const totalProjects =
    projects.byCategory.regular.count + projects.byCategory.pro_bono.count;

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

      {projects.byStatus.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Status proyek belum disiapkan.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {projects.byStatus.map((status) => {
            const style = STATUS_STYLE[status.type];
            const widthPct =
              status.count > 0 ? Math.max(4, Math.round((status.count / maxCount) * 100)) : 0;
            return (
              <li key={status.statusId}>
                <Link
                  to={`/projects?statusId=${encodeURIComponent(status.statusId)}`}
                  className="group -m-1.5 block rounded-lg p-1.5 transition-colors hover:bg-canvas"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="inline-flex min-w-0 items-center gap-2 font-medium group-hover:text-primary">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                      <span className="truncate">{status.name}</span>
                      <span className="text-xs font-normal text-muted">
                        ({PROJECT_STATUS_TYPE_LABEL[status.type]})
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {status.count} · {formatRupiah(status.totalValue)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
                    <div
                      className={`h-full rounded-full transition-all ${style.bar}`}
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
          <Link to="/categories?scope=project" className="text-xs font-medium text-primary underline">
            Kelola
          </Link>
        </div>
        {projects.byBusinessCategory.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada proyek berkategori.</p>
        ) : (
          <ul className="mt-2.5 grid gap-2.5">
            {projects.byBusinessCategory.map((cat) => {
              const widthPct = Math.max(
                6,
                Math.round((cat.count / maxCategoryCount) * 100),
              );
              const sharePct =
                totalProjects > 0 ? Math.round((cat.count / totalProjects) * 100) : 0;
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
                        {cat.count} ({sharePct}%) · {formatRupiah(cat.totalValue)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all"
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
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-canvas">
            {PAYMENT_STATUS_ORDER.map((key) => {
              const count = projects.byPaymentStatus[key];
              if (count === 0) return null;
              return (
                <div
                  key={key}
                  className={PAYMENT_STATUS_STYLE[key].bar}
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
              className={`rounded-lg border px-3 py-2 text-center transition-colors hover:bg-canvas ${PAYMENT_STATUS_STYLE[key].badge}`}
            >
              <span className="block text-lg font-semibold tabular-nums">
                {projects.byPaymentStatus[key]}
              </span>
              <span className="mt-0.5 inline-flex items-center justify-center gap-1 text-xs text-muted">
                <span className={`h-1.5 w-1.5 rounded-full ${PAYMENT_STATUS_STYLE[key].dot}`} />
                {PAYMENT_STATUS_LABEL[key]}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}
