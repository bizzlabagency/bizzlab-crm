import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { ApiError } from '@/lib/api';

const WORKSPACES_KEY = ['workspaces'] as const;

const isWorkspacesList = (key: QueryKey | undefined) =>
  key?.length === 1 && key[0] === WORKSPACES_KEY[0];

// Role dan keanggotaan bisa diubah dari sesi lain. Jika server menolak
// (403 FORBIDDEN) atau workspace tidak lagi terlihat (404), daftar workspace
// dimuat ulang supaya role aktif dan tombol yang tampil sesuai server.
// Daftar workspace sendiri dikecualikan agar tidak memicu loop.
export function shouldResyncAccess(error: unknown, key?: QueryKey): boolean {
  if (!(error instanceof ApiError) || isWorkspacesList(key)) return false;
  return (error.status === 403 && error.code === 'FORBIDDEN') || error.status === 404;
}

export function resyncAccess(client: QueryClient, error: unknown, key?: QueryKey): void {
  if (!shouldResyncAccess(error, key)) return;
  void client.invalidateQueries({ queryKey: WORKSPACES_KEY, exact: true });
}
