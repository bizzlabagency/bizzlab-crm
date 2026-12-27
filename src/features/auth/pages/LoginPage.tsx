import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { loginFormSchema } from '@/features/auth/schemas';
import { announce, applySignedIn } from '@/features/auth/session-cache';

export function LoginPage() {
  const queryClient = useQueryClient();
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
    onSuccess: async (user) => {
      await applySignedIn(queryClient, user);
      announce('signed-in');
    },
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4"
    >
      <h1 className="text-xl font-semibold">Masuk</h1>

      {mutation.isError && (
        <p role="alert" className="text-sm text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}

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
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />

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