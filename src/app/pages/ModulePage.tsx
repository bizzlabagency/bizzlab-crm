import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';

interface ModulePageProps {
  title: string;
  headers: readonly string[];
}

export function ModulePage({ title, headers }: ModulePageProps) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
      <DataTable<never>
        caption={`Daftar ${title}`}
        columns={headers.map((header) => ({ header, cell: () => null }))}
        rows={[]}
        rowKey={String}
        empty={
          <EmptyState
            title="Belum tersedia"
            description="Modul ini dibangun pada fase berikutnya."
          />
        }
      />
    </>
  );
}