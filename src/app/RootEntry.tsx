import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router';

import { currentUserQuery } from '@/features/auth/queries';

const LandingPage = lazy(async () => ({
  default: (await import('@/features/landing/pages/LandingPage')).LandingPage,
}));

function BlankCanvasFallback() {
  return <div aria-busy="true" className="min-h-dvh bg-canvas" />;
}

/**
 * Opsi A (adaptif pada root "/"):
 * - Pengunjung belum login -> menampilkan Landing Page BizzLab CRM.
 * - Pengguna yang sudah login -> meneruskan ke Outlet (WorkspaceGate > AppLayout > HomePage).
 */
export function RootEntry() {
  const { data, isPending } = useQuery(currentUserQuery);

  if (isPending) {
    return <BlankCanvasFallback />;
  }

  if (data) {
    return <Outlet />;
  }

  return (
    <Suspense fallback={<BlankCanvasFallback />}>
      <LandingPage />
    </Suspense>
  );
}
