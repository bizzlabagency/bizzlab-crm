import { ApiError } from '@/lib/api/errors';

interface RefresherDeps {
  hasSession: () => Promise<boolean>;
  refresh: () => Promise<void>;
  withLock: <T>(task: () => Promise<T>) => Promise<T>;
}

export function createRefresher({ hasSession, refresh, withLock }: RefresherDeps) {
  let inFlight: Promise<boolean> | null = null;

  const run = () =>
    withLock(async () => {
      // Tab lain mungkin sudah memperbarui sesi selagi kita menunggu lock.
      if (await hasSession()) return true;

      try {
        await refresh();
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.kind === 'unauthorized') {
          return false;
        }
        throw error; // 429, 5xx, jaringan: bukan logout
      }
    });

  return () => {
    inFlight ??= run().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
}