import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  Lock,
  LogOut,
  Palette,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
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
  type User,
  type UserTheme,
} from '@/features/auth/schemas';
import { announce, applySignedOut } from '@/features/auth/session-cache';
import { UpgradeModal } from '@/features/billing/components/UpgradeModal';
import { formatDateTime } from '@/features/prospects/format';
import { ApiError } from '@/lib/api';
import { applyDocumentTheme, THEME_OPTIONS } from '@/lib/theme';

export function AccountPage() {
  const { data: user } = useQuery(currentUserQuery);
  if (!user) return null;
  return <AccountContent key={user.id} user={user} />;
}

function AccountContent({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);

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

  const updateTheme = useMutation({
    mutationFn: (theme: UserTheme) => authApi.updateTheme(theme),
    onSuccess: (updated) => {
      queryClient.setQueryData(currentUserQuery.queryKey, updated);
      applyDocumentTheme(updated.theme);
      const label =
        THEME_OPTIONS.find((item) => item.id === updated.theme)?.name ??
        updated.theme;
      toast.success(`Tema diubah ke ${label}`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'PLAN_LIMIT_EXCEEDED') {
        setUpgradeReason(error.message);
        return;
      }
      toast.error(getErrorMessage(error));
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

  const handleSelectTheme = (option: (typeof THEME_OPTIONS)[number]) => {
    if (option.proOnly && !isPro) {
      setUpgradeReason(
        `Tema ${option.name} tersedia eksklusif untuk akun Pro. Upgrade ke Pro untuk membuka Dark Mode dan Pro Studio.`,
      );
      return;
    }
    if (user.theme === option.id || updateTheme.isPending) return;
    updateTheme.mutate(option.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pengaturan Akun</h1>
          <p className="mt-1 text-sm text-muted">
            Kelola profil pribadi, tema tampilan, kata sandi, dan keamanan sesi Anda.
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

      {/* TEMA TAMPILAN */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Palette size={18} className="text-primary" aria-hidden />
              <h2 className="text-base font-semibold">Tema Tampilan</h2>
            </div>
            <p className="mt-1 text-sm text-muted">
              {isPro
                ? 'Pilih tampilan yang paling nyaman untuk ritme kerja Anda. Preferensi tersimpan otomatis lintas perangkat.'
                : 'Akun Free menggunakan tema Default Light. Upgrade ke Pro untuk membuka Dark Mode, Pro Studio, dan tema eksklusif mendatang.'}
            </p>
          </div>
          {!isPro && (
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setUpgradeReason(
                  'Upgrade ke Pro untuk membuka Dark Mode, Pro Studio, dan tema eksklusif mendatang.',
                )
              }
              className="inline-flex items-center gap-1.5"
            >
              <Sparkles size={15} className="text-primary" aria-hidden />
              <span>Buka tema Pro</span>
            </Button>
          )}
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {THEME_OPTIONS.map((option) => {
            const active = user.theme === option.id;
            const locked = option.proOnly && !isPro;

            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                disabled={updateTheme.isPending}
                onClick={() => handleSelectTheme(option)}
                className={`group flex flex-col rounded-xl border p-4 text-left transition-all ${
                  active
                    ? 'border-primary bg-primary-soft/35 ring-2 ring-primary/20'
                    : locked
                      ? 'border-border bg-canvas/50 opacity-90 hover:border-primary/40'
                      : 'border-border bg-surface hover:border-primary/40 hover:bg-canvas/40'
                }`}
              >
                {/* Mini Visual Preview */}
                <div
                  aria-hidden="true"
                  className="mb-3.5 overflow-hidden rounded-lg border p-2.5"
                  style={{
                    backgroundColor: option.preview.canvas,
                    borderColor: option.preview.border,
                  }}
                >
                  <div className="grid grid-cols-[34px_1fr] gap-2">
                    <div
                      className="space-y-1.5 rounded-md border p-1.5"
                      style={{
                        backgroundColor: option.preview.sidebar,
                        borderColor: option.preview.border,
                      }}
                    >
                      <div
                        className="h-2 w-full rounded-sm"
                        style={{ backgroundColor: option.preview.accent }}
                      />
                      <div
                        className="h-1.5 w-4/5 rounded-sm opacity-35"
                        style={{ backgroundColor: option.preview.accent }}
                      />
                      <div
                        className="h-1.5 w-3/5 rounded-sm opacity-25"
                        style={{ backgroundColor: option.preview.accent }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div
                        className="flex items-center gap-1 rounded-md border p-1.5"
                        style={{
                          backgroundColor: option.preview.card,
                          borderColor: option.preview.border,
                        }}
                      >
                        {option.preview.bars.slice(0, 3).map((color, idx) => (
                          <span
                            key={idx}
                            className="h-2.5 flex-1 rounded-sm"
                            style={{ backgroundColor: color, opacity: idx === 0 ? 1 : 0.85 }}
                          />
                        ))}
                      </div>
                      <div
                        className="space-y-1 rounded-md border p-1.5"
                        style={{
                          backgroundColor: option.preview.card,
                          borderColor: option.preview.border,
                        }}
                      >
                        {option.preview.bars.slice(0, 4).map((color, idx) => (
                          <div
                            key={idx}
                            className="h-1.5 rounded-full"
                            style={{
                              backgroundColor: color,
                              width: `${88 - idx * 16}%`,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text">{option.name}</span>
                  <div className="flex items-center gap-1.5">
                    {locked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                        <Lock size={11} aria-hidden />
                        Pro
                      </span>
                    ) : active ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-on-primary">
                        <Check size={11} aria-hidden />
                        Aktif
                      </span>
                    ) : (
                      <span className="rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                        {option.badge}
                      </span>
                    )}
                  </div>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-xs text-muted">
          Dokumen cetak (Ringkasan Tagihan &amp; Kwitansi Pembayaran) otomatis dicetak
          dengan latar putih bersih di tema apa pun. Tema eksklusif tambahan akan hadir
          untuk pengguna Pro di pembaruan mendatang.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Informasi Profil</h2>

          <dl className="mt-4 grid gap-3 rounded-lg border border-border bg-canvas/70 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Email</dt>
              <dd className="flex items-center gap-1.5 font-medium">
                <span>{user.email}</span>
                {user.emailVerifiedAt && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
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

      <UpgradeModal
        open={upgradeReason !== null}
        onClose={() => setUpgradeReason(null)}
        reason={upgradeReason ?? undefined}
      />
    </div>
  );
}
