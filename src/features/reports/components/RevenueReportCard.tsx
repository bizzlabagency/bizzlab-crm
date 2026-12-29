import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { PAYMENT_METHOD_LABEL } from '@/features/payments/api';
import { formatRupiah } from '@/features/prospects/format';
import {
  formatCompactRupiah,
  formatYearMonth,
  REPORT_RANGE_LABEL,
  type DashboardReport,
  type ReportRange,
} from '@/features/reports/api';

const PRO_METHOD_BARS = [
  'bg-success',
  'bg-primary',
  'bg-info',
  'bg-violet',
  'bg-warning',
] as const;

export function RevenueReportCard({
  revenue,
  range,
  proStudio = false,
}: {
  revenue: DashboardReport['revenue'];
  range: ReportRange;
  proStudio?: boolean;
}) {
  const maxMonthAmount = Math.max(1, ...revenue.monthlyTrend.map((m) => m.totalAmount));
  const hasMonthlyData = revenue.monthlyTrend.some((m) => m.totalAmount > 0);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Laporan Pendapatan &amp; Pembayaran</h2>
          <p className="mt-0.5 text-xs text-muted">
            {REPORT_RANGE_LABEL[range]} ·{' '}
            <span className="font-medium text-text tabular-nums">
              {formatRupiah(revenue.periodPaidTotal)}
            </span>{' '}
            ({revenue.periodPaymentCount} transaksi)
          </p>
        </div>
        <Link to="/payments" className="text-sm font-medium text-primary underline">
          Lihat pembayaran
        </Link>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted">Tren pembayaran bulanan</p>
          {proStudio && hasMonthlyData && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
              Puncak tersorot
            </span>
          )}
        </div>
        {!hasMonthlyData ? (
          <p className="mt-3 rounded-lg border border-border bg-canvas/50 p-4 text-sm text-muted">
            Belum ada pembayaran tercatat pada periode ini.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto pb-1">
            <div className="flex h-48 min-w-max items-end gap-2.5 border-b border-border pb-2">
              {revenue.monthlyTrend.map((point) => {
                const heightPct =
                  point.totalAmount > 0
                    ? Math.max(10, Math.round((point.totalAmount / maxMonthAmount) * 100))
                    : 0;
                const isPeak = point.totalAmount > 0 && point.totalAmount === maxMonthAmount;
                const label = formatYearMonth(point.month);
                return (
                  <div
                    key={point.month}
                    className="group flex h-full w-14 flex-col items-center justify-end gap-1"
                    title={`${label}: ${formatRupiah(point.totalAmount)} (${point.paymentCount} transaksi)`}
                  >
                    <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
                      {point.totalAmount > 0 && (
                        <span
                          className={`text-[10px] tabular-nums whitespace-nowrap ${
                            isPeak ? 'font-semibold text-text' : 'font-medium text-muted'
                          }`}
                        >
                          {formatCompactRupiah(point.totalAmount)}
                        </span>
                      )}
                      <div
                        className={`w-8 rounded-t-md transition-all duration-300 ${
                          proStudio
                            ? isPeak
                              ? 'bg-primary shadow-[0_4px_12px_rgba(65,50,205,0.28)]'
                              : 'bg-primary/25 group-hover:bg-primary/50'
                            : isPeak
                              ? 'bg-success'
                              : 'bg-primary/80 group-hover:bg-primary'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        aria-label={`${label} ${formatRupiah(point.totalAmount)}`}
                      />
                    </div>
                    <span className="pt-1 text-[11px] text-muted whitespace-nowrap">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-xs font-medium text-muted">Berdasarkan metode pembayaran</p>
        {revenue.byMethod.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada transaksi pada periode ini.</p>
        ) : (
          <ul className="mt-2.5 grid gap-2.5 text-sm">
            {revenue.byMethod.map((item, idx) => {
              const pct =
                revenue.periodPaidTotal > 0
                  ? Math.round((item.totalAmount / revenue.periodPaidTotal) * 100)
                  : 0;
              const barColor = proStudio
                ? PRO_METHOD_BARS[idx % PRO_METHOD_BARS.length]
                : 'bg-success';
              return (
                <li key={item.method}>
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      {PAYMENT_METHOD_LABEL[item.method]}{' '}
                      <span className="text-xs text-muted">
                        ({item.count} · {pct}%)
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatRupiah(item.totalAmount)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-alt">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
