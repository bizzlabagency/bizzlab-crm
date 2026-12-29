import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { ResendVerificationButton } from '@/features/auth/components/ResendVerificationButton';
import { getErrorMessage } from '@/features/auth/error-message';
import { loginFormSchema } from '@/features/auth/schemas';
import { announce, applySignedIn } from '@/features/auth/session-cache';
import { ApiError } from '@/lib/api';

export function LoginPage() {
  const queryClient = useQueryClient();
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  // Redirect ditangani GuestOnly setelah data user terisi.
  const mutation = useMutation({
    mutationFn: authApi.login,
    gcTime: 0,
    onMutate: () => {
      setUnverifiedEmail(null);
    },
    onSuccess: async (user) => {
      await applySignedIn(queryClient, user);
      announce('signed-in');
    },
    onError: (error, variables) => {
      if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(variables.email.trim().toLowerCase());
      }
    },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4"
    >
      <h1 className="text-xl font-semibold">Masuk</h1>

      {mutation.isError && !unverifiedEmail && (
        <p role="alert" className="text-sm text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}

      {unverifiedEmail && (
        <div
          role="alert"
          className="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-3.5 text-sm"
        >
          <p className="font-medium text-warning">Email belum diverifikasi</p>
          <p className="text-xs text-muted">
            Buka link verifikasi yang telah dikirim ke{' '}
            <span className="font-medium text-text">{unverifiedEmail}</span>{' '}
            sebelum masuk.
          </p>
          <ResendVerificationButton email={unverifiedEmail} className="w-full" />
        </div>
      )}

      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />

      <div className="space-y-1.5">
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs text-primary underline">
            Lupa password?
          </Link>
        </div>
      </div>

      <Button type="submit" isLoading={mutation.isPending} className="w-full">
        Masuk
      </Button>

      <p className="text-center text-sm text-muted">
        Belum punya akun?{' '}
        <Link to="/register" className="text-primary underline">
          Daftar
        </Link>
      </p>
    </form>
  );
}
