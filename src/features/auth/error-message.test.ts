import { describe, expect, it } from 'vitest';

import { getErrorMessage } from '@/features/auth/error-message';
import { ApiError } from '@/lib/api';

describe('pesan error', () => {
  it('membedakan penolakan role (FORBIDDEN) dari penolakan CSRF', () => {
    expect(getErrorMessage(new ApiError({ kind: 'forbidden', status: 403, code: 'FORBIDDEN', message: 'x' })))
      .toBe('Anda tidak punya akses untuk aksi ini.');
    expect(getErrorMessage(new ApiError({ kind: 'forbidden', status: 403, code: 'CSRF_REJECTED', message: 'x' })))
      .toBe('Request ditolak server.');
  });

  it('memetakan konflik versi dan jaringan', () => {
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 409, code: 'VERSION_CONFLICT', message: 'x' })))
      .toContain('diubah pengguna lain');
    expect(getErrorMessage(new ApiError({ kind: 'network', message: 'x' })))
      .toBe('Tidak dapat terhubung ke server.');
  });
});
