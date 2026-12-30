import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { CategoryBadge, StatusBadge } from '@/components/ui/SemanticBadge';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { categoriesQuery } from '@/features/categories/api';
import { downloadWorkspaceCsv } from '@/features/exports/download';
import { formatRupiah } from '@/features/prospects/format';
import {
  PROJECT_CATEGORY_LABEL,
  projectApi,
  projectsKey,
  projectsQuery,
  projectStatusesQuery,
  type Project,
  type ProjectInput,
} from '@/features/projects/api';
import { ProjectForm } from '@/features/projects/ProjectForm';
import { membersQuery } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';
import {
  isEnhancedTheme,
  resolveCategoryTone,
  resolveContractTone,
  resolveProjectStatusTone,
} from '@/lib/semantic-badges';

export function ProjectsPage() {
  const { active } = useWorkspace();
  // key: filter dan dialog tidak terbawa ke workspace lain.
  return <Projects key={active.id} />;
}

// 'new' = form tambah, Project = form ubah, null = tertutup.
type Editing = Project | 'new' | null;

function Projects() {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const client = useQueryClient();
  // Filter disimpan di URL agar tetap ada setelah kembali dari halaman detail.
  const [params, setParams] = useSearchParams();
  const filters = {
    q: params.get('q') ?? '',
    statusId: params.get('statusId') ?? '',
    categoryId: params.get('categoryId') ?? '',
    category: params.get('category') ?? '',
    ownerId: params.get('ownerId') ?? '',
    sort: params.get('sort') ?? 'updated',
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
  };
  const setFilters = (change: (f: typeof filters) => typeof filters) => {
    const next = change(filters);
    setParams(
      Object.entries(next)
        .filter(
          ([key, value]) =>
            value !== '' &&
            !(key === 'page' && value === 1) &&
            !(key === 'sort' && value === 'updated'),
        )
        .map(([key, value]): [string, string] => [key, String(value)]),
      { replace: true },
    );
  };
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<Project | null>(null);
  const [exporting, setExporting] = useState(false);

  const statuses = useQuery(projectStatusesQuery(active.id));
  const categories = useQuery(categoriesQuery(active.id, 'project'));
  const members = useQuery(membersQuery(active.id));
  const list = useQuery(projectsQuery(active.id, filters));
  const refresh = () => client.invalidateQueries({ queryKey: projectsKey(active.id) });
  const current = editing === 'new' ? null : editing;

  const save = useMutation({
    mutationFn: (input: ProjectInput) =>
      current
        ? projectApi.update(active.id, current.id, { ...input, version: current.version })
        : projectApi.create(active.id, input),
    onSuccess: async () => {
      setEditing(null);
      toast.success('Proyek disimpan');
      await refresh();
    },
    onError: refresh,
  });
  const remove = useMutation({
    mutationFn: (p: Project) => projectApi.remove(active.id, p.id),
    onSuccess: async () => {
      setRemoving(null);
      toast.success('Proyek dihapus');
      // Halaman terakhir bisa jadi kosong setelah penghapusan.
      if (list.data?.projects.length === 1) {
        setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }));
      }
      await refresh();
    },
    onError: (error) => {
      setRemoving(null);
      toast.error(getErrorMessage(error));
    },
  });

  const open = (next: Editing) => {
    save.reset();
    setEditing(next);
  };
  const statusList = statuses.data ?? [];
  const categoryList = categories.data ?? [];
  const enhanced = isEnhancedTheme(user?.theme);
  const statusName = (id: string) => statusList.find((s) => s.id === id)?.name ?? '—';
  const findCategory = (id: string | null) =>
    id ? categoryList.find((c) => c.id === id) : undefined;
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.limit ?? 20)));
  const error = list.error ?? statuses.error ?? categories.error;
  const filtered =
    filters.q !== '' ||
    filters.statusId !== '' ||
    filters.categoryId !== '' ||
    filters.category !== '' ||
    filters.ownerId !== '';

  const exportCsv = async () => {
    setExporting(true);
    const q = new URLSearchParams({ sort: filters.sort });
    if (filters.q) q.set('q', filters.q);
    if (filters.statusId) q.set('statusId', filters.statusId);
    if (filters.categoryId) q.set('categoryId', filters.categoryId);
    if (filters.category) q.set('category', filters.category);
    if (filters.ownerId) q.set('ownerId', filters.ownerId);
    await downloadWorkspaceCsv(
      `/workspaces/${active.id}/exports/projects?${q}`,
      'bizzlab-projects.csv',
    );
    setExporting(false);
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Proyek</h1>
        <div className="flex items-center gap-3">
          {active.role !== 'member' && (
            <>
              <Link to="/project-statuses" className="text-sm font-medium text-primary underline">
                Kelola status
              </Link>
              <Link to="/categories?scope=project" className="text-sm font-medium text-primary underline">
                Kelola kategori
              </Link>
              <Button variant="secondary" isLoading={exporting} onClick={() => void exportCsv()}>
                Export CSV
              </Button>
            </>
          )}
          <Button disabled={!statuses.data?.length} onClick={() => open('new')}>
            Tambah proyek
          </Button>
        </div>
      </div>

      <form
        role="search"
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
          setFilters((f) => ({ ...f, q, page: 1 }));
        }}
      >
        <input
          name="q"
          type="search"
          key={filters.q}
          defaultValue={filters.q}
          aria-label="Cari proyek"
          placeholder="Cari nama, perusahaan, deskripsi"
          maxLength={100}
          className="h-11 min-w-52 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"
        />
        <select
          aria-label="Filter status"
          value={filters.statusId}
          onChange={(e) => setFilters((f) => ({ ...f, statusId: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Semua status</option>
          {statuses.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter kategori"
          value={filters.categoryId}
          onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Semua kategori</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter tipe kontrak"
          value={filters.category}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Semua tipe kontrak</option>
          {Object.entries(PROJECT_CATEGORY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter penanggung jawab"
          value={filters.ownerId}
          onChange={(e) => setFilters((f) => ({ ...f, ownerId: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Semua penanggung jawab</option>
          {members.data?.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Urutkan"
          value={filters.sort}
          onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="updated">Terakhir diubah</option>
          <option value="name">Nama A–Z</option>
          <option value="value">Nilai tertinggi</option>
        </select>
        <Button type="submit" variant="secondary">
          Cari
        </Button>
      </form>

      {error && (
        <p role="alert" className="mb-4 text-danger">
          {getErrorMessage(error)}
        </p>
      )}

      <DataTable<Project>
        caption={`Proyek ${active.name}`}
        rows={list.data?.projects ?? []}
        rowKey={(p) => p.id}
        empty={
          <EmptyState
            title={
              list.isPending
                ? 'Memuat…'
                : list.error
                  ? 'Gagal memuat'
                  : filtered
                    ? 'Tidak ada hasil'
                    : 'Belum ada proyek'
            }
            description={
              list.isPending || list.error || filtered
                ? ''
                : 'Tambahkan proyek pertama Anda atau konversi prospek yang menang.'
            }
          />
        }
        columns={[
          {
            header: 'Proyek',
            cell: (p) => (
              <Link
                to={`/projects/${p.id}`}
                state={{ search: params.toString() }}
                className="block"
              >
                <span className="block font-medium text-primary">{p.name}</span>
                <span className="block text-muted">{p.company}</span>
              </Link>
            ),
          },
          {
            header: 'Status',
            cell: (p) => (
              <StatusBadge
                tone={resolveProjectStatusTone(p.statusId, statusList)}
                enhanced={enhanced}
              >
                {statusName(p.statusId)}
              </StatusBadge>
            ),
          },
          {
            header: 'Kategori',
            cell: (p) => {
              const cat = findCategory(p.categoryId);
              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  {cat ? (
                    <CategoryBadge
                      tone={resolveCategoryTone(cat)}
                      enhanced={enhanced}
                    >
                      {cat.name}
                    </CategoryBadge>
                  ) : (
                    <span>—</span>
                  )}
                  {enhanced && p.category === 'pro_bono' ? (
                    <CategoryBadge
                      tone={resolveContractTone(p.category)}
                      enhanced={enhanced}
                    >
                      {PROJECT_CATEGORY_LABEL[p.category]}
                    </CategoryBadge>
                  ) : (
                    <span className="block w-full text-xs text-muted">
                      {PROJECT_CATEGORY_LABEL[p.category]}
                    </span>
                  )}
                </div>
              );
            },
          },
          { header: 'Nilai', align: 'right', cell: (p) => formatRupiah(p.value) },
          {
            header: 'Aksi',
            align: 'right',
            cell: (p) => (
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  aria-label={`Ubah ${p.name}`}
                  onClick={() => open(p)}
                >
                  Ubah
                </Button>
                {active.role !== 'member' && (
                  <Button
                    variant="secondary"
                    aria-label={`Hapus ${p.name}`}
                    onClick={() => setRemoving(p)}
                  >
                    Hapus
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {list.data?.total ?? 0} proyek. Halaman {filters.page} dari {pages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={filters.page <= 1}
            onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
          >
            Sebelumnya
          </Button>
          <Button
            variant="secondary"
            disabled={filters.page >= pages}
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
          >
            Berikutnya
          </Button>
        </div>
      </div>

      <Modal
        wide
        open={editing !== null}
        title={current ? 'Ubah proyek' : 'Tambah proyek'}
        onClose={() => setEditing(null)}
      >
        {editing !== null && user && statuses.data && categories.data && (
          <ProjectForm
            key={current?.id ?? 'new'}
            workspaceId={active.id}
            userId={user.id}
            statuses={statuses.data}
            categories={categories.data}
            project={current}
            isSaving={save.isPending}
            error={save.error ? getErrorMessage(save.error) : null}
            onSubmit={(input) => save.mutate(input)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal
        open={removing !== null}
        title={`Hapus ${removing?.name ?? ''}?`}
        onClose={() => setRemoving(null)}
      >
        <p className="mt-2 text-sm text-muted">
          Proyek tidak akan tampil lagi di daftar.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoving(null)}>
            Batal
          </Button>
          <Button
            variant="danger"
            isLoading={remove.isPending}
            onClick={() => removing && remove.mutate(removing)}
          >
            Hapus
          </Button>
        </div>
      </Modal>
    </>
  );
}