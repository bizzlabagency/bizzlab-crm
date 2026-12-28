import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { PAYMENT_STATUS_LABEL, type PaymentStatus } from '@/features/payments/api';
import {
  PROJECT_CATEGORY_LABEL,
  PROJECT_STATUS_TYPE_LABEL,
} from '@/features/projects/api';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';

const PAYMENT_STATUS_ORDER: readonly PaymentStatus[] = ['unpaid', 'partial', 'paid', 'n_a'];

export function ProjectPerformanceCard({
  projects,
}: {
  projects: DashboardReport['projects'];
}) {
  const maxCount = Math.max(1, ...projects.byStatus.map((s) => s.count));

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
            const widthPct =
              status.count > 0 ? Math.max(4, Math.round((status.count / maxCount) * 100)) : 0;
            return (
              <li key={status.statusId}>
                <Link
                  to={`/projects?statusId=${encodeURIComponent(status.statusId)}`}
                  className="group block rounded-lg p-1.5 -m-1.5 transition-colors hover:bg-canvas"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium group-hover:text-primary">
                      {status.name}{' '}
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
                      className="h-full rounded-full bg-primary transition-all"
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
        <p className="text-xs font-medium text-muted">Status pembayaran proyek</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PAYMENT_STATUS_ORDER.map((key) => (
            <Link
              key={key}
              to={`/payments?paymentStatus=${key}`}
              className="rounded-lg border border-border bg-canvas/60 px-3 py-2 text-center transition-colors hover:bg-canvas"
            >
              <span className="block text-lg font-semibold tabular-nums">
                {projects.byPaymentStatus[key]}
              </span>
              <span className="block text-xs text-muted">{PAYMENT_STATUS_LABEL[key]}</span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}