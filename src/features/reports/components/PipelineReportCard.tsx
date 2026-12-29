import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';
import {
  resolveCategoryTone,
  resolveStageTone,
  TONE_CLASSES,
} from '@/lib/semantic-badges';

const STAGE_LABEL = {
  open: 'Berjalan',
  won: 'Menang',
  lost: 'Kalah',
} as const;

const DEFAULT_STAGE_TONE = {
  open: 'primary',
  won: 'success',
  lost: 'neutral',
} as const;

function buildStyledStages(
  stages: DashboardReport['pipeline']['stages'],
  enhancedColors: boolean,
) {
  return stages.map((stage) => {
    const tone = enhancedColors
      ? resolveStageTone(stage.stageId, stages)
      : DEFAULT_STAGE_TONE[stage.type];
    const classes = TONE_CLASSES[tone];
    return {
      ...stage,
      label: STAGE_LABEL[stage.type],
      bar: classes.bar,
      dot: classes.dot,
      pill: classes.pill,
    };
  });
}

export function PipelineReportCard({
  pipeline,
  winRate,
  enhancedColors = false,
}: {
  pipeline: DashboardReport['pipeline'];
  winRate: number | null;
  enhancedColors?: boolean;
}) {
  const totalProspects = pipeline.stages.reduce((sum, s) => sum + s.count, 0);
  const totalCategoryValue = pipeline.byCategory.reduce(
    (sum, c) => sum + c.totalValue,
    0,
  );
  const styledStages = buildStyledStages(pipeline.stages, enhancedColors);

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
            {enhancedColors ? (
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
              totalProspects > 0 && stage.count > 0
                ? Math.max(4, Math.round((stage.count / totalProspects) * 100))
                : 0;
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
                      {enhancedColors ? (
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
            {pipeline.byCategory.map((cat) => {
              const sharePct =
                totalCategoryValue > 0
                  ? Math.round((cat.totalValue / totalCategoryValue) * 100)
                  : totalProspects > 0
                    ? Math.round((cat.count / totalProspects) * 100)
                    : 0;
              const widthPct =
                sharePct > 0
                  ? Math.max(2, sharePct)
                  : totalCategoryValue > 0 && cat.totalValue > 0
                    ? 2
                    : 0;
              const barColor = enhancedColors
                ? TONE_CLASSES[resolveCategoryTone(cat)].bar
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
                        {cat.count} · {formatRupiah(cat.totalValue)} ({sharePct}%)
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
