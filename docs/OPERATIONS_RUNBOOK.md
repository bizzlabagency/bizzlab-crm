# BizzLab CRM — Production Deployment & Operations Runbook

Last updated: 30 December 2026

Panduan operasional ringkas untuk deployment, pemeliharaan, manajemen paket Pro manual, backup/restore database, dan pemulihan insiden BizzLab CRM pada arsitektur **Same-Origin Docker (Railway Singapore + MongoDB Atlas Singapore + Resend + Cloudflare DNS)**.

---

## 1. Peta Infrastruktur Production

| Komponen | Layanan | Konfigurasi Kunci |
| :--- | :--- | :--- |
| **Domain & DNS** | Cloudflare DNS | `bizzlabcrm.com` (Production), `staging.bizzlabcrm.com` (Staging), `mail.bizzlabcrm.com` (Resend) |
| **App & API (Same-Origin)** | Railway (`asia-southeast1` / Singapore) | `Dockerfile` multi-stage + `railway.json` (`preDeployCommand` → `create-indexes.js`, healthcheck `/health/ready`) |
| **Database** | MongoDB Atlas (AWS Singapore `ap-southeast-1`) | Cluster `bizzlab-ccrm` · Database terpisah `bizzlab_staging` & `bizzlab_prod` dengan user `readWrite` terpisah |
| **Email Transaksional** | Resend | HTTPS API · `BizzLab CRM <no-reply@mail.bizzlabcrm.com>` (SPF, DKIM, DMARC aktif) |
| **Uptime Monitor** | UptimeRobot / BetterStack | HTTP GET `https://bizzlabcrm.com/health/ready` tiap 1–5 menit |

---

## 2. Checklist Setup Go-Live (15 Menit Saat Domain & Railway Siap)

### A. Domain & DNS (Cloudflare)
1. Beli domain **`bizzlabcrm.com`** (rekomendasi: Cloudflare Registrar atau registrar lain lalu arahkan nameserver ke Cloudflare).
2. Di Cloudflare DNS, pastikan mode SSL/TLS = **Full (strict)**.

### B. Database Production (MongoDB Atlas)
1. Di **Database Access**, buat user baru khusus production:
   - Username: `bizzlab_prod`
   - Password: *Autogenerate Secure Password* (simpan di password manager, **beda** dari `bizzlab_staging`)
   - Privileges: **Specific Privileges** → `readWrite` pada database **`bizzlab_prod`**
2. Format `MONGODB_URI` production:
   ```text
   mongodb+srv://bizzlab_prod:<PASSWORD_PROD>@bizzlab-ccrm.gywkrpn.mongodb.net/bizzlab_prod?retryWrites=true&w=majority&appName=bizzlab-ccrm
   ```

### C. Verifikasi Domain Email (Resend)
1. Di dashboard Resend → **Domains** → **Add Domain** → masukkan **`mail.bizzlabcrm.com`** (region Tokyo/Singapore jika tersedia, atau default).
2. Salin DNS record **SPF (MX/TXT)** dan **DKIM (TXT)** dari Resend ke Cloudflare DNS (Proxy status: **DNS only / awan abu-abu**).
3. Tambahkan juga record **DMARC** di Cloudflare DNS:
   - Type: `TXT` · Name: `_dmarc.mail` · Content (tahap awal 1–2 minggu): `v=DMARC1; p=quarantine; adkim=s; aspf=s; rua=mailto:dmarc@bizzlabcrm.com`
   - Setelah 1–2 minggu dipastikan tidak ada *false positive*, naikkan ke `p=reject` agar spoofing email otomatis diblokir.
   - Jika root domain `bizzlabcrm.com` tidak digunakan mengirim email langsung, pasang proteksi anti-spoofing pada apex domain: `TXT @ "v=spf1 -all"` dan `TXT _dmarc "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s"`.
4. Klik **Verify** di Resend hingga status hijau, lalu buat API Key khusus production.

