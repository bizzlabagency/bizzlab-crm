import { ApiError } from '@/lib/api';

export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Terjadi kesalahan tak terduga.';
  if (error.code === 'INVALID_CREDENTIALS') return 'Email atau password salah.';

  switch (error.kind) {
    case 'network':
      return 'Tidak dapat terhubung ke server.';
    case 'rate_limit':
      return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
    case 'validation':
      return 'Periksa kembali data yang diisi.';
    case 'forbidden':
      return 'Request ditolak server.';
    default:
      return error.requestId
        ? `Terjadi kesalahan. ID: ${error.requestId}`
        : 'Terjadi kesalahan. Coba lagi.';
  }
}