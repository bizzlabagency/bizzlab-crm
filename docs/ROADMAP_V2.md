# BizzLab CRM — Roadmap V2 (Feature Maturity, Monetization & Production Deployment)

Last updated: 30 December 2026

## 1. Tujuan Roadmap V2

Membawa BizzLab CRM dari V1 (fitur bisnis inti lengkap di lokal, Phase 1–12) menjadi produk SaaS publik yang matang, siap monetisasi (**Free Plan vs Pro Plan**), aman, dan berjalan stabil di production pada domain **`bizzlabcrm.com`**.

### Target Arsitektur Production
- **Domain:** `bizzlabcrm.com` (DNS via Cloudflare; staging di `staging.bizzlabcrm.com`).
- **Hosting & Topologi:** **Railway** (region Singapore, auto-deploy dari GitHub) menjalankan **Single Docker Container** (`SERVE_WEB=true`) di mana Express melayani `/api/v1/*`, `/health/*`, dan static build Vite (`dist/`) dalam **1 origin yang sama (Same-Origin)** agar cookie `HttpOnly` + `SameSite=Lax` + `credentials: 'same-origin'` tetap utuh tanpa kompromi keamanan.
- **Database:** **MongoDB Atlas** (AWS Singapore `ap-southeast-1`, native Replica Set untuk transaksi), database terpisah untuk `staging` dan `production`.
- **Email Transaksional:** **Resend** (HTTPS API, subdomain pengirim `no-reply@mail.bizzlabcrm.com` dengan SPF, DKIM, DMARC). Mode lokal & test memakai `ConsoleMailer` agar development dan CI tidak bergantung pada akun email eksternal.

---

## 2. Model Monetisasi: Free Plan vs Pro Plan (Per Akun)

- **Kepemilikan Plan:** Melekat pada **Akun (`User.plan`: `'free' | 'pro'`, `planExpiresAt: Date | null`)**.
- **Pemilik Paket Workspace:** Setiap `Workspace` menyimpan `ownerId` (pembuat / *Billing Owner*). Status kapabilitas sebuah workspace (`free` vs `pro`) selalu dihitung secara real-time di server dari plan aktif milik `workspace.ownerId`.
- **Harga Target:**
  - **Free Plan:** **Rp0 / selamanya**
  - **Pro Plan:** **Rp149.000 / bulan** *(promo peluncuran / paket tahunan ditentukan setelah live)*

| Fitur / Kapasitas | **Free Plan (Rp0)** | **Pro Plan (Rp149.000/bln per akun)** |
| :--- | :--- | :--- |
| **Workspace Milik Sendiri** | Maks. **1 Workspace Free** | **Tak terbatas** *(otomatis Workspace Pro; soft cap teknis anti-spam)* |
| **Undang Admin / Member di Workspace Sendiri** | **Tidak bisa** (solo workspace) | **Bisa** (kolaborasi tim penuh) |
| **Bergabung ke Workspace Orang Lain (Undangan)** | **Bisa** (tetap bisa jadi Admin/Member di Workspace Pro) | **Bisa** |
| **Tema Tampilan** | **Default (Light) saja** (tidak bisa ubah tema) | **Default (Light), Dark, Pro**, & tema eksklusif mendatang |
| **Pipeline, Status Proyek & Kategori** | **Ubah nama (rename) bebas**; maks. **+5 penambahan kustom (non-default)** | **Penuh** (sesuai batas aman sistem 50/workspace) |
| **Jumlah Prospek, Proyek & Pembayaran** | **Tidak dibatasi** | **Tidak dibatasi** |
| **Export CSV, Print Kuitansi & Dashboard BI** | **Tersedia penuh** | **Tersedia penuh** |

