import { ApiError } from '@/lib/api';

export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Terjadi kesalahan tak terduga.';
  if (error.code === 'INVALID_CREDENTIALS') return 'Email atau password salah.';
  if (error.code === 'EMAIL_NOT_VERIFIED') {
    return 'Email belum diverifikasi. Silakan cek inbox atau kirim ulang link verifikasi.';
  }
  if (error.code === 'VERIFICATION_TOKEN_INVALID') {
    return 'Link verifikasi tidak valid atau sudah kedaluwarsa.';
  }
  if (error.code === 'RESET_TOKEN_INVALID') {
    return 'Link reset password tidak valid atau sudah kedaluwarsa.';
  }
  if (error.code === 'PLAN_LIMIT_EXCEEDED') {
    return error.message || 'Batas paket Free telah tercapai. Upgrade ke Pro untuk melanjutkan.';
  }

  // RBAC server. Role mungkin baru diubah dari sesi lain; daftar workspace
  // dimuat ulang otomatis (lihat access-sync).
  if (error.code === 'FORBIDDEN') return 'Anda tidak punya akses untuk aksi ini.';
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

  if (error.code === 'STAGE_NAME_TAKEN') return 'Nama tahap sudah dipakai.';
  if (error.code === 'STAGE_LIMIT') return 'Jumlah tahap sudah mencapai batas (30).';
  if (error.code === 'STAGE_IN_USE') return 'Tahap masih berisi prospek. Pilih tahap tujuan.';
  if (error.code === 'LAST_STAGE_OF_TYPE') {
    return 'Pipeline harus punya minimal satu tahap berjalan, menang, dan kalah.';
  }
  if (error.code === 'STAGE_ORDER_MISMATCH') return 'Daftar tahap sudah berubah. Coba lagi.';

  if (error.code === 'INVALID_TARGET_STAGE') return 'Tahap tujuan tidak valid. Pilih tahap lain.';
  if (error.code === 'PIPELINE_MISSING') return 'Pipeline workspace belum tersedia.';

  if (error.code === 'INVALID_PROJECT_STATUS') {
    return 'Status proyek sudah tidak tersedia. Muat ulang halaman.';
  }
  if (error.code === 'PROJECT_STATUS_MISSING') return 'Status proyek workspace belum tersedia.';
  if (error.code === 'PROJECT_STATUS_NAME_TAKEN') return 'Nama status proyek sudah dipakai.';
  if (error.code === 'PROJECT_STATUS_LIMIT') {
    return 'Jumlah status proyek sudah mencapai batas (30).';
  }
  if (error.code === 'PROJECT_STATUS_IN_USE') {
    return 'Status masih berisi proyek. Pilih status tujuan.';
  }
  if (error.code === 'LAST_PROJECT_STATUS_OF_TYPE') {
    return 'Workspace harus punya minimal satu status berjalan, selesai, dan dibatalkan.';
  }
  if (error.code === 'PROJECT_STATUS_ORDER_MISMATCH') {
    return 'Daftar status proyek sudah berubah. Coba lagi.';
  }
  if (error.code === 'INVALID_TARGET_PROJECT_STATUS') {
    return 'Status tujuan tidak valid. Pilih status lain.';
  }
  if (error.code === 'PRO_BONO_VALUE_INVALID') {
    return 'Proyek Pro Bono harus memiliki nilai Rp0.';
  }
  if (error.code === 'PROSPECT_NOT_WON') {
    return 'Hanya prospek dengan tahap menang yang dapat dikonversi menjadi proyek.';
  }
  if (error.code === 'PROSPECT_ALREADY_CONVERTED') {
    return 'Prospek ini sudah pernah dikonversi menjadi proyek.';
  }

  if (error.code === 'PROJECT_PRO_BONO_NO_PAYMENT') {
    return 'Proyek Pro Bono tidak menerima pencatatan pembayaran.';
  }
  if (error.code === 'PAYMENT_EXCEEDS_PROJECT_VALUE') {
    return 'Nominal pembayaran melebihi sisa tagihan proyek.';
  }
  if (error.code === 'PROJECT_HAS_PAYMENTS_PRO_BONO') {
    return 'Proyek yang sudah memiliki pembayaran tidak dapat diubah menjadi Pro Bono.';
  }
  if (error.code === 'PROJECT_VALUE_BELOW_PAID') {
    return 'Nilai proyek tidak boleh lebih kecil dari total pembayaran yang sudah tercatat.';
  }

  if (error.code === 'INVALID_CATEGORY') {
    return 'Kategori sudah tidak tersedia. Muat ulang halaman.';
  }
  if (error.code === 'CATEGORIES_MISSING') return 'Kategori workspace belum tersedia.';
  if (error.code === 'CATEGORY_NAME_TAKEN') return 'Nama kategori sudah dipakai.';
  if (error.code === 'CATEGORY_LIMIT') {
    return 'Jumlah kategori sudah mencapai batas (50).';
  }
  if (error.code === 'CATEGORY_IN_USE') {
    return 'Kategori masih dipakai. Pilih kategori tujuan.';
  }
  if (error.code === 'LAST_CATEGORY') {
    return 'Workspace harus memiliki minimal satu kategori.';
  }
  if (error.code === 'CATEGORY_ORDER_MISMATCH') return 'Daftar kategori sudah berubah. Coba lagi.';
  if (error.code === 'INVALID_TARGET_CATEGORY') {
    return 'Kategori tujuan tidak valid. Pilih kategori lain.';
  }

  if (error.code === 'NOT_FOUND') return 'Data tidak ditemukan. Muat ulang halaman.';
  if (error.code === 'CONFLICT') return 'Data sudah ada.';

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