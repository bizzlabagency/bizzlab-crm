import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { workspaceApi, workspacesQuery } from '@/features/workspace/api';
import { captureInvite, clearInvite, rememberWorkspace } from '@/features/workspace/storage';

export function AcceptInvitePage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { data: user, isPending } = useQuery(currentUserQuery);
  const [token] = useState(() => captureInvite(hash));

  // Hapus token dari address bar.
  useEffect(() => {
    if (hash) void navigate('/invite', { replace: true });
  }, [hash, navigate]);

  const leave = () => {
    clearInvite();
    void navigate('/', { replace: true });
  };
  const accept = useMutation({
    mutationFn: workspaceApi.accept,
    onSuccess: async ({ workspaceId }) => {
      rememberWorkspace(workspaceId);
      await client.resetQueries({ queryKey: workspacesQuery.queryKey });
      leave();
    },
  });

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Card className="w-full max-w-md space-y-4">
        <h1 className="text-xl font-semibold">Undangan workspace</h1>
        {!token ? (
          <>
            <p className="text-muted">Link undangan tidak lengkap. Minta link baru ke pengundang.</p>
            <Button className="w-full" onClick={leave}>Ke dashboard</Button>
          </>
        ) : isPending ? (
          <p role="status" className="text-muted">Memuat sesi…</p>
        ) : !user ? (
          <>
            <p className="text-muted">Masuk dengan email yang diundang. Belum punya akun? Daftar dulu.</p>
            <Link to="/login" state={{ from: '/invite' }} className="block text-primary underline">Masuk</Link>
            <Link to="/register" className="block text-primary underline">Daftar</Link>
          </>
        ) : (
          <>
            <p className="text-muted">Anda masuk sebagai {user.email}.</p>
            {accept.isError && <p role="alert" className="text-sm text-danger">{getErrorMessage(accept.error)}</p>}
            <Button className="w-full" isLoading={accept.isPending} onClick={() => accept.mutate(token)}>Terima undangan</Button>
            <div className="flex justify-between gap-3">
              <Button variant="secondary" onClick={leave}>Abaikan</Button>
              <LogoutButton />
            </div>
          </>
        )}
      </Card>
    </main>
  );
}
