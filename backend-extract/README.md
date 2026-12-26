# BizzLab

Backend: Node.js (>= 22.9), Express 5, MongoDB, Mongoose.

## Menjalankan

```bash
docker compose up -d        # MongoDB lokal (atau pakai MongoDB yang sudah terpasang)
cd server
cp .env.example .env
npm install
npm run dev                 # http://localhost:4000
npm test
```

## Endpoint

- `GET /health/live`  : proses hidup
- `GET /health/ready` : database siap (503 jika tidak)

## Struktur `server/src`

- `config/`     validasi environment
- `db/`         koneksi dan pengaturan aman Mongoose
- `middleware/` validasi input dan error handler
- `routes/`     route
- `utils/`      logger, AppError

## Konvensi

- Validasi input dengan `validate()` + `z.strictObject()`, baca hasilnya dari `req.validated`.
- Operator query yang disengaja (`$gte`, `$in` berbentuk objek) dibungkus `mongoose.trusted()`.
- Error respons: `{ error: { code, message, details, requestId } }`.

## Production (MongoDB Atlas)

Set `NODE_ENV=production`, `MONGODB_URI` (Atlas), `CORS_ORIGINS`, dan `TRUST_PROXY`.
`autoIndex` mati di production, jadi index dibuat lewat proses deploy.
Rate limit disimpan di memori per instance; pakai store bersama jika instance lebih dari satu.
