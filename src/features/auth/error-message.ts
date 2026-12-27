import { ApiError } from '@/lib/api';

export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Terjadi kesalahan tak terduga.';
  if (error.code === 'INVALID_CREDENTIALS') return 'Email atau password salah.';

  if (error.code === 'LAST_OWNER') return 'Workspace harus punya minimal satu Owner.';
  if (error.code === 'ALREADY_MEMBER') return 'Email ini sudah menjadi anggota.';
  if (error.code === 'INVITATION_INVALID') {
    return 'Undangan tidak valid, kedaluwarsa, atau untuk email lain.';
  }

  if (error.code === 'VERSION_CONFLICT') {
    return 'Data sudah diubah pengguna lain. Tutup form, lalu buka lagi.';
  }
  if (error.code === 'INVALID_OWNER') return 'Penanggung jawab harus anggota workspace.';
  if (error.code === 'INVALID_STAGE') return 'Tahap sudah tidak tersedia. Muat ulang halaman.';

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