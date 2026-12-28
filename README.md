# BizzLab CRM

CRM multi-workspace. Web: React + Vite (folder root). API: Express + MongoDB (folder `server`).

## Kebutuhan
- Node.js 22.22 atau lebih baru
- MongoDB lokal yang berjalan sebagai **replica set** (dibutuhkan untuk transaksi)

Jika MongoDB belum replica set: tambahkan baris berikut ke `mongod.cfg`, restart service MongoDB, lalu jalankan sekali `mongosh --eval "rs.initiate()"`.

```yaml
replication:
  replSetName: rs0
```

## Setup (PowerShell, dari root repo)

```powershell
npm ci
Copy-Item .env.example .env.local
cd server
npm ci
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Jangan menimpa file `.env` yang sudah ada. Isi `SESSION_SECRET` di `server/.env` dengan hasil perintah terakhir.

## Menjalankan
Buka dua terminal.

```powershell
cd server; npm run dev   # API
npm run dev              # Web, dari root: http://localhost:5173
```

## Port
| Bagian | Default | Diatur di |
| --- | --- | --- |
| Web | 5173 | `vite.config.ts` |
| API | 4000 | `PORT` di `server/.env` |

Jika `PORT` diubah, samakan `API_PROXY_TARGET` di `.env.local`. Jika port web diubah, samakan `CORS_ORIGINS` di `server/.env`.

## Reset password (hanya development)

```powershell
cd server
npm run dev:reset-password -- email@contoh.com
```

Password diketik tersembunyi (minimal 12 karakter). Semua sesi user tersebut dicabut. Script menolak berjalan jika `NODE_ENV` bukan `development` atau MongoDB bukan lokal.

## Database
Nama database tampil di log saat API start. Perintah pemeliharaan, dari folder `server`: `npm run db:indexes` dan `npm run db:backfill-stages`.

## Cek sebelum commit

```powershell
npm run lint; npm test; npm run build
cd server; npm run typecheck; npm run build; node --test --test-concurrency=1
```

Test server memakai MongoDB lokal (database `bizzlab_test`).
