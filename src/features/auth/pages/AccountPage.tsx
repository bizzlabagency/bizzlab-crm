import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LogOut, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/toast-store';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import {
  changePasswordFormSchema,
  updateProfileFormSchema,
} from '@/features/auth/schemas';
import { announce, applySignedOut } from '@/features/auth/session-cache';
import { formatDateTime } from '@/features/prospects/format';

export function AccountPage() {
  const { data: user } = useQuery(currentUserQuery);
  if (!user) return null;
  return <AccountContent key={user.id} user={user} />;
}

function AccountContent({
  user,
}: {
  user: NonNullable<ReturnType<typeof useQuery<typeof currentUserQuery extends never ? never : import('@/features/auth/schemas').User | null>>['data']>;
}) {
  const queryClient = useQueryClient();
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(updateProfileFormSchema),
    defaultValues: { name: user.name },
  });

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const updateProfile = useMutation({
    mutationFn: (name: string) => authApi.updateProfile(name),
    onSuccess: (updated) => {
      queryClient.setQueryData(currentUserQuery.queryKey, updated);
      profileForm.reset({ name: updated.name });
      toast.success('Profil akun diperbarui');
    },
  });

  const changePassword = useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      authApi.changePassword(values),
    onSuccess: (res) => {
      passwordForm.reset();
      toast.success(res.message);
    },
  });

  const logoutAll = useMutation({
    mutationFn: authApi.logoutAll,
    onSuccess: async () => {
      await applySignedOut(queryClient);
      announce('signed-out');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });

  const isPro = user.plan === 'pro';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pengaturan Akun</h1>
          <p className="mt-1 text-sm text-muted">
            Kelola profil pribadi, kata sandi, dan keamanan sesi Anda.
          </p>
        </div>
        <Link
          to="/billing"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-text hover:bg-canvas"
        >
          <Sparkles size={16} className="text-primary" aria-hidden />
          <span>Paket {isPro ? 'Pro' : 'Free'}</span>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Informasi Profil</h2>

          <dl className="mt-4 grid gap-3 rounded-lg border border-border bg-canvas/70 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Email</dt>
              <dd className="flex items-center gap-1.5 font-medium">
                <span>{user.email}</span>
                {user.emailVerifiedAt && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                    <CheckCircle2 size={12} aria-hidden />
                    Terverifikasi
                  </span>
                )}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Paket akun</dt>
              <dd className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isPro
                      ? 'bg-primary-soft text-primary'
                      : 'border border-border bg-surface text-muted'
                  }`}
                >
                  {isPro ? 'Pro Plan' : 'Free Plan'}
                </span>
                <Link to="/billing" className="text-xs text-primary underline">
                  {isPro ? 'Kelola' : 'Upgrade'}
                </Link>
              </dd>
            </div>
            {isPro && user.planExpiresAt && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted">Aktif hingga</dt>
                <dd className="text-xs font-medium">
                  {formatDateTime(user.planExpiresAt)}
                </dd>
              </div>
            )}
          </dl>

          <form
            noValidate
            className="mt-5 space-y-4"
            onSubmit={profileForm.handleSubmit((values) =>
              updateProfile.mutate(values.name),
            )}
          >
            <TextField
              label="Nama lengkap"
              autoComplete="name"
              error={profileForm.formState.errors.name?.message}
              {...profileForm.register('name')}
            />

            {updateProfile.isError && (
              <p role="alert" className="text-sm text-danger">
                {getErrorMessage(updateProfile.error)}
              </p>
            )}

            <Button
              type="submit"
              isLoading={updateProfile.isPending}
              disabled={!profileForm.formState.isDirty}
            >
              Simpan nama
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-primary" aria-hidden />
            <h2 className="text-base font-semibold">Ganti Password</h2>
          </div>
          <p className="mt-1 text-xs text-muted">
            Setelah password diganti, semua sesi aktif di perangkat lain akan otomatis
            keluar.
          </p>

          <form
            noValidate
            className="mt-4 space-y-3.5"
            onSubmit={passwordForm.handleSubmit((values) =>
              changePassword.mutate({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
              }),
            )}
          >
            <TextField
              label="Password saat ini"
              type="password"
              autoComplete="current-password"
              error={passwordForm.formState.errors.currentPassword?.message}
              {...passwordForm.register('currentPassword')}
            />
            <TextField
              label="Password baru"
              type="password"
              autoComplete="new-password"
              hint="Minimal 12 karakter"
              error={passwordForm.formState.errors.newPassword?.message}
              {...passwordForm.register('newPassword')}
            />
            <TextField
              label="Ulangi password baru"
              type="password"
              autoComplete="new-password"
              error={passwordForm.formState.errors.confirmPassword?.message}
              {...passwordForm.register('confirmPassword')}
            />

            {changePassword.isError && (
              <p role="alert" className="text-sm text-danger">
                {getErrorMessage(changePassword.error)}
              </p>
            )}

            <Button type="submit" isLoading={changePassword.isPending}>
              Perbarui password
            </Button>
          </form>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-base font-semibold">Keamanan Sesi</h2>
            <p className="mt-1 text-sm text-muted">
              Keluar dari seluruh browser dan perangkat yang sedang login menggunakan
              akun Anda, termasuk perangkat ini.
            </p>
          </div>
          {!confirmLogoutAll ? (
            <Button
              variant="secondary"
              onClick={() => setConfirmLogoutAll(true)}
              className="inline-flex items-center gap-2"
            >
              <LogOut size={16} aria-hidden />
              <span>Keluar dari semua perangkat</span>
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="danger"
                isLoading={logoutAll.isPending}
                onClick={() => logoutAll.mutate()}
              >
                Ya, keluarkan semua sesi
              </Button>
              <Button
                variant="secondary"
                disabled={logoutAll.isPending}
                onClick={() => setConfirmLogoutAll(false)}
              >
                Batal
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
