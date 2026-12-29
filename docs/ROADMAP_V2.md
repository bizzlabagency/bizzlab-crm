# BizzLab CRM — Roadmap V2 (Feature Maturity & Production Deployment)

Last updated: 29 December 2026

## 1. Tujuan Roadmap V2

Membawa BizzLab CRM dari V1 (fitur bisnis inti lengkap di lokal, Phase 1–12) menjadi produk SaaS publik yang matang, aman, dan berjalan stabil di production pada domain **`bizzlabcrm.com`**.

### Target Arsitektur Production
- **Domain:** `bizzlabcrm.com` (DNS via Cloudflare; staging di `staging.bizzlabcrm.com`).
- **Hosting & Topologi:** **Railway** (region Singapore, auto-deploy dari GitHub) menjalankan **Single Docker Container** (`SERVE_WEB=true`) di mana Express melayani `/api/v1/*`, `/health/*`, dan static build Vite (`dist/`) dalam **1 origin yang sama (Same-Origin)** agar cookie `HttpOnly` + `SameSite=Lax` + `credentials: 'same-origin'` tetap utuh tanpa kompromi keamanan.
- **Database:** **MongoDB Atlas** (AWS Singapore `ap-southeast-1`, native Replica Set untuk transaksi), database terpisah untuk `staging` dan `production`.
- **Email Transaksional:** **Resend** (HTTPS API, subdomain pengirim `no-reply@mail.bizzlabcrm.com` dengan SPF, DKIM, DMARC). Mode lokal & test memakai `ConsoleMailer` agar development dan CI tidak bergantung pada akun email eksternal.

---

## 2. Urutan Phase Roadmap V2

### Phase 13 — Public Landing Page & Initial Brand Assets *(Implemented — Pending Final Verification & Commit)*
**Status:** Sudah dibangun di working tree saat ini.

**Yang sudah tersedia:**
- **Brand Assets:** `public/favicon.svg`, `public/brand/bizzlab-logo.png`, `public/brand/bizzlab-logo-white.png`, integrasi logo di `AuthLayout.tsx`, serta metadata SEO/Open Graph & Google Fonts (`Inter`, `Plus Jakarta Sans`) di `index.html`.
- **Adaptive Root Entry (`src/app/RootEntry.tsx`):**
  - Pengunjung belum login di `/` melihat Public Landing Page (lazy-loaded).
  - User yang sudah login di `/` langsung masuk ke `WorkspaceGate` → `AppLayout` → `HomePage` (Dashboard).
  - Route `/landing` tersedia eksplisit agar landing page tetap bisa diakses kapan saja.
- **Public Landing Page (`src/features/landing/`):**
  - Smooth scrolling & animasi via **GSAP + Lenis** (`vendor-motion` chunk terpisah di `vite.config.ts`) dengan dukungan `prefers-reduced-motion`.
  - Komponen & section lengkap: `IntroOverlay`, `LandingNavbar`, `HeroSection`, `ProblemSection`, `SolutionSection`, `FeaturesStickySection` (dengan `FeatureMockups`), `HowItWorksSection`, `SecurityWorkspaceSection`, `FaqSection`, dan `ClosingCtaAndFooter`.

**Checklist penutup Phase 13 sebelum commit:**
- Verifikasi `npm run lint`, `npm test`, `npm run build` + uji visual browser (desktop & mobile, guest vs logged-in).
- Pastikan folder mentah `Bizzlab Logo/` tidak ikut ter-commit ke Git (tambahkan ke `.gitignore` atau pindahkan keluar repo karena aset teroptimasi sudah ada di `public/brand/` dan `public/favicon.svg`).

---

### Phase 14 — Email Infrastructure & Auth Lifecycle Production
**Tujuan:** Mengaktifkan verifikasi email wajib saat registrasi, pemulihan kata sandi mandiri, dan pengiriman undangan workspace via email.

**Ruang lingkup teknis:**
1. **Email Infrastructure (`Mailer` Abstraction):**
   - Interface `Mailer` dengan implementasi `ConsoleMailer` (`MAIL_PROVIDER=console` untuk dev/test) dan `ResendMailer` (`MAIL_PROVIDER=resend` via native `fetch` HTTPS API, tanpa dependency berat).
   - Validasi environment baru di `server/src/config/env.ts`: `APP_PUBLIC_URL`, `MAIL_PROVIDER`, `RESEND_API_KEY`, `MAIL_FROM`, `EMAIL_VERIFY_TTL_MINUTES` (default `60`), `PASSWORD_RESET_TTL_MINUTES` (default `30`).
   - Template email bersih (HTML + plain-text fallback) menggunakan logo PNG teroptimasi (karena Gmail/Outlook tidak mendukung SVG inline).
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
6. **Verifikasi:** Automated unit & integration tests (backend + frontend), lint, typecheck, build, dan browser test seluruh alur auth.

---

### Phase 15 — Account Settings, Brand Completion & Pre-Launch Polish
**Tujuan:** Menyempurnakan manajemen akun pribadi user, konsistensi branding di seluruh permukaan aplikasi, dan kesiapan data sebelum deployment.

**Ruang lingkup teknis:**
1. **Halaman Pengaturan Akun (`/account`):**
   - Akses cepat dari header/profil user.
   - Edit nama profil user & tampilkan info email + status verifikasi.
   - **Ganti Password** (wajib verifikasi password saat ini, min. 12 karakter, otomatis mencabut sesi perangkat lain).
   - **Keluar dari Semua Perangkat** (`POST /api/v1/auth/logout-all`) untuk keamanan akun.
