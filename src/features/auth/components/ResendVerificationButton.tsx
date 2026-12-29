import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';

interface ResendVerificationButtonProps {
  email: string;
  initialCooldownSeconds?: number;
  className?: string;
}

const DEFAULT_COOLDOWN_SECONDS = 60;

export function ResendVerificationButton({
  email,
  initialCooldownSeconds = 0,
  className,
}: ResendVerificationButtonProps) {
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const mutation = useMutation({
    mutationFn: () => authApi.resendVerification(email),
    gcTime: 0,
    onSuccess: () => {
      setCooldown(DEFAULT_COOLDOWN_SECONDS);
    },
  });

  const disabled = !email || cooldown > 0 || mutation.isPending;

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        isLoading={mutation.isPending}
        disabled={disabled}
        onClick={() => mutation.mutate()}
        className={className}
      >
        {cooldown > 0
          ? `Kirim ulang dalam ${cooldown} detik`
          : 'Kirim ulang email verifikasi'}
      </Button>

      {mutation.isSuccess && (
        <p role="status" className="text-xs text-success">
          {mutation.data.message}
        </p>
      )}

      {mutation.isError && (
        <p role="alert" className="text-xs text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}
    </div>
  );
}
