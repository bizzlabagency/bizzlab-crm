import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { emailOnlyFormSchema } from '@/features/auth/schemas';

export function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(emailOnlyFormSchema),
    defaultValues: { email: '' },
  });

  const mutation = useMutation({
    mutationFn: (email: string) => authApi.forgotPassword(email),
    gcTime: 0,
  });

  if (mutation.isSuccess) {
    return (
      <div role="status" className="space-y-4">
        <h1 className="text-xl font-semibold">Cek email Anda</h1>
        <p className="text-sm text-muted">{mutation.data.message}</p>
        <p className="text-xs text-muted">
          Tautan reset password berlaku terbatas dan hanya dapat dipakai satu kali.
        </p>
        <Link
          to="/login"
          className="inline-block text-sm text-primary underline"
        >
          Kembali ke halaman masuk
        </Link>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => mutation.mutate(values.email))}
      className="space-y-4"
    >
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Lupa password</h1>
        <p className="text-sm text-muted">
          Masukkan email akun Anda. Kami akan mengirimkan tautan untuk mengatur ulang
          password.
        </p>
      </div>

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

      <Button type="submit" isLoading={mutation.isPending} className="w-full">
        Kirim link reset password
      </Button>

      <p className="text-center text-sm text-muted">
        Ingat password Anda?{' '}
        <Link to="/login" className="text-primary underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}