### Aturan Keamanan & Downgrade
- Semua pengecekan kuota/entitlement wajib dijalankan di **backend** di dalam transaksi (lock dokumen `User` saat membuat workspace baru; `lockWorkspace(workspaceId, session)` saat aksi di dalam workspace) agar bebas *race condition*.
- **Graceful Downgrade:** Jika masa aktif Pro berakhir dan kembali ke Free:
  - Data lama, member lama, dan multi-workspace lama **tidak dihapus** serta tetap dapat diakses.
  - Aksi tambah workspace baru, tambah/undang member baru, dan penambahan item kustom di atas kuota Free diblokir dengan `403 PLAN_LIMIT_EXCEEDED`.
  - Tema tampilan otomatis kembali ke `default` (Light) sampai akun kembali Pro.
- **Tahapan Pembayaran (Linear):**
  - **V2 (Before Live):** Aktivasi Pro secara manual (alur konfirmasi WhatsApp/Email dari halaman `/billing` + CLI admin aman `npm run admin:set-plan` + koleksi audit `PlanEvent`).
  - **V3 (Post-Live):** Integrasi Payment Gateway Indonesia (**Midtrans / Xendit**) memanggil `billingService.setUserPlan(...)` yang sama persis tanpa refactor entitlements.

---

## 3. Urutan Phase Roadmap V2

### Phase 13 — Public Landing Page & Initial Brand Assets *(Completed — Commit `c36f655`)*
- Brand assets (`public/favicon.svg`, `public/brand/bizzlab-logo.png`, `public/brand/bizzlab-logo-white.png`), integrasi logo di `AuthLayout.tsx`, metadata SEO/OG & Google Fonts (`Inter`, `Plus Jakarta Sans`) di `index.html`.
- Adaptive Root Entry (`src/app/RootEntry.tsx`): guest di `/` melihat `LandingPage`, user login melihat `HomePage` (Dashboard); `/landing` tersedia eksplisit.
- Public Landing Page (`src/features/landing/`) dengan GSAP + Lenis (`vendor-motion` chunk), `usePrefersReducedMotion`, intro overlay, sticky feature mockups, problem/solution, how-it-works, security, FAQ, dan closing CTA.

---

### Phase 14 — Email Infrastructure & Auth Lifecycle Production *(Completed)*
**Tujuan:** Mengaktifkan verifikasi email wajib saat registrasi, pemulihan kata sandi mandiri, dan pengiriman undangan workspace via email.

**Ruang lingkup teknis:**
1. **Email Infrastructure (`Mailer` Abstraction):**
   - Interface `Mailer` dengan implementasi `ConsoleMailer` (`MAIL_PROVIDER=console` untuk dev/test) dan `ResendMailer` (`MAIL_PROVIDER=resend` via native `fetch` HTTPS API, tanpa dependency berat).
   - Validasi environment baru di `server/src/config/env.ts`: `APP_PUBLIC_URL`, `MAIL_PROVIDER`, `RESEND_API_KEY`, `MAIL_FROM`, `EMAIL_VERIFY_TTL_MINUTES` (default `60`), `PASSWORD_RESET_TTL_MINUTES` (default `30`).
   - Template email bersih (HTML + plain-text fallback) dengan aset logo PNG teroptimasi (kompatibel Gmail/Outlook).
2. **Model & Token Keamanan:**
   - Tambah `emailVerifiedAt: Date | null` pada `User` (default `null`).
   - Model `AuthToken` untuk `email_verification` & `password_reset`: token 32 byte acak (`base64url`), disimpan sebagai HMAC-SHA256 dengan prefix purpose, single-use (`usedAt`), dan MongoDB TTL index pada `expiresAt`.
   - Semua link email memakai URL fragment (`#token=...`) agar token tidak masuk server access log atau header `Referer`.
