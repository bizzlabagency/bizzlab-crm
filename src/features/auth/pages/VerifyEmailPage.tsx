import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { extractHashToken } from '@/features/auth/hash-token';
import { emailOnlyFormSchema } from '@/features/auth/schemas';

export function VerifyEmailPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => extractHashToken(hash));
  const triggered = useRef(false);

  // Hapus token dari address bar setelah dibaca ke state.
  useEffect(() => {
    if (hash) void navigate('/verify-email', { replace: true });
  }, [hash, navigate]);

  const verify = useMutation({
    mutationFn: authApi.verifyEmail,
    gcTime: 0,
  });

  useEffect(() => {
    if (!token || triggered.current) return;
    triggered.current = true;
    verify.mutate(token);
  }, [token, verify]);

  const resendForm = useForm({
    resolver: zodResolver(emailOnlyFormSchema),
    defaultValues: { email: '' },
  });

  const resend = useMutation({
    mutationFn: (email: string) => authApi.resendVerification(email),
    gcTime: 0,
  });

  if (verify.isSuccess) {
    return (
      <div role="status" className="space-y-4">
        <h1 className="text-xl font-semibold text-success">Email terverifikasi</h1>
        <p className="text-sm text-muted">{verify.data.message}</p>
        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
        >
          Masuk ke akun
        </Link>
      </div>
    );
  }

  if (token && (verify.isPending || verify.isIdle)) {
    return (
      <div role="status" className="space-y-2">
        <h1 className="text-xl font-semibold">Memverifikasi email…</h1>
        <p className="text-sm text-muted">
          Mohon tunggu sebentar, kami sedang memvalidasi tautan verifikasi Anda.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">Verifikasi email gagal</h1>
        <p role="alert" className="text-sm text-danger">
          {verify.isError
            ? getErrorMessage(verify.error)
            : 'Tautan verifikasi tidak lengkap atau sudah tidak berlaku.'}
        </p>
      </div>

      <form
        noValidate
        onSubmit={resendForm.handleSubmit((values) => resend.mutate(values.email))}
        className="space-y-3 border-t border-border pt-4"
      >
        <p className="text-sm font-medium">Kirim ulang link verifikasi</p>

        {resend.isSuccess && (
          <p role="status" className="text-xs text-success">
            {resend.data.message}
          </p>
        )}

        {resend.isError && (
          <p role="alert" className="text-xs text-danger">
            {getErrorMessage(resend.error)}
          </p>
        )}

        <TextField
          label="Email terdaftar"
          type="email"
          autoComplete="email"
          error={resendForm.formState.errors.email?.message}
          {...resendForm.register('email')}
        />

        <Button
          type="submit"
          variant="secondary"
          isLoading={resend.isPending}
          className="w-full"
        >
          Kirim ulang verifikasi
        </Button>
      </form>

      <p className="text-center text-sm text-muted">
        <Link to="/login" className="text-primary underline">
          Kembali ke halaman masuk
        </Link>
      </p>
    </div>
  );
}