2. **Konsistensi Branding Menyeluruh:**
   - Pasang logo BizzLab di sidebar `AppLayout.tsx` (desktop & mobile drawer) — menggantikan teks polos.
   - Pasang logo BizzLab di kop cetak `ProjectBillingPrintPage` & `PaymentReceiptPrintPage` (Phase 12).
   - Pastikan OG image (`og:image`) di `index.html` tersedia saat link `bizzlabcrm.com` dibagikan.
3. **Utilitas Migrasi & Polish Akhir:**
   - Script helper backfill `emailVerifiedAt` (khusus kebutuhan migrasi akun existing jika ada di staging/dev).
   - Audit konsistensi pesan error bahasa Indonesia, empty states, dan aksesibilitas seluruh halaman publik & auth.
4. **Verifikasi:** Automated tests, typecheck, lint, build, dan browser check menyeluruh.

---

### Phase 16 — Production Packaging & Same-Origin Serving
**Tujuan:** Mengemas frontend + backend ke dalam 1 container production yang terverifikasi secara lokal dan di CI.

**Ruang lingkup teknis:**
1. **Same-Origin Static Serving (`SERVE_WEB=true`):**
   - Express menyajikan hasil build `dist/` saat `SERVE_WEB=true` dengan header cache optimal:
     - `/assets/*` → `Cache-Control: public, max-age=31536000, immutable`
     - `index.html` → `Cache-Control: no-cache`
   - SPA fallback untuk semua route non-`/api` dan non-`/health` agar React Router (`/landing`, `/verify-email`, `/prospects/...`, dll.) bekerja saat direct load/refresh.
2. **Penyesuaian Helmet & CSP untuk Production:**
   - Pastikan `Content-Security-Policy` mengizinkan Google Fonts (`https://fonts.googleapis.com` di `style-src` dan `https://fonts.gstatic.com` di `font-src`), style GSAP/Lenis, asset `/brand/*`, serta mode print receipt Phase 12 tanpa error console.
3. **Containerization:**
   - Multi-stage `Dockerfile` berbasis `node:22-bookworm-slim` (kompatibel penuh dengan native module `argon2`), build frontend & server TypeScript, jalankan sebagai non-root user.
   - `.dockerignore` yang bersih (mengecualikan `node_modules`, `.env*`, `Bizzlab Logo/`, `.git`, dll.).
   - Konfigurasi release/startup command untuk menjalankan `npm run db:indexes` sebelum atau saat rollout (wajib karena `autoIndex: false` saat `NODE_ENV=production`).
4. **CI & Local Production Dry-Run:**
   - Tambah validasi `docker build` di `.github/workflows/ci.yml`.
   - Uji coba menjalankan container production di lokal terhadap MongoDB replica set lokal dan cek semua route, auth cookie, CSP, serta `/health/ready`.

---

### Phase 17 — Cloud Infrastructure & Deployment (Railway + Atlas + `bizzlabcrm.com`)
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

### Phase 18 — Go-Live Verification & Ops Baseline
**Tujuan:** Memastikan aplikasi siap dipakai user nyata dengan monitoring, backup, dan prosedur darurat yang jelas.

**Ruang lingkup:**
1. **Uptime Monitoring & Alerting:**
   - Pasang monitor (UptimeRobot / BetterStack) ke `GET https://bizzlabcrm.com/health/ready` setiap 1–5 menit dengan notifikasi ke email/Telegram/Discord.
2. **Strategi Backup & Restore MongoDB:**
   - Jadwal backup rutin (`mongodump` terenkripsi jika masih di Atlas M0 Free, atau aktifkan automated snapshots saat upgrade ke tier berbayar) + tes restore minimal 1 kali ke database staging.
3. **Production Runbook (`docs/OPERATIONS_RUNBOOK.md`):**
   - Prosedur deploy rutin, rollback 1-klik di Railway, rotasi `SESSION_SECRET`, investigasi log Pino di Railway, dan penanganan insiden database/email.
4. **Go-Live Smoke Test Checklist di `https://bizzlabcrm.com`:**
   - [ ] Landing page `/` terbuka mulus (animasi, smooth scroll, Google Fonts, logo, mobile responsive, zero CSP/console errors).
   - [ ] Registrasi akun baru → email verifikasi masuk Inbox Gmail → klik link `/verify-email#token=...` → verifikasi sukses.
   - [ ] Login sebelum verifikasi ditolak (`403`) + resend verifikasi bekerja dengan cooldown.
   - [ ] Login setelah verifikasi sukses → cookie `HttpOnly` + `Secure` + `SameSite=Lax` aktif → refresh sesi & cross-tab sync normal.
   - [ ] Forgot Password → email masuk → reset password → sesi lama otomatis logout.
   - [ ] Ganti nama/password & Logout All Devices di `/account`.
   - [ ] Buat workspace → invite member (email terkirim + accept invite bekerja) → buat prospect → convert to project → catat payment → cek Dashboard BI → export CSV → print billing/receipt.

---

## 3. Checklist Persiapan Owner (Menjelang Phase 17)

Phase 13–16 seluruhnya dapat dikerjakan & diuji 100% di lokal. Akun dan aset berikut baru wajib siap sebelum masuk **Phase 17**:

- [ ] Beli domain **`bizzlabcrm.com`** + buat akun **Cloudflare** (gratis, untuk manajemen DNS).
- [ ] Buat akun **MongoDB Atlas** (region AWS Singapore `ap-southeast-1`).
- [ ] Buat akun **Resend** (free tier 3.000 email/bulan).
- [ ] Buat akun **Railway** (Hobby plan ~\$5/bulan, region Singapore).
- [ ] Buat akun **UptimeRobot** atau **BetterStack** (gratis, untuk monitoring `/health/ready`).
