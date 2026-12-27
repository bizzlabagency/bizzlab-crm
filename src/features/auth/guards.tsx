import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';

import { Button } from '@/components/ui/Button';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';

function Loading() {
  return (
    <p role="status" className="grid min-h-dvh place-items-center text-muted">
      Memuat sesi…
    </p>
  );
}

function safePath(value: unknown): string {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : '/';
}

export function RequireAuth() {
  const location = useLocation();
  const { data, error, isPending, refetch } = useQuery(currentUserQuery);

  if (isPending) return <Loading />;

  if (data === undefined) {
    return (
      <div className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
        <p role="alert">{getErrorMessage(error)}</p>
        <Button onClick={() => void refetch()}>Coba lagi</Button>
      </div>
    );
  }

  if (data === null) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}

export function GuestOnly() {
  const location = useLocation();
  const { data, isPending } = useQuery(currentUserQuery);

  if (isPending) return <Loading />;

  if (data) {
    const state = location.state as { from?: unknown } | null;
    return <Navigate to={safePath(state?.from)} replace />;
  }

  return <Outlet />;
}