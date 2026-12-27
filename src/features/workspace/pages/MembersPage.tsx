import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { membersQuery, roleLabel, roleSchema, workspaceApi, workspacesQuery, type Member } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';
import { InvitePanel } from '@/features/workspace/pages/InvitePanel';

export function MembersPage() {
  const { active } = useWorkspace();
  // key: state (link undangan, dialog) tidak terbawa ke workspace lain.
  return <Members key={active.id} />;
}

function Members() {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const members = useQuery(membersQuery(active.id));
  const client = useQueryClient();
  const [removing, setRemoving] = useState<Member | null>(null);

  const refresh = () => client.invalidateQueries({ queryKey: workspacesQuery.queryKey });
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const setRole = useMutation({
    mutationFn: (v: { userId: string; role: Member['role'] }) => workspaceApi.setRole(active.id, v.userId, v.role),
    onSuccess: async () => {
      toast.success('Role diperbarui');
      await refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (m: Member) => workspaceApi.removeMember(active.id, m.userId),
    onSuccess: async (_, m) => {
      setRemoving(null);
      if (m.userId !== user?.id) return refresh();
      client.removeQueries({ queryKey: ['workspaces', active.id] });
      await client.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
    },
    onError: (error) => {
      setRemoving(null);
      onError(error);
    },
  });

  const canRemove = (m: Member) =>
    m.userId === user?.id || active.role === 'owner' || (active.role === 'admin' && m.role === 'member');
  const leaving = removing?.userId === user?.id;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Anggota</h1>
      {members.isError && <p role="alert" className="mb-4 text-danger">{getErrorMessage(members.error)}</p>}
      <DataTable<Member>
        caption={`Anggota ${active.name}`}
        rows={members.data ?? []}
        rowKey={(m) => m.userId}
        empty={<EmptyState title={members.isPending ? 'Memuat…' : 'Belum ada data'} description="" />}
        columns={[
          {
            header: 'Nama',
            cell: (m) => (
              <>
                <p className="font-medium">{m.name}</p>
                <p className="text-muted">{m.email}</p>
              </>
            ),
          },
          {
            header: 'Role',
            cell: (m) =>
              active.role === 'owner' ? (
                <select
                  aria-label={`Role ${m.name}`}
                  value={m.role}
                  disabled={setRole.isPending}
                  onChange={(e) => setRole.mutate({ userId: m.userId, role: roleSchema.parse(e.target.value) })}
                  className="h-11 rounded-lg border border-border bg-surface px-2"
                >
                  {roleSchema.options.map((r) => (
                    <option key={r} value={r}>{roleLabel[r]}</option>
                  ))}
                </select>
              ) : (
                roleLabel[m.role]
              ),
          },
          {
            header: 'Aksi',
            align: 'right',
            cell: (m) =>
              canRemove(m) && (
                <Button variant="secondary" onClick={() => setRemoving(m)}>
                  {m.userId === user?.id ? 'Keluar' : 'Keluarkan'}
                </Button>
              ),
          },
        ]}
      />
      {active.role !== 'member' && <InvitePanel />}
      <Modal
        open={removing !== null}
        title={leaving ? `Keluar dari ${active.name}?` : `Keluarkan ${removing?.name ?? ''}?`}
        onClose={() => setRemoving(null)}
      >
        <p className="mt-2 text-sm text-muted">Akses ke workspace ini akan dicabut.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoving(null)}>Batal</Button>
          <Button variant="danger" isLoading={remove.isPending} onClick={() => removing && remove.mutate(removing)}>
            {leaving ? 'Keluar' : 'Keluarkan'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
