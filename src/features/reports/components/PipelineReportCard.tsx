import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';

const STAGE_META = {
  open: {
    label: 'Berjalan',
    bar: 'bg-primary',
    dot: 'bg-primary',
    pill: 'border-primary/20 bg-primary-soft text-primary',
  },
  won: {
    label: 'Menang',
    bar: 'bg-success',
    dot: 'bg-success',
    pill: 'border-success-border bg-success-soft text-success',
  },
  lost: {
    label: 'Kalah',
    bar: 'bg-muted/60',
    dot: 'bg-muted/60',
    pill: 'border-border bg-surface-alt text-muted',
  },
} as const;

// Palet progresif tiap tahap open pada Tema Pro Studio (acuan visual Landing Page).
const PRO_OPEN_PALETTE = [
  {
    bar: 'bg-info',
    dot: 'bg-info',
    pill: 'border-info-border bg-info-soft text-info',
  },
  {
    bar: 'bg-primary',
    dot: 'bg-primary',
    pill: 'border-primary/20 bg-primary-soft text-primary',
  },
  {
    bar: 'bg-violet',
    dot: 'bg-violet',
    pill: 'border-violet-border bg-violet-soft text-violet',
  },
  {
    bar: 'bg-warning',
    dot: 'bg-warning',
    pill: 'border-warning-border bg-warning-soft text-warning',
  },
  {
    bar: 'bg-teal',
    dot: 'bg-teal',
    pill: 'border-teal-border bg-teal-soft text-teal',
  },
] as const;

const PRO_CATEGORY_BARS = [
  'bg-info',
  'bg-primary',
  'bg-violet',
  'bg-teal',
  'bg-warning',
] as const;

function buildStyledStages(
  stages: DashboardReport['pipeline']['stages'],
  proStudio: boolean,
) {
  let openIndex = 0;
  return stages.map((stage) => {
    const base = STAGE_META[stage.type];
    if (proStudio && stage.type === 'open') {
      const palette =
        PRO_OPEN_PALETTE[openIndex % PRO_OPEN_PALETTE.length] ?? base;
      openIndex += 1;
      return {
        ...stage,
        label: base.label,
        bar: palette.bar,
        dot: palette.dot,
        pill: palette.pill,
      };
    }
    return {
      ...stage,
      label: base.label,
      bar: base.bar,
      dot: base.dot,
      pill: base.pill,
    };
  });
}

export function PipelineReportCard({
  pipeline,
  winRate,
  proStudio = false,
}: {
  pipeline: DashboardReport['pipeline'];
  winRate: number | null;
  proStudio?: boolean;
}) {
  const maxCount = Math.max(1, ...pipeline.stages.map((s) => s.count));
  const maxCategoryCount = Math.max(1, ...pipeline.byCategory.map((c) => c.count));
  const totalProspects = pipeline.stages.reduce((sum, s) => sum + s.count, 0);
  const styledStages = buildStyledStages(pipeline.stages, proStudio);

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
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-alt">
            {proStudio ? (
              styledStages.map((stage) =>
                stage.count > 0 ? (
                  <div
                    key={stage.stageId}
                    className={`${stage.bar} transition-all duration-300`}
                    style={{ width: `${(stage.count / totalProspects) * 100}%` }}
                    title={`${stage.name}: ${stage.count}`}
                  />
                ) : null,
              )
            ) : (
              <>
                {openTotal > 0 && (
                  <div
                    className="bg-primary transition-all duration-300"
                    style={{ width: `${(openTotal / totalProspects) * 100}%` }}
                    title={`Berjalan: ${openTotal}`}
                  />
                )}
                {wonTotal > 0 && (
                  <div
                    className="bg-success transition-all duration-300"
                    style={{ width: `${(wonTotal / totalProspects) * 100}%` }}
                    title={`Menang: ${wonTotal}`}
                  />
                )}
                {lostTotal > 0 && (
                  <div
                    className="bg-muted/60 transition-all duration-300"
                    style={{ width: `${(lostTotal / totalProspects) * 100}%` }}
                    title={`Kalah: ${lostTotal}`}
                  />
                )}
              </>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Berjalan ({openTotal})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" />
              Menang ({wonTotal})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-muted/60" />
              Kalah ({lostTotal})
            </span>
          </div>
        </div>
      )}

      {styledStages.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Pipeline belum memiliki tahap.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {styledStages.map((stage) => {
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
                      <span className={`h-2 w-2 shrink-0 rounded-full ${stage.dot}`} />
                      <span className="truncate">{stage.name}</span>
                      {proStudio ? (
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${stage.pill}`}
                        >
                          {stage.label}
                        </span>
                      ) : (
                        <span className="text-xs font-normal text-muted">
                          ({stage.label})
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      <strong className="font-semibold text-text">{stage.count}</strong> ·{' '}
                      {formatRupiah(stage.totalValue)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-alt">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${stage.bar}`}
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
          <Link
            to="/categories?scope=prospect"
            className="text-xs font-medium text-primary underline"
          >
            Kelola
          </Link>
        </div>
        {pipeline.byCategory.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada prospek berkategori.</p>
        ) : (
          <ul className="mt-2.5 grid gap-2.5">
            {pipeline.byCategory.map((cat, idx) => {
              const widthPct = Math.max(
                6,
                Math.round((cat.count / maxCategoryCount) * 100),
              );
              const sharePct =
                totalProspects > 0 ? Math.round((cat.count / totalProspects) * 100) : 0;
              const barColor = proStudio
                ? PRO_CATEGORY_BARS[idx % PRO_CATEGORY_BARS.length]
                : 'bg-info';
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
    </Card>
  );
}
