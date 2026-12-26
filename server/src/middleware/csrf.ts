
import type { RequestHandler } from 'express';

import type { AppEnv } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

// HTTP methods yang tidak mengubah data.
const SAFE_METHODS = new Set([
  'GET',
  'HEAD',
  'OPTIONS',
]);

/**
 * Untuk request yang mengubah data:
 * 1. Wajib ada header custom. Situs lain tidak bisa mengirimnya tanpa lolos preflight CORS.
 * 2. Jika header Origin ada, harus termasuk CORS_ORIGINS.
 * Dilengkapi cookie SameSite=Lax.
 */
export const csrfProtection = (
  env: Pick<AppEnv, 'CORS_ORIGINS'>,
): RequestHandler => {
  const allowed = new Set(
    env.CORS_ORIGINS.map((origin) => new URL(origin).origin),
  );

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    const origin = req.get('origin');

    if (
      req.get('x-csrf-protection') !== '1' ||
      (origin && !allowed.has(origin))
    ) {
      throw new AppError(
        403,
        'CSRF_REJECTED',
        'Request ditolak',
      );
    }

    next();
  };
};
