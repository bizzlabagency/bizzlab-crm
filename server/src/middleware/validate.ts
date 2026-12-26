
import type { RequestHandler } from 'express';
import { z } from 'zod';

import { AppError } from '../utils/app-error.js';

// Bagian request yang dapat divalidasi.
type RequestPart = 'body' | 'params' | 'query';

// Schema validasi untuk setiap bagian request.
export type ValidationSchemas = Partial<
  Record<RequestPart, z.ZodType>
>;

// Hasil validasi yang sudah dibersihkan.
export type ValidatedRequest = Partial<
  Record<RequestPart, unknown>
>;

// Perluasan tipe Request Express.
declare global {
  namespace Express {
    interface Request {
      validated?: ValidatedRequest;
    }
  }
}

/**
 * validate({ body, params, query }) dengan schema Zod.
 *
 * Hasil bersih ada di req.validated.
 * Handler sebaiknya hanya membaca dari sana.
 *
 * Gunakan z.strictObject() agar field tak dikenal ditolak.
 */
export const validate = (
  schemas: ValidationSchemas,
): RequestHandler => (req, _res, next) => {
  const validated: ValidatedRequest = {};
  const details: Array<{
    path: string;
    message: string;
  }> = [];

  for (const [part, schema] of Object.entries(schemas)) {
    const requestPart = part as RequestPart;

    const result = schema.safeParse(
      req[requestPart] ?? {},
    );

    if (result.success) {
      validated[requestPart] = result.data;
    } else {
      details.push(
        ...result.error.issues.map((issue) => ({
          path: [requestPart, ...issue.path].join('.'),
          message: issue.message,
        })),
      );
    }
  }

  if (details.length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Input tidak valid',
      details,
    );
  }

  req.validated = validated;

  next();
};
