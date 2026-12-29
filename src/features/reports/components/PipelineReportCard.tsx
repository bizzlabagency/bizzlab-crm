import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';

const STAGE_META = {
  open: { label: 'Berjalan', bar: 'bg-primary', dot: 'bg-primary' },
  won: { label: 'Menang', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  lost: { label: 'Kalah', bar: 'bg-slate-400', dot: 'bg-slate-400' },
} as const;

export function PipelineReportCard({
  pipeline,
  winRate,
}: {
  pipeline: DashboardReport['pipeline'];
  winRate: number | null;
}) {
  const maxCount = Math.max(1, ...pipeline.stages.map((s) => s.count));
  const maxCategoryCount = Math.max(1, ...pipeline.byCategory.map((c) => c.count));
  const totalProspects = pipeline.stages.reduce((sum, s) => sum + s.count, 0);

  const openTotal = pipeline.stages
    .filter((s) => s.type === 'open')
    .reduce((sum, s) => sum + s.count, 0);
  const wonTotal = pipeline.stages
    .filter((s) => s.type === 'won')
    .reduce((sum, s) => sum + s.count, 0);
  const lostTotal = pipeline.stages
    .filter((s) => s.type === 'lost')
    .reduce((sum, s) => sum + s.count, 0);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Laporan Pipeline Penjualan</h2>
          <p className="mt-0.5 text-xs text-muted">
            {totalProspects} prospek · Win rate {winRate !== null ? `${winRate}%` : '—'} ·{' '}
            {pipeline.conversion.convertedProjectsCount} dikonversi ke proyek
          </p>
        </div>
        <Link to="/prospects" className="text-sm font-medium text-primary underline">
          Lihat prospek
        </Link>
      </div>

      {totalProspects > 0 && (
        <div className="mt-4">
          <div className="flex h-2 overflow-hidden rounded-full bg-canvas">
            {openTotal > 0 && (
              <div
                className="bg-primary"
                style={{ width: `${(openTotal / totalProspects) * 100}%` }}
                title={`Berjalan: ${openTotal}`}
              />
            )}
            {wonTotal > 0 && (
              <div
                className="bg-emerald-500"
                style={{ width: `${(wonTotal / totalProspects) * 100}%` }}
                title={`Menang: ${wonTotal}`}
              />
            )}
            {lostTotal > 0 && (
              <div
                className="bg-slate-400"
                style={{ width: `${(lostTotal / totalProspects) * 100}%` }}
                title={`Kalah: ${lostTotal}`}
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Berjalan ({openTotal})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Menang ({wonTotal})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              Kalah ({lostTotal})
            </span>
          </div>
        </div>
      )}

      {pipeline.stages.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Pipeline belum memiliki tahap.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {pipeline.stages.map((stage) => {
            const meta = STAGE_META[stage.type];
            const widthPct =
              stage.count > 0 ? Math.max(4, Math.round((stage.count / maxCount) * 100)) : 0;
            return (
              <li key={stage.stageId}>
                <Link
                  to={`/prospects?stageId=${encodeURIComponent(stage.stageId)}`}
                  className="group -m-1.5 block rounded-lg p-1.5 transition-colors hover:bg-canvas"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="inline-flex min-w-0 items-center gap-2 font-medium group-hover:text-primary">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`} />
                      <span className="truncate">{stage.name}</span>
                      <span className="text-xs font-normal text-muted">({meta.label})</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {stage.count} · {formatRupiah(stage.totalValue)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
                    <div
                      className={`h-full rounded-full transition-all ${meta.bar}`}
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
          <p className="text-xs font-medium text-muted">Berdasarkan kategori prospek</p>
          <Link to="/categories?scope=prospect" className="text-xs font-medium text-primary underline">
            Kelola
          </Link>
        </div>
        {pipeline.byCategory.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada prospek berkategori.</p>
        ) : (
          <ul className="mt-2.5 grid gap-2.5">
            {pipeline.byCategory.map((cat) => {
              const widthPct = Math.max(
                6,
                Math.round((cat.count / maxCategoryCount) * 100),
              );
              const sharePct =
                totalProspects > 0 ? Math.round((cat.count / totalProspects) * 100) : 0;
              return (
                <li key={cat.categoryId}>
                  <Link
                    to={`/prospects?categoryId=${encodeURIComponent(cat.categoryId)}`}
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
                        className="h-full rounded-full bg-sky-500 transition-all"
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
    </Card>
  );
}
