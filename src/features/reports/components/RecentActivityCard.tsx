import { FolderKanban, SlidersHorizontal, Users, Wallet } from 'lucide-react';
import { Link } from 'react-router';

import { Card } from '@/components/ui/Card';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import {
  REPORT_RANGE_LABEL,
  type DashboardReport,
  type ReportRange,
} from '@/features/reports/api';

const ACTION_LABEL: Record<string, string> = {
  'prospect.created': 'menambahkan prospek',
  'prospect.updated': 'mengubah prospek',
  'prospect.deleted': 'menghapus prospek',
  'prospect.converted': 'mengonversi prospek',
  'project.created': 'menambahkan proyek',
  'project.converted_from_prospect': 'membuat proyek dari prospek',
  'project.updated': 'mengubah proyek',
  'project.deleted': 'menghapus proyek',
  'payment.created': 'mencatat pembayaran',
  'payment.updated': 'mengubah pembayaran',
  'payment.deleted': 'menghapus pembayaran',
  'stage.created': 'menambahkan tahap pipeline',
  'stage.updated': 'mengubah tahap pipeline',
  'stage.deleted': 'menghapus tahap pipeline',
  'project_status.created': 'menambahkan status proyek',
  'project_status.updated': 'mengubah status proyek',
  'project_status.deleted': 'menghapus status proyek',
  'category.created': 'menambahkan kategori',
  'category.updated': 'mengubah kategori',
  'category.deleted': 'menghapus kategori',
};

function EntityBadge({ entityType }: { entityType: string }) {
  if (entityType === 'prospect') {
    return (
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
        <Users size={14} aria-hidden />
      </span>
    );
  }
  if (entityType === 'project') {
    return (
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
        <FolderKanban size={14} aria-hidden />
      </span>
    );
  }
  if (entityType === 'payment') {
    return (
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
        <Wallet size={14} aria-hidden />
      </span>
    );
  }
  return (
    <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-canvas text-muted">
      <SlidersHorizontal size={14} aria-hidden />
    </span>
  );
}

export function RecentActivityCard({
  activity,
  range,
}: {
  activity: DashboardReport['activity'];
  range: ReportRange;
}) {
  const counters = [
    {
      label: 'Prospek baru',
      count: activity.summary.prospectsCreated,
      tone: 'border-sky-200/70 bg-sky-50/50',
    },
    {
      label: 'Proyek baru',
      count: activity.summary.projectsCreated,
      tone: 'border-indigo-200/70 bg-indigo-50/50',
    },
    {
      label: 'Konversi',
      count: activity.summary.prospectsConverted,
      tone: 'border-emerald-200/70 bg-emerald-50/50',
    },
    {
      label: 'Pembayaran',
      count: activity.summary.paymentsRecorded,
      tone: 'border-amber-200/70 bg-amber-50/50',
    },
  ] as const;

  return (
    <Card className="p-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold">Insight Aktivitas Bisnis</h2>
        <p className="mt-0.5 text-xs text-muted">
          {REPORT_RANGE_LABEL[range]} · {activity.summary.totalEvents} kejadian tercatat
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {counters.map(({ label, count, tone }) => (
          <div
            key={label}
            className={`rounded-lg border px-3 py-2 text-center ${tone}`}
          >
            <span className="block text-lg font-semibold tabular-nums">{count}</span>
            <span className="block text-xs text-muted">{label}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-xs font-medium text-muted">Aktivitas terbaru</p>
        {activity.recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Belum ada aktivitas pada periode ini.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border text-sm">
            {activity.recent.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <EntityBadge entityType={item.entityType} />
                <div className="min-w-0 flex-1">
                  <p className="break-words">
                    <span className="font-medium">{item.actorName}</span>{' '}
                    {ACTION_LABEL[item.action] ?? item.action}
                    {item.entityName && (
                      <>
                        {' '}
                        {item.targetPath ? (
                          <Link
                            to={item.targetPath}
                            className="font-medium text-primary underline"
                          >
                            {item.entityName}
                          </Link>
                        ) : (
                          <span className="font-medium">{item.entityName}</span>
                        )}
                      </>
                    )}
                    {item.amount !== null && (
                      <span className="font-medium text-emerald-700 tabular-nums">
                        {' '}
                        — {formatRupiah(item.amount)}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
