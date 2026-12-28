import { useQuery } from '@tanstack/react-query';

import { getErrorMessage } from '@/features/auth/error-message';
import { activitiesQuery } from '@/features/prospects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';

const ACTION: Record<string, string> = {
  'prospect.created': 'menambahkan prospek',
  'prospect.updated': 'mengubah prospek',
  'prospect.stage_removed': 'menghapus tahap, prospek dipindahkan',
};
const FIELD: Record<string, string> = {
  name: 'Nama',
  company: 'Perusahaan',
  email: 'Email',
  phone: 'Telepon',
  stageId: 'Tahap',
  value: 'Nilai',
  currency: 'Mata uang',
  ownerId: 'Penanggung jawab',
  nextFollowUpAt: 'Follow-up',
};

function format(field: string, value: string | number | null) {
  if (value === null || value === '') return 'kosong';
  if (field === 'value') return formatRupiah(Number(value));
  if (field === 'nextFollowUpAt') return formatDateTime(String(value));
  return String(value);
}

export function ActivityList({ workspaceId, prospectId }: { workspaceId: string; prospectId: string }) {
  const activities = useQuery(activitiesQuery(workspaceId, prospectId));

  return (
    <section className="mt-6 border-t border-border pt-4">
      <h3 className="font-semibold">Riwayat aktivitas</h3>
      {activities.isPending && <p className="mt-2 text-sm text-muted">Memuat…</p>}
      {activities.error && (
        <p role="alert" className="mt-2 text-sm text-danger">{getErrorMessage(activities.error)}</p>
      )}
      {activities.data?.length === 0 && <p className="mt-2 text-sm text-muted">Belum ada aktivitas.</p>}
      <ul className="mt-2 grid gap-3 text-sm">
        {activities.data?.map((a) => (
          <li key={a.id}>
            <p>
              <span className="font-medium">{a.actorName}</span> {ACTION[a.action] ?? a.action}
              <span className="block text-muted">{formatDateTime(a.createdAt)}</span>
            </p>
            {a.changes.map((c) => (
              <p key={c.field} className="break-words text-muted">
                {FIELD[c.field] ?? c.field}: {format(c.field, c.before)} → {format(c.field, c.after)}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
