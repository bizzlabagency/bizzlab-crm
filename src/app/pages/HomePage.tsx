import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/Button';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { announce, applySignedOut } from '@/features/auth/session-cache';

export function HomePage() {
  const queryClient = useQueryClient();
  const { data: user } = useQuery(currentUserQuery);

  const logout = useMutation({
    mutationFn: authApi.logout,
    // State lokal hanya dibersihkan jika server berhasil logout.
    onSuccess: async () => {
      announce('signed-out');
      await applySignedOut(queryClient);
    },
  });

  if (!user) return null;

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <section className="w-full max-w-md rounded-xl border border-border bg-surface p-8 shadow-sm">
        <h1 className="text-xl font-semibold">Halo, {user.name}</h1>
        <p className="mt-1 text-muted">{user.email}</p>
        {logout.isError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            Logout gagal. {getErrorMessage(logout.error)}
          </p>
        )}
        <Button
          className="mt-4"
          isLoading={logout.isPending}
          onClick={() => logout.mutate()}
        >
          Keluar
        </Button>
      </section>
    </main>
  );
}