3. **Alur Registrasi & Verifikasi Email:**
   - Registrasi membuat akun `emailVerifiedAt: null`, menerbitkan token verifikasi, dan mengirim email link `/verify-email#token=...`.
   - **Anti-enumeration & Anti-squatting:** Respons `202` tetap identik; jika email sudah terdaftar tetapi *belum* terverifikasi, registrasi ulang menimpa `name`/`passwordHash` dan menerbitkan token baru.
   - **Login sebelum verifikasi:** Tetap jalankan `verifyPassword` (anti timing-leak), lalu tolak dengan `403 EMAIL_NOT_VERIFIED` disertai UI tombol *"Kirim ulang email verifikasi"*.
   - **Verifikasi wajib via `POST /api/v1/auth/verify-email`** (bukan `GET`, mencegah email scanner/antivirus mengonsumsi token otomatis).
   - Endpoint `POST /api/v1/auth/resend-verification` dengan rate-limit ketat + cooldown 60 detik per email.
4. **Forgot & Reset Password:**
   - `POST /api/v1/auth/forgot-password` → respons `202` identik (anti-enumeration), kirim link `/reset-password#token=...`.
   - `POST /api/v1/auth/reset-password` → validasi token & password baru (min. 12 karakter), update `passwordHash`, **cabut seluruh sesi aktif user (`Session.deleteMany`)**, dan tandai `emailVerifiedAt` jika sebelumnya belum terverifikasi.
   - Halaman frontend `/verify-email`, `/forgot-password`, dan `/reset-password`.
5. **Workspace Invitation via Email:**
   - Saat Owner/Admin membuat undangan di `/members`, backend otomatis mengirim email undangan berisi nama workspace, role, pengundang, dan tombol `/invite#token=...`.
   - Tombol **"Salin Link"** tetap dipertahankan di UI sebagai fallback (mis. kirim via WhatsApp).
6. **Verifikasi:** Automated unit & integration tests (backend + frontend), lint, typecheck, build, dan browser check seluruh alur auth.

---

### Phase 15 — Account Settings, Brand Completion & Plan/Entitlements System (Free vs Pro) *(Completed)*
**Tujuan:** Melengkapi pengelolaan akun pribadi, konsistensi branding di seluruh aplikasi, dan fondasi monetisasi Free vs Pro per akun (dengan alur upgrade manual yang siap disambungkan ke payment gateway).

**Ruang lingkup teknis:**
1. **Halaman Pengaturan Akun (`/account`):**
   - Akses cepat dari header/profil user.
   - Edit nama profil user & tampilkan info email + status verifikasi + ringkasan paket aktif (`Free` / `Pro` + masa berlaku).
   - **Ganti Password** (verifikasi password saat ini, min. 12 karakter, otomatis mencabut sesi perangkat lain).
   - **Keluar dari Semua Perangkat** (`POST /api/v1/auth/logout-all`).
2. **Konsistensi Branding Menyeluruh:**
   - Pasang logo BizzLab di sidebar `AppLayout.tsx` (desktop & mobile drawer).
   - Pasang logo BizzLab di kop cetak `ProjectBillingPrintPage` & `PaymentReceiptPrintPage` (Phase 12).
   - Lengkapi OG image (`og:image`) di `index.html` untuk preview link `bizzlabcrm.com`.
3. **Plan & Entitlements Engine (Server-Side & Anti Race Condition):**
   - Tambah `plan: 'free' | 'pro'`, `planExpiresAt: Date | null`, `planLockVersion` pada `User`, `ownerId` pada `Workspace` (plus script backfill `ownerId` & `isDefault` pada stages/project-statuses/categories existing), dan koleksi audit `PlanEvent`.
   - Modul terpusat `server/src/config/plans.ts` & `server/src/services/entitlements.ts`:
     - Pembuatan workspace baru: Free maks. 1 workspace milik sendiri (transaksional dengan lock dokumen `User`); Pro tak terbatas (otomatis Workspace Pro).
     - Undangan / tambah Admin & Member: hanya diizinkan pada Workspace Pro (berdasarkan plan `workspace.ownerId`); user Free tetap boleh menerima undangan ke Workspace Pro orang lain.
     - Pipeline stages, project statuses & categories: rename item existing bebas untuk semua; penambahan item **kustom (non-default)** pada Workspace Free dibatasi maks. 5 penambahan kustom, Pro penuh.
     - Error terstruktur `403 PLAN_LIMIT_EXCEEDED` dengan metadata `{ feature, current, limit, requiredPlan: 'pro' }`.
   - Graceful downgrade otomatis ketika `planExpiresAt <= now`.
