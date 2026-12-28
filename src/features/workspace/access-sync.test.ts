import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

import { resyncAccess, shouldResyncAccess } from '@/features/workspace/access-sync';
import { ApiError } from '@/lib/api';

const apiError = (status: number, code: string, kind: ApiError['kind'] = 'http') =>
  new ApiError({ kind, status, code, message: 'x' });

describe('sinkronisasi akses workspace', () => {
  it('memuat ulang daftar workspace setelah 403 FORBIDDEN atau 404', () => {
    expect(shouldResyncAccess(apiError(403, 'FORBIDDEN', 'forbidden'), ['workspaces', 'w1', 'stages'])).toBe(true);
    expect(shouldResyncAccess(apiError(404, 'NOT_FOUND'), ['workspaces', 'w1', 'prospects'])).toBe(true);
    expect(shouldResyncAccess(apiError(403, 'FORBIDDEN', 'forbidden'))).toBe(true);
  });

  it('mengabaikan CSRF, validasi, konflik, jaringan, dan error non-API', () => {
    expect(shouldResyncAccess(apiError(403, 'CSRF_REJECTED', 'forbidden'))).toBe(false);
    expect(shouldResyncAccess(apiError(400, 'VALIDATION_ERROR', 'validation'))).toBe(false);
    expect(shouldResyncAccess(apiError(409, 'VERSION_CONFLICT'))).toBe(false);
    expect(shouldResyncAccess(new ApiError({ kind: 'network', message: 'x' }))).toBe(false);
    expect(shouldResyncAccess(new Error('x'))).toBe(false);
  });

  it('tidak berulang untuk query daftar workspace itu sendiri', () => {
    expect(shouldResyncAccess(apiError(404, 'NOT_FOUND'), ['workspaces'])).toBe(false);
  });

  it('hanya meng-invalidate daftar workspace (exact)', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');

    resyncAccess(client, apiError(403, 'FORBIDDEN', 'forbidden'), ['workspaces', 'w1', 'stages']);
    resyncAccess(client, apiError(409, 'VERSION_CONFLICT'));

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['workspaces'], exact: true });
  });
});
