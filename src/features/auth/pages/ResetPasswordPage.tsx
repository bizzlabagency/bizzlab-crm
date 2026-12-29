import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { extractHashToken } from '@/features/auth/hash-token';
import { resetPasswordFormSchema } from '@/features/auth/schemas';
import { announce, applySignedOut } from '@/features/auth/session-cache';

export function ResetPasswordPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [token] = useState(() => extractHashToken(hash));

  // Hapus token dari address bar setelah dibaca ke state.
  useEffect(() => {
    if (hash) void navigate('/reset-password', { replace: true });
  }, [hash, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const mutation = useMutation({
    mutationFn: (password: string) =>
      authApi.resetPassword({ token: token ?? '', password }),
    gcTime: 0,
    onSuccess: async () => {
      await applySignedOut(queryClient);
      announce('signed-out');
    },
  });

  if (mutation.isSuccess) {
    return (
      <div role="status" className="space-y-4">
        <h1 className="text-xl font-semibold text-success">Password diperbarui</h1>
        <p className="text-sm text-muted">{mutation.data.message}</p>
        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
        >
          Masuk dengan password baru
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Link reset tidak valid</h1>
        <p role="alert" className="text-sm text-danger">
          Tautan reset password tidak lengkap atau sudah kedaluwarsa. Silakan minta
          tautan baru.
        </p>
        <Link
          to="/forgot-password"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
        >
          Minta link baru
        </Link>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values.password))}
      className="space-y-4"
    >
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Atur ulang password</h1>
        <p className="text-sm text-muted">
          Buat password baru minimal 12 karakter. Semua sesi aktif di perangkat lain
          akan otomatis keluar.
        </p>
      </div>

      {mutation.isError && (
        <p role="alert" className="text-sm text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}

      <TextField
        label="Password baru"
        type="password"
        autoComplete="new-password"
        hint="Minimal 12 karakter"
        error={errors.password?.message}
        {...register('password')}
      />
      <TextField
        label="Ulangi password baru"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <Button type="submit" isLoading={mutation.isPending} className="w-full">
        Simpan password baru
      </Button>

      <p className="text-center text-sm text-muted">
        <Link to="/forgot-password" className="text-primary underline">
          Minta link reset baru
        </Link>
      </p>
    </form>
  );
}