4. **UI Billing, Upgrade Manual & Pricing Landing Page:**
   - Halaman **Paket & Tagihan (`/billing`)** menampilkan status paket akun, pemakaian kuota real-time, perbandingan Free vs Pro, dan tombol **Upgrade ke Pro** (alur konfirmasi manual via WhatsApp/Email yang otomatis mengisi email & ID akun).
   - **Upgrade Modal** otomatis saat user Free menyentuh batas fitur Pro.
   - Tambah **Pricing Section** (Free Rp0 vs Pro Rp149.000/bln) di Public Landing Page (`src/features/landing/`).
   - Script CLI admin aman: `npm run admin:set-plan -- email@contoh.com pro --days=30` (dengan pencatatan ke `PlanEvent`).
5. **Verifikasi:** Automated unit & integration tests (termasuk race condition & graceful downgrade), lint, typecheck, build, dan browser check.

---

### Phase 16 — Pro Theme System (Default Light, Dark & Pro) & Pre-Launch Polish *(Completed)*
**Tujuan:** Menghadirkan sistem tema multi-varian berbasis token CSS yang di-gate secara bersih untuk pengguna Pro, serta pemolesan akhir sebelum packaging production.

**Ruang lingkup teknis:**
1. **Sistem 3 Tema Berbasis Token Semantik (`src/styles/global.css`):**
   - `default` (Light — tampilan saat ini, tersedia untuk semua akun termasuk Free).
   - `dark` (Dark Mode — kontras tinggi, nyaman untuk kerja malam, khusus akun Pro).
   - `pro` (Tema Pro — identitas visual premium BizzLab, khusus akun Pro).
   - Dirancang modular agar mudah menambah tema eksklusif baru di masa depan.
2. **Persistensi & Enforcement Server-Side:**
   - Field `theme: 'default' | 'dark' | 'pro'` pada `User` (sinkron lintas perangkat + mirror di `localStorage` dengan inline init script ringan agar tidak terjadi flash/flicker tema saat halaman dimuat).
   - Endpoint update tema memverifikasi plan user di backend: akun Free ditolak jika mencoba mengaktifkan `dark` / `pro`; saat akun Pro downgrade ke Free, tema efektif otomatis jatuh kembali ke `default`.
   - Selector tema di halaman `/account` (menampilkan preview tema; untuk user Free opsi Dark & Pro menampilkan badge Pro + pemicu Upgrade Modal).
3. **Audit & Polish Pra-Produksi:**
   - Pastikan seluruh halaman (termasuk Dashboard charts, modal, dropdown, badge status, dan mode print receipt yang tetap memaksa latar putih bersih saat dicetak!) tampil konsisten di ketiga tema.
   - Script helper backfill `emailVerifiedAt` jika dibutuhkan untuk migrasi akun staging/dev.
4. **Verifikasi:** Automated tests, lint, typecheck, build, dan browser visual check di semua tema (Default, Dark, Pro) + print preview.

---

### Phase 17 — Production Packaging & Same-Origin Serving *(Completed)*
**Tujuan:** Mengemas frontend + backend ke dalam 1 container production yang terverifikasi secara lokal dan di CI.

