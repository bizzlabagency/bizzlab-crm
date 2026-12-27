import { useQuery } from '@tanstack/react-query';

import { Card } from '@/components/ui/Card';
import { currentUserQuery } from '@/features/auth/queries';

const summaries = ['Prospek aktif', 'Proyek berjalan', 'Sisa tagihan'];

export function HomePage() {
  const { data: user } = useQuery(currentUserQuery);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Halo, {user?.name}
      </h1>
      <p className="mt-1 text-muted">Ringkasan bisnis Anda akan tampil di sini.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {summaries.map((label) => (
          <Card key={label}>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-2xl font-semibold">—</p>
            <p className="mt-1 text-xs text-muted">Modul belum tersedia</p>
          </Card>
        ))}
      </div>
    </>
  );
}