import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { queryClient } from '@/app/query-client';
import { Toaster } from '@/components/ui/Toaster';
import { authApi } from '@/features/auth/api';
import { withAuthLock } from '@/features/auth/lock';
import { createRefresher } from '@/features/auth/refresher';
import {
  applyExpired,
  listenToOtherTabs,
} from '@/features/auth/session-cache';
import { setUnauthorizedHandler } from '@/lib/api';

const refreshSession = createRefresher({
  hasSession: authApi.hasSession,
  refresh: authApi.refresh,
  withLock: withAuthLock,
});

// Dipasang di level modul agar siap sebelum query pertama berjalan.
setUnauthorizedHandler(async () => {
  const renewed = await refreshSession();
  if (!renewed) applyExpired(queryClient);
  return renewed;
});
listenToOtherTabs(queryClient);

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}