**Ruang lingkup teknis:**
1. **Same-Origin Static Serving (`SERVE_WEB=true`):**
   - Express menyajikan hasil build `dist/` saat `SERVE_WEB=true` dengan header cache optimal:
     - `/assets/*` → `Cache-Control: public, max-age=31536000, immutable`
     - `index.html` → `Cache-Control: no-cache`
   - SPA fallback untuk semua route non-`/api` dan non-`/health` agar React Router (`/landing`, `/verify-email`, `/account`, `/billing`, `/prospects/...`, dll.) bekerja saat direct load/refresh.
2. **Penyesuaian Helmet & CSP untuk Production:**
   - Pastikan `Content-Security-Policy` mengizinkan Google Fonts (`https://fonts.googleapis.com` di `style-src` dan `https://fonts.gstatic.com` di `font-src`), style GSAP/Lenis, init tema, asset `/brand/*`, serta mode print receipt Phase 12 tanpa error console.
3. **Containerization:**
   - Multi-stage `Dockerfile` berbasis `node:22-bookworm-slim` (kompatibel penuh dengan native module `argon2`), build frontend & server TypeScript, jalankan sebagai non-root user.
   - `.dockerignore` yang bersih (mengecualikan `node_modules`, `.env*`, `Bizzlab Logo/`, `.git`, dll.).
   - Konfigurasi release/startup command untuk menjalankan `npm run db:indexes` sebelum atau saat rollout (wajib karena `autoIndex: false` saat `NODE_ENV=production`).
4. **CI & Local Production Dry-Run:**
   - Tambah validasi `docker build` di `.github/workflows/ci.yml`.
   - Uji coba menjalankan container production di lokal terhadap MongoDB replica set lokal dan cek semua route, auth cookie, CSP, serta `/health/ready`.

---

### Phase 18 — Cloud Infrastructure & Deployment (Railway + Atlas + `bizzlabcrm.com`)
**Tujuan:** Menyiapkan infrastruktur cloud dan melakukan deployment Staging → Production.

**Ruang lingkup:**
1. **Domain & DNS:**
   - Pembelian domain `bizzlabcrm.com` dan pengaturan DNS di Cloudflare.
   - Routing subdomain: `bizzlabcrm.com` (Production), `staging.bizzlabcrm.com` (Staging), `mail.bizzlabcrm.com` (Resend).
2. **MongoDB Atlas (AWS Singapore `ap-southeast-1`):**
   - Buat database terpisah `bizzlab_staging` dan `bizzlab_prod`.
   - Buat DB user khusus per environment dengan hak least-privilege (`readWrite` hanya pada database target) dan atur Network Access.
   - Jalankan `npm run db:indexes` pada database target.
3. **Resend Email Verification:**
   - Verifikasi domain `mail.bizzlabcrm.com` di Resend + pasang DNS record **SPF, DKIM, dan DMARC** di Cloudflare.
   - Uji kirim email ke Gmail & pastikan lolos SPF/DKIM/DMARC (masuk Inbox, bukan Spam).
4. **Railway Deployment:**
   - Project Railway (region Singapore) dengan 2 environment: `staging` dan `production`.
   - Konfigurasi seluruh secrets (`SESSION_SECRET` unik 48+ byte per environment, `MONGODB_URI`, `RESEND_API_KEY`, `APP_PUBLIC_URL`, `CORS_ORIGINS`, `TRUST_PROXY=1`, `SERVE_WEB=true`, `NODE_ENV=production`).
   - Pasang custom domain + verifikasi SSL/HTTPS aktif & healthcheck `/health/ready`.

---

### Phase 19 — Go-Live Verification & Ops Baseline
**Tujuan:** Memastikan aplikasi siap dipakai user nyata dengan monitoring, backup, dan prosedur darurat yang jelas.

**Ruang lingkup:**
1. **Uptime Monitoring & Alerting:**
   - Pasang monitor (UptimeRobot / BetterStack) ke `GET https://bizzlabcrm.com/health/ready` setiap 1–5 menit dengan notifikasi ke email/Telegram/Discord.
