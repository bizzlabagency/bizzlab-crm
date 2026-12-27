import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/toast-store';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { announce, applySignedOut } from '@/features/auth/session-cache';

export function LogoutButton() {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const logout = useMutation({
    mutationFn: authApi.logout,
    // State lokal hanya dibersihkan jika server berhasil logout.
    onSuccess: async () => {
      announce('signed-out');
      await applySignedOut(queryClient);
      toast.success('Anda sudah keluar');
    },
    onError: (error) => {
      setConfirming(false);
      toast.error(`Logout gagal. ${getErrorMessage(error)}`);
    },
  });

  return (
    <>
      <Button variant="secondary" onClick={() => setConfirming(true)}>
        Keluar
      </Button>

      <Modal
        open={confirming}
        title="Keluar dari BizzLab?"
        dismissible={!logout.isPending}
        onClose={() => setConfirming(false)}
      >
        <p className="mt-2 text-sm text-muted">
          Anda perlu masuk lagi untuk melanjutkan.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={logout.isPending}
            onClick={() => setConfirming(false)}
          >
            Batal
          </Button>
          <Button
            variant="danger"
            isLoading={logout.isPending}
            onClick={() => logout.mutate()}
          >
            Keluar
          </Button>
        </div>
      </Modal>
    </>
  );
}