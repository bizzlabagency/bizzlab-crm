import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import { invitationsQuery, roleLabel, roleSchema, workspaceApi, type Role } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';

export function InvitePanel() {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const pending = useQuery(invitationsQuery(active.id));
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('member');

  const refresh = () => client.invalidateQueries({ queryKey: invitationsQuery(active.id).queryKey });
  const invite = useMutation({
    mutationFn: () => workspaceApi.invite(active.id, email.trim(), role),
    onSuccess: async () => {
      setEmail('');
      await refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => workspaceApi.revoke(active.id, id),
    onSuccess: refresh,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link disalin');
    } catch {
      toast.error('Gagal menyalin. Salin manual dari kotak link.');
    }
  };

  return (
    <Card className="mt-6">
      <h2 className="text-lg font-semibold">Undang anggota</h2>
      <form
        className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          invite.mutate();
        }}
      >
        <TextField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <select
          aria-label="Role undangan"
          value={role}
          onChange={(e) => setRole(roleSchema.parse(e.target.value))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="member">Member</option>
          {active.role === 'owner' && <option value="admin">Admin</option>}
        </select>
        <Button type="submit" isLoading={invite.isPending}>Kirim undangan</Button>
      </form>
      {invite.isError && <p role="alert" className="mt-3 text-sm text-danger">{getErrorMessage(invite.error)}</p>}
      {invite.data && (
        <div className="mt-4 space-y-2">
          <p
            role="status"
            className={
              invite.data.emailSent === false
                ? 'text-xs text-warning'
                : 'text-xs text-success'
            }
          >
            {invite.data.emailSent === false
              ? 'Undangan dibuat, namun email gagal terkirim. Silakan salin dan kirim link di bawah secara manual.'
              : 'Email undangan telah dikirim. Anda juga dapat menyalin link di bawah sebagai cadangan.'}
          </p>
          <TextField label="Link undangan" readOnly value={invite.data.link} hint="Hanya tampil sekali. Berlaku 7 hari." />
          <Button variant="secondary" onClick={() => void copy(invite.data.link)}>Salin link</Button>
        </div>
      )}
      <ul className="mt-4 divide-y divide-border">
        {pending.data?.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <span className="min-w-0 break-words">{i.email}, {roleLabel[i.role]}</span>
            {(active.role === 'owner' || i.role === 'member') && (
              <Button variant="secondary" disabled={revoke.isPending} onClick={() => revoke.mutate(i.id)}>Batalkan</Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