2. **Strategi Backup & Restore MongoDB:**
   - Jadwal backup rutin (`mongodump` terenkripsi jika masih di Atlas M0 Free, atau aktifkan automated snapshots saat upgrade ke tier berbayar) + tes restore minimal 1 kali ke database staging.
3. **Production Runbook (`docs/OPERATIONS_RUNBOOK.md`):**
   - Prosedur deploy rutin, rollback 1-klik di Railway, aktivasi Pro manual (`admin:set-plan`), rotasi `SESSION_SECRET`, investigasi log Pino di Railway, dan penanganan insiden database/email.
4. **Go-Live Smoke Test Checklist di `https://bizzlabcrm.com`:**
   - [ ] Landing page `/` terbuka mulus (animasi, smooth scroll, Pricing Section, Google Fonts, logo, mobile responsive, zero CSP/console errors).
   - [ ] Registrasi akun baru → email verifikasi masuk Inbox Gmail → klik link `/verify-email#token=...` → verifikasi sukses.
   - [ ] Login sebelum verifikasi ditolak (`403`) + resend verifikasi bekerja dengan cooldown.
   - [ ] Login setelah verifikasi sukses → cookie `HttpOnly` + `Secure` + `SameSite=Lax` aktif → refresh sesi & cross-tab sync normal.
   - [ ] Forgot Password → email masuk → reset password → sesi lama otomatis logout.
   - [ ] Verifikasi aturan Free Plan (1 workspace, tidak bisa invite member, maks. 5 item kustom non-default, tema terkunci di Default, prospek/proyek tidak dibatasi).
   - [ ] Upgrade ke Pro via `admin:set-plan` → verifikasi multi-workspace, invite member (email terkirim + accept invite), tema Dark & Pro aktif, dan graceful downgrade saat expired.
   - [ ] Ganti nama/password & Logout All Devices di `/account`.
   - [ ] Alur bisnis penuh: prospect → convert to project → catat payment → cek Dashboard BI → export CSV → print billing/receipt dengan logo.

---

## 4. Roadmap V3 (Post-Live Linear)

Setelah `bizzlabcrm.com` live dan mulai mendapatkan pengguna:
- **Payment Gateway Otomatis (Indonesia):** Integrasi **Midtrans / Xendit** (QRIS, Virtual Account, e-Wallet, Kartu Kredit), webhook idempoten dengan verifikasi signature, auto-aktivasi/perpanjangan Pro melalui `billingService.setUserPlan(...)`, dan pengiriman invoice otomatis via Resend.
- **Tema Eksklusif Mendatang & Custom Branding:** Koleksi tema Pro tambahan dan opsi kustomisasi logo workspace pada dokumen cetak.
- **Admin Billing Panel Internal:** Antarmuka internal untuk memantau pelanggan Pro, riwayat `PlanEvent`, dan aktivasi manual/promo.
- **Automasi Notifikasi:** Email reminder follow-up jatuh tempo & webhook keluar.

---

## 5. Checklist Persiapan Owner (Menjelang Phase 18)

Phase 14–17 seluruhnya dapat dikerjakan & diuji 100% di lokal. Akun dan aset berikut baru wajib siap sebelum masuk **Phase 18**:

- [ ] Beli domain **`bizzlabcrm.com`** + buat akun **Cloudflare** (gratis, untuk manajemen DNS).
- [ ] Buat akun **MongoDB Atlas** (region AWS Singapore `ap-southeast-1`).
- [ ] Buat akun **Resend** (free tier 3.000 email/bulan).
- [ ] Buat akun **Railway** (Hobby plan ~\$5/bulan, region Singapore).
- [ ] Buat akun **UptimeRobot** atau **BetterStack** (gratis, untuk monitoring `/health/ready`).
- [ ] Siapkan nomor WhatsApp / email bisnis untuk tautan konfirmasi Upgrade Pro manual (sebelum integrasi Midtrans/Xendit di V3).
