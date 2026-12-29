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

  it('memetakan error domain proyek, pembayaran, dan kategori (Phase 6-10)', () => {
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 409, code: 'PROSPECT_ALREADY_CONVERTED', message: 'x' })))
      .toContain('sudah pernah dikonversi');
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 409, code: 'PAYMENT_EXCEEDS_PROJECT_VALUE', message: 'x' })))
      .toContain('melebihi sisa tagihan');
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 409, code: 'PROJECT_HAS_PAYMENTS_PRO_BONO', message: 'x' })))
      .toContain('tidak dapat diubah menjadi Pro Bono');
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 409, code: 'CATEGORY_IN_USE', message: 'x' })))
      .toContain('Kategori masih dipakai');
  });

  it('memetakan error verifikasi email dan reset password (Phase 14)', () => {
    expect(getErrorMessage(new ApiError({ kind: 'forbidden', status: 403, code: 'EMAIL_NOT_VERIFIED', message: 'x' })))
      .toContain('Email belum diverifikasi');
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 400, code: 'VERIFICATION_TOKEN_INVALID', message: 'x' })))
      .toContain('Link verifikasi tidak valid');
    expect(getErrorMessage(new ApiError({ kind: 'http', status: 400, code: 'RESET_TOKEN_INVALID', message: 'x' })))
      .toContain('Link reset password tidak valid');
    expect(getErrorMessage(new ApiError({ kind: 'forbidden', status: 403, code: 'PLAN_LIMIT_EXCEEDED', message: 'Paket Free hanya 1 workspace.' })))
      .toBe('Paket Free hanya 1 workspace.');
  });
});
