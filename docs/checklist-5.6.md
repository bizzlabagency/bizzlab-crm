# Checklist manual Fase 5.6

Siapkan 3 akun (Owner, Admin, Member) di satu workspace, dan 1 akun di workspace lain.

## Prospek
- [ ] Tambah, buka detail, ubah, hapus
- [ ] Cari, filter penanggung jawab, sorting, pindah halaman
- [ ] Pindah tahap, lalu cek riwayat aktivitas
- [ ] Dua tab mengubah prospek yang sama: tab kedua mendapat pesan konflik

## Pipeline
- [ ] Tambah, ganti nama, urutkan tahap
- [ ] Hapus tahap yang berisi prospek: diminta tahap tujuan

## Role
- [ ] Owner: semua aksi, termasuk ubah role
- [ ] Admin: hapus prospek, kelola pipeline, undang; tidak bisa ubah role
- [ ] Member: tambah dan ubah prospek; tidak bisa hapus, kelola pipeline, atau undang

## Workspace dan sesi
- [ ] Ganti workspace: data tidak tercampur
- [ ] URL detail prospek workspace lain: tidak ditemukan
- [ ] Refresh halaman tetap login; logout lalu tombol Back tidak menampilkan data
- [ ] API dimatikan: muncul pesan tidak dapat terhubung
