import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import {
  PROJECT_STATUS_TYPE_LABEL,
  projectsKey,
  projectStatusApi,
  projectStatusesQuery,
  type ProjectStatus,
  type ProjectStatusType,
} from '@/features/projects/api';
import { useWorkspace } from '@/features/workspace/context';

const selectClass = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm';

export function ProjectStatusesPage() {
  const { active } = useWorkspace();
  // key: dialog tidak terbawa ke workspace lain.
  return <ProjectStatuses key={active.id} />;
}

function ProjectStatuses() {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const statuses = useQuery(projectStatusesQuery(active.id));
  const [editing, setEditing] = useState<ProjectStatus | 'new' | null>(null);
  const [removing, setRemoving] = useState<ProjectStatus | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const canManage = active.role !== 'member';
  const list = statuses.data ?? [];

  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => {
      setEditing(null);
      setRemoving(null);
      toast.success('Status proyek diperbarui');
    },
    // Saat dialog terbuka, toast tertutup dialog: error ditampilkan di dalamnya.
    onError: (error) => {
      if (!editing && !removing) toast.error(getErrorMessage(error));
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: projectStatusesQuery(active.id).queryKey }),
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
    const ids = list.map((s) => s.id);
    [ids[index], ids[index + step]] = [ids[index + step]!, ids[index]!];
    change.mutate(() => projectStatusApi.reorder(active.id, ids));
  };

  return (
    <>
      <Link to="/projects" className="text-sm text-primary underline">
        Kembali ke proyek
      </Link>
      <div className="my-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Status proyek</h1>
        {canManage && (
          <Button
            disabled={!statuses.data}
            onClick={() => {
              change.reset();
              setEditing('new');
            }}
          >
            Tambah status
          </Button>
        )}
      </div>

      {statuses.isPending && <p className="text-muted">Memuat…</p>}
      {statuses.error && (
        <div role="alert" className="mb-4 flex items-center gap-3 text-danger">
          <p>{getErrorMessage(statuses.error)}</p>
          <Button variant="secondary" onClick={() => void statuses.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      {statuses.data?.length === 0 && (
        <p className="text-muted">Status proyek belum disiapkan untuk workspace ini.</p>
      )}

      <ol className="divide-y divide-border rounded-lg border border-border bg-surface empty:hidden">
        {list.map((status, index) => (
          <li
            key={status.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
          >
            <div>
              <span className="font-medium">{status.name}</span>
              <span className="ml-2 text-sm text-muted">
                {PROJECT_STATUS_TYPE_LABEL[status.type]}
              </span>
            </div>
            {canManage && (
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  aria-label={`Naikkan ${status.name}`}
                  disabled={index === 0 || change.isPending}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Turunkan ${status.name}`}
                  disabled={index === list.length - 1 || change.isPending}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Ubah nama ${status.name}`}
                  onClick={() => {
                    change.reset();
                    setEditing(status);
                  }}
                >
                  Ubah nama
                </Button>
                <Button
                  variant="secondary"
                  aria-label={`Hapus ${status.name}`}
                  onClick={() => {
                    change.reset();
                    setMoveTo('');
                    setRemoving(status);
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
        title={editing === 'new' ? 'Tambah status proyek' : 'Ubah nama status proyek'}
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
              const type = String(data.get('type')) as ProjectStatusType;
              change.mutate(() =>
                editing === 'new'
                  ? projectStatusApi.create(active.id, { name, type })
                  : projectStatusApi.rename(active.id, editing.id, name),
              );
            }}
          >
            <TextField
              label="Nama status"
              name="name"
              required
              maxLength={50}
              defaultValue={editing === 'new' ? '' : editing.name}
            />
            {editing === 'new' && (
              <label className="text-sm font-medium">
                <span className="mb-1.5 block">Jenis (tidak bisa diubah nanti)</span>
                <select name="type" className={selectClass}>
                  {Object.entries(PROJECT_STATUS_TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
        title={`Hapus status ${removing?.name ?? ''}?`}
        onClose={closeDialogs}
      >
        <label className="mt-4 block text-sm font-medium">
          <span className="mb-1.5 block">Pindahkan proyek di status ini ke</span>
          <select
            className={selectClass}
            value={moveTo}
            onChange={(e) => setMoveTo(e.target.value)}
          >
            <option value="">Tidak dipilih (hanya untuk status kosong)</option>
            {list
              .filter((s) => s.id !== removing?.id)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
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
              change.mutate(() => projectStatusApi.remove(active.id, removing.id, moveTo))
            }
          >
            Hapus
          </Button>
        </div>
      </Modal>
    </>
  );
}