### D. Deploy ke Railway (Singapore)
1. Buat project baru di Railway → **Deploy from GitHub repo** → pilih `bizzlabagency/bizzlab-crm` (branch `main`).
2. Di **Settings → Service**:
   - Region: **Southeast Asia (Singapore)**
   - Railway otomatis membaca [railway.json](../railway.json) (`Dockerfile`, `preDeployCommand: ["node", "server/scripts/create-indexes.js"]`, `healthcheckPath: "/health/ready"`).
3. Generate `SESSION_SECRET` unik untuk production (di PowerShell lokal):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
4. Isi **Variables** di Railway:
   ```env
   NODE_ENV=production
   SERVE_WEB=true
   TRUST_PROXY=1
   MONGODB_URI=mongodb+srv://bizzlab_prod:<PASSWORD_PROD>@bizzlab-ccrm.gywkrpn.mongodb.net/bizzlab_prod?retryWrites=true&w=majority&appName=bizzlab-ccrm
   SESSION_SECRET=<HASIL_GENERATE_48_BYTE_UNIK>
   CORS_ORIGINS=https://bizzlabcrm.com
   APP_PUBLIC_URL=https://bizzlabcrm.com
   MAIL_PROVIDER=resend
   RESEND_API_KEY=<RESEND_PROD_API_KEY>
   MAIL_FROM=BizzLab CRM <no-reply@mail.bizzlabcrm.com>
   VITE_BILLING_WHATSAPP=<628XXXXXXXXXX>
   VITE_BILLING_EMAIL=billing@bizzlabcrm.com
   ```
   *(Catatan: Jika Cloudflare Proxy **awan oranye** diaktifkan di depan Railway, ubah `TRUST_PROXY=2` agar rate limiter membaca IP asli pengunjung, bukan IP proxy Cloudflare. Jika DNS-only awan abu-abu, gunakan `TRUST_PROXY=1`.)*
5. Di **Settings → Networking → Public Networking**:
   - Pastikan **Target Port** diisi **`8080`** (Railway otomatis meng-inject `PORT=8080` ke dalam container — cocokkan dengan baris `API berjalan di port ...` di Deploy Logs).
   - Klik **`+ Custom Domain`** → tambahkan **`bizzlabcrm.com`** → pasang kedua DNS record yang diminta Railway (`CNAME @` dan `TXT _railway-verify`) ke Cloudflare DNS (awan abu-abu / DNS Only saat verifikasi) hingga status centang hijau & SSL aktif.

---

## 3. Operasional Rutin

### Aktivasi / Perpanjangan Pro Plan Manual
**Cara Rekomendasi (Lewat Railway SSH — paling aman, tidak perlu simpan password Atlas di laptop, dan kebal blokir DNS ISP):**

Pastikan sudah `railway login` & `railway link` (sekali saja di folder project), lalu jalankan 1 baris dari PowerShell:

```powershell
# Pro 30 hari (pelanggan bulanan):
railway ssh -- node server/scripts/set-plan.js pelanggan@email.com pro --days=30 --note=Transfer_BCA_INV001

# Pro tanpa batas waktu (mis. akun internal / owner):
railway ssh -- node server/scripts/set-plan.js owner@bizzlabcrm.com pro --forever --note=Akun_Internal

# Kembalikan ke Free (graceful downgrade — data lama aman):
railway ssh -- node server/scripts/set-plan.js pelanggan@email.com free --note=Masa_Aktif_Berakhir
```

*(Alternatif lokal jika jaringan mengizinkan `mongodb+srv://`: jalankan `npm --prefix server run admin:set-plan:prod -- ...` dengan `MONGODB_URI` mengarah ke database target.)*

### Migrasi Index Manual (Jika Dibutuhkan di Luar `preDeployCommand`)
```powershell
railway ssh -- node server/scripts/create-indexes.js
```

### Cek Log & Kesehatan Aplikasi
- **Liveness:** `GET https://bizzlabcrm.com/health/live` → `200 {"status":"ok"}`
- **Readiness (termasuk ping MongoDB):** `GET https://bizzlabcrm.com/health/ready` → `200 {"status":"ok"}` (atau `503` jika DB terputus)
- **Logs:** Buka tab **Deploy Logs** & **HTTP Logs** di Railway. Semua log berformat JSON terstruktur (Pino) lengkap dengan `X-Request-Id` — cocokkan dengan `ID: ...` dari pesan error user jika terjadi kendala.

