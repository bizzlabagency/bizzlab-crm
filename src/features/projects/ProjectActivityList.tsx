import { useInfiniteQuery } from '@tanstack/react-query';

import { Button } from '@/components/ui/Button';
import { getErrorMessage } from '@/features/auth/error-message';
import { PAYMENT_METHOD_LABEL, type PaymentMethod } from '@/features/payments/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import {
  PROJECT_CATEGORY_LABEL,
  projectActivitiesQuery,
  type ProjectCategory,
} from '@/features/projects/api';

const ACTION: Record<string, string> = {
  'project.created': 'menambahkan proyek',
  'project.converted_from_prospect': 'mengonversi prospek menjadi proyek',
  'project.updated': 'mengubah proyek',
  'project.status_removed': 'menghapus status, proyek dipindahkan',
  'project.category_removed': 'menghapus kategori, proyek dipindahkan',
  'payment.created': 'mencatat pembayaran',
  'payment.updated': 'mengubah pembayaran',
  'payment.deleted': 'menghapus pembayaran',
};

const FIELD: Record<string, string> = {
  name: 'Nama',
  company: 'Perusahaan',
  description: 'Deskripsi',
  statusId: 'Status',
  categoryId: 'Kategori',
  category: 'Tipe kontrak',
  value: 'Nilai',
  currency: 'Mata uang',
  ownerId: 'Penanggung jawab',
  prospectId: 'Prospek asal',
  label: 'Termin',
  amount: 'Nominal',
  paidAt: 'Tanggal bayar',
  method: 'Metode',
  notes: 'Catatan',
};

function format(field: string, value: string | number | null) {
  if (value === null || value === '') return 'kosong';
  if (field === 'value' || field === 'amount') return formatRupiah(Number(value));
  if (field === 'paidAt') return formatDateTime(String(value));
  if (field === 'category') {
    return PROJECT_CATEGORY_LABEL[value as ProjectCategory] ?? String(value);
  }
  if (field === 'method') {
    return PAYMENT_METHOD_LABEL[value as PaymentMethod] ?? String(value);
  }
  return String(value);
}

export function ProjectActivityList({
  workspaceId,
  projectId,
}: {
  workspaceId: string;
  projectId: string;
}) {
  const activities = useInfiniteQuery(projectActivitiesQuery(workspaceId, projectId));
  // Entri baru menggeser halaman, jadi buang duplikat berdasarkan id.
  const items = [
    ...new Map(
      activities.data?.pages.flatMap((p) => p.activities).map((a) => [a.id, a]),
    ).values(),
  ];

  return (
    <section className="mt-6 border-t border-border pt-4">
      <h2 className="font-semibold">Riwayat aktivitas</h2>
      {activities.isPending && <p className="mt-2 text-sm text-muted">Memuat…</p>}
      {activities.error && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-danger">
          <p>{getErrorMessage(activities.error)}</p>
          <Button
            variant="secondary"
            onClick={() =>
              void (activities.data ? activities.fetchNextPage() : activities.refetch())
            }
          >
            Coba lagi
          </Button>
        </div>
      )}
      {activities.data && items.length === 0 && (
        <p className="mt-2 text-sm text-muted">Belum ada aktivitas.</p>
      )}
      <ul className="mt-2 grid gap-3 text-sm">
        {items.map((a) => (
          <li key={a.id}>
            <p>
              <span className="font-medium">{a.actorName}</span>{' '}
              {ACTION[a.action] ?? a.action}
              <span className="block text-muted">{formatDateTime(a.createdAt)}</span>
            </p>
            {a.changes.map((c) => (
              <p key={c.field} className="break-words text-muted">
                {FIELD[c.field] ?? c.field}: {format(c.field, c.before)} →{' '}
                {format(c.field, c.after)}
              </p>
            ))}
          </li>
        ))}
      </ul>
      {activities.hasNextPage && !activities.error && (
        <div className="mt-3">
          <Button
            variant="secondary"
            isLoading={activities.isFetchingNextPage}
            onClick={() => void activities.fetchNextPage()}
          >
            Muat lebih banyak
          </Button>
        </div>
      )}
    </section>
  );
}