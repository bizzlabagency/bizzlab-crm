import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { registerFormSchema } from '@/features/auth/schemas';

export function RegisterPage() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const mutation = useMutation({ mutationFn: authApi.register, gcTime: 0 });

  if (mutation.isSuccess) {
    return (
      <div role="status">
        <h1 className="text-xl font-semibold">Permintaan diterima</h1>
        <p className="mt-2 text-muted">Silakan masuk dengan akun Anda.</p>
        <Link to="/login" className="mt-4 inline-block text-primary underline">
          Ke halaman masuk
        </Link>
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
    </form>
  );
}