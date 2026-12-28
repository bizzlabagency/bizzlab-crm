import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { formatRupiah } from '@/features/prospects/format';
import type { DashboardReport } from '@/features/reports/api';

const STAGE_TYPE_LABEL = {
  open: 'Berjalan',
  won: 'Menang',
  lost: 'Kalah',
} as const;

export function PipelineReportCard({
  pipeline,
  winRate,
}: {
  pipeline: DashboardReport['pipeline'];
  winRate: number | null;
}) {
  const maxCount = Math.max(1, ...pipeline.stages.map((s) => s.count));
  const totalProspects = pipeline.stages.reduce((sum, s) => sum + s.count, 0);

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

      {pipeline.stages.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Pipeline belum memiliki tahap.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {pipeline.stages.map((stage) => {
            const widthPct = stage.count > 0 ? Math.max(4, Math.round((stage.count / maxCount) * 100)) : 0;
            return (
              <li key={stage.stageId}>
                <Link
                  to={`/prospects?stageId=${encodeURIComponent(stage.stageId)}`}
                  className="group block rounded-lg p-1.5 -m-1.5 transition-colors hover:bg-canvas"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium group-hover:text-primary">
                      {stage.name}{' '}
                      <span className="text-xs font-normal text-muted">
                        ({STAGE_TYPE_LABEL[stage.type]})
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {stage.count} · {formatRupiah(stage.totalValue)}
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
    </Card>
  );
}