---

## 4. Backup & Restore MongoDB (Wajib Selama di Atlas M0 Free)

Atlas M0 Free tidak menyertakan automated snapshot. Lakukan backup rutin mingguan (atau harian setelah klien aktif) menggunakan **MongoDB Database Tools** (`mongodump` / `mongorestore`) sampai upgrade ke tier ber-snapshot:

```powershell
# Backup (simpan ke folder lokal aman / cloud terenkripsi, JANGAN di dalam repo Git!)
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
mongodump --uri="$env:MONGODB_PROD_URI" --gzip --archive="bizzlab-prod-$stamp.archive.gz"

# Uji Restore ke database staging (JANGAN langsung timpa prod tanpa verifikasi!)
mongorestore --uri="$env:MONGODB_STAGING_URI" --gzip --archive="bizzlab-prod-$stamp.archive.gz" --nsFrom="bizzlab_prod.*" --nsTo="bizzlab_staging.*" --drop
```

---

## 5. Prosedur Darurat (Rollback & Rotasi Secret)

### Rollback Cepat (1 Klik di Railway)
1. Buka tab **Deployments** di Railway.
2. Pilih deployment stabil sebelumnya → klik menu titik tiga → **Rollback**.
3. Pastikan setiap perubahan skema DB ke depan selalu bersifat *additive* / backward-compatible agar rollback tidak pernah merusak data.

### Rotasi `SESSION_SECRET` (Jika Secret Diduga Bocor)
1. Generate `SESSION_SECRET` baru (48 byte acak) dan ganti di Railway Variables → redeploy.
2. **Efek:** Seluruh sesi aktif dan token verifikasi/reset/undangan yang belum terpakai otomatis menjadi tidak valid; semua user diminta login ulang dengan aman.

---

## 6. Go-Live Smoke Test Checklist (`https://bizzlabcrm.com`)

Jalankan checklist ini tepat setelah deployment pertama ke production:

- [ ] `GET https://bizzlabcrm.com/health/ready` mengembalikan `200 {"status":"ok"}`.
- [ ] Landing Page `/` terbuka mulus (animasi, smooth scroll, Pricing Section `#harga`, Google Fonts, logo, mobile responsive, **0 CSP/console error**).
- [ ] Registrasi akun baru → email verifikasi dari `no-reply@mail.bizzlabcrm.com` masuk **Inbox Gmail** (bukan Spam) → klik link `/verify-email#token=...` → fragment `#token=` otomatis hilang dari URL → verifikasi sukses.
- [ ] Login sebelum verifikasi ditolak `403` + tombol kirim ulang verifikasi bekerja dengan cooldown.
- [ ] Login setelah verifikasi sukses → cek DevTools Application Cookies: `bl_access` & `bl_refresh` memiliki flag `HttpOnly`, `Secure`, `SameSite=Lax`.
- [ ] Reload langsung di `/billing` dan `/account` → tetap `200` dan sesi terjaga.
- [ ] Forgot Password → email masuk Inbox → reset password → sesi di browser lain otomatis logout.
- [ ] Verifikasi aturan Free Plan (1 workspace, tidak bisa undang anggota, tema terkunci di Default, maks. 5 penambahan kustom non-default, prospek/proyek tidak dibatasi).
- [ ] Upgrade akun uji ke Pro via `admin:set-plan:prod` → buat workspace ke-2, undang anggota (email undangan masuk Inbox + accept invite sukses), aktifkan tema **Dark Mode** dan **Pro Studio**, cek warna badge konsisten di Dashboard, Prospek, Proyek, dan Pembayaran.
- [ ] Buat prospek → konversi ke proyek → catat pembayaran → cek Dashboard BI → Export CSV → Print Ringkasan Tagihan & Kwitansi (latar cetak putih bersih + logo BizzLab).
- [ ] Aktifkan monitor UptimeRobot pada `https://bizzlabcrm.com/health/ready` + uji notifikasi alert.
