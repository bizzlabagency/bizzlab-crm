import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import {
  CATEGORY_SCOPE_LABEL,
  categoriesKey,
  categoriesQuery,
  categoryApi,
  type Category,
  type CategoryScope,
} from '@/features/categories/api';
import { projectsKey } from '@/features/projects/api';
import { prospectsKey } from '@/features/prospects/api';
import { useWorkspace } from '@/features/workspace/context';

const selectClass = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm';

export function CategoriesPage() {
  const { active } = useWorkspace();
  // key: dialog tidak terbawa ke workspace lain.
  return <Categories key={active.id} />;
}

function Categories() {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const scope: CategoryScope = params.get('scope') === 'project' ? 'project' : 'prospect';

  const categories = useQuery(categoriesQuery(active.id, scope));
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const canManage = active.role !== 'member';
  const list = categories.data ?? [];

  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => {
      setEditing(null);
      setRemoving(null);
      toast.success('Kategori diperbarui');
    },
    // Saat dialog terbuka, toast tertutup dialog: error ditampilkan di dalamnya.
    onError: (error) => {
      if (!editing && !removing) toast.error(getErrorMessage(error));
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: categoriesKey(active.id) }),
        client.invalidateQueries({ queryKey: prospectsKey(active.id) }),
        client.invalidateQueries({ queryKey: projectsKey(active.id) }),
      ]),
  });

  const dialogError = change.error && (
    <p role="alert" className="mt-3 text-sm text-danger">
      {getErrorMessage(change.error)}
    </p>
  );
  const closeDialogs = () => {
    change.reset();
    setEditing(null);
    setRemoving(null);
  };

  const move = (index: number, step: -1 | 1) => {
    const ids = list.map((c) => c.id);
    [ids[index], ids[index + step]] = [ids[index + step]!, ids[index]!];
    change.mutate(() => categoryApi.reorder(active.id, scope, ids));
  };

  const setScope = (next: CategoryScope) => {
    closeDialogs();
    setParams(next === 'prospect' ? {} : { scope: next }, { replace: true });
  };

  const backTo = scope === 'project' ? '/projects' : '/prospects';
  const backLabel = scope === 'project' ? 'Kembali ke proyek' : 'Kembali ke prospek';
  const itemLabel = scope === 'project' ? 'proyek' : 'prospek';

  return (
    <>
      <Link to={backTo} className="text-sm text-primary underline">
        {backLabel}
      </Link>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Kategori</h1>
        {canManage && (
          <Button
            disabled={!categories.data}
            onClick={() => {
              change.reset();
              setEditing('new');
            }}
          >
            Tambah kategori
          </Button>
        )}
      </div>

      <div role="tablist" className="mb-5 flex gap-2 border-b border-border pb-3">
        {(['prospect', 'project'] as const).map((tab) => (
          <Button
            key={tab}
            role="tab"
            aria-selected={scope === tab}
            variant={scope === tab ? 'primary' : 'secondary'}
            onClick={() => setScope(tab)}
          >
            {CATEGORY_SCOPE_LABEL[tab]}
          </Button>
        ))}
      </div>

      {categories.isPending && <p className="text-muted">Memuat…</p>}
      {categories.error && (
        <div role="alert" className="mb-4 flex items-center gap-3 text-danger">
          <p>{getErrorMessage(categories.error)}</p>
          <Button variant="secondary" onClick={() => void categories.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      {categories.data?.length === 0 && (
        <p className="text-muted">Kategori belum disiapkan untuk workspace ini.</p>
      )}

      <ol className="divide-y divide-border rounded-lg border border-border bg-surface empty:hidden">
        {list.map((category, index) => (
          <li
            key={category.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
          >
            <span className="font-medium">{category.name}</span>
            {canManage && (
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  aria-label={`Naikkan ${category.name}`}
                  disabled={index === 0 || change.isPending}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Turunkan ${category.name}`}
                  disabled={index === list.length - 1 || change.isPending}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Ubah nama ${category.name}`}
                  onClick={() => {
                    change.reset();
                    setEditing(category);
                  }}
                >
                  Ubah nama
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Hapus ${category.name}`}
                  onClick={() => {
                    change.reset();
                    setMoveTo('');
                    setRemoving(category);
                  }}
                >
                  Hapus
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>

      <Modal
        open={editing !== null}
        title={
          editing === 'new'
            ? `Tambah ${CATEGORY_SCOPE_LABEL[scope].toLowerCase()}`
            : 'Ubah nama kategori'
        }
        onClose={closeDialogs}
      >
        {editing !== null && (
          <form
            className="mt-4 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const name = String(data.get('name') ?? '').trim();
              if (!name) return;
              change.mutate(() =>
                editing === 'new'
                  ? categoryApi.create(active.id, { scope, name })
                  : categoryApi.rename(active.id, editing.id, name),
              );
            }}
          >
            <TextField
              label="Nama kategori"
              name="name"
              required
              maxLength={80}
              defaultValue={editing === 'new' ? '' : editing.name}
            />
            {dialogError}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={closeDialogs}>
                Batal
              </Button>
              <Button type="submit" isLoading={change.isPending}>
                Simpan
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={removing !== null}
        title={`Hapus kategori ${removing?.name ?? ''}?`}
        onClose={closeDialogs}
      >
        <label className="mt-4 block text-sm font-medium">
          <span className="mb-1.5 block">
            Pindahkan {itemLabel} di kategori ini ke
          </span>
          <select
            className={selectClass}
            value={moveTo}
            onChange={(e) => setMoveTo(e.target.value)}
          >
            <option value="">Tidak dipilih (hanya untuk kategori kosong)</option>
            {list
              .filter((c) => c.id !== removing?.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        {dialogError}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={closeDialogs}>
            Batal
          </Button>
          <Button
            variant="danger"
            isLoading={change.isPending}
            onClick={() =>
              removing &&
              change.mutate(() => categoryApi.remove(active.id, removing.id, moveTo))
            }
          >
            Hapus
          </Button>
        </div>
      </Modal>
    </>
  );
}
