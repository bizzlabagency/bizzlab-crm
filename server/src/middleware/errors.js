import mongoose from 'mongoose';
import { AppError } from '../utils/app-error.js';

export function notFound() {
  throw new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
}

function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err.type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'JSON tidak valid');
  if (err.type === 'entity.too.large') return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Payload terlalu besar');
  if (err instanceof mongoose.Error.CastError) return new AppError(400, 'INVALID_VALUE', 'Nilai tidak valid');
  if (err instanceof mongoose.Error.ValidationError) return new AppError(400, 'VALIDATION_ERROR', 'Input tidak valid');
  if (err.code === 11000) return new AppError(409, 'CONFLICT', 'Data sudah ada');
  if (err.status >= 400 && err.status < 500) return new AppError(err.status, 'BAD_REQUEST', 'Request tidak valid');
  return new AppError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server');
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  const { status, code, message, details } = toAppError(err);
  if (status >= 500) req.log.error({ err }, 'Request gagal');
  res.status(status).json({ error: { code, message, details, requestId: req.id } });
}
