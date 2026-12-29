import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { ResendVerificationButton } from '@/features/auth/components/ResendVerificationButton';
import { getErrorMessage } from '@/features/auth/error-message';
import { registerFormSchema } from '@/features/auth/schemas';

export function RegisterPage() {
  const [submittedEmail, setSubmittedEmail] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const mutation = useMutation({
    mutationFn: authApi.register,
    gcTime: 0,
    onSuccess: (_data, variables) => {
      setSubmittedEmail(variables.email.trim().toLowerCase());
    },
  });

  if (mutation.isSuccess) {
    return (
      <div role="status" className="space-y-4">
        <h1 className="text-xl font-semibold">Cek email Anda</h1>
        <p className="text-sm text-muted">
          Jika alamat <span className="font-medium text-text">{submittedEmail}</span>{' '}
          belum terverifikasi, kami telah mengirimkan link verifikasi ke inbox Anda.
          Buka tautan tersebut untuk mengaktifkan akun sebelum masuk.
        </p>
        <p className="text-xs text-muted">
          Tidak menemukan email? Periksa folder Spam atau Promosi, lalu kirim ulang
          jika perlu.
        </p>

        <ResendVerificationButton
          email={submittedEmail}
          initialCooldownSeconds={60}
          className="w-full"
        />

        <p className="pt-1 text-center text-sm text-muted">
          Sudah verifikasi?{' '}
          <Link to="/login" className="text-primary underline">
            Ke halaman masuk
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4"
    >
      <h1 className="text-xl font-semibold">Buat akun</h1>

      {mutation.isError && (
        <p role="alert" className="text-sm text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}

      <TextField
        label="Nama"
        autoComplete="name"
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="Minimal 12 karakter"
        error={errors.password?.message}
        {...register('password')}
      />
      <TextField
        label="Ulangi password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />

      <Button type="submit" isLoading={mutation.isPending} className="w-full">
        Daftar
      </Button>

      <p className="text-center text-sm text-muted">
        Sudah punya akun?{' '}
        <Link to="/login" className="text-primary underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}
