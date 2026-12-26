import { AppError } from '../utils/app-error.js';

/**
 * validate({ body, params, query }) dengan schema Zod.
 * Hasil bersih ada di req.validated. Handler sebaiknya hanya membaca dari sana.
 * Gunakan z.strictObject() agar field tak dikenal ditolak.
 */
export const validate = (schemas) => (req, _res, next) => {
  const validated = {};
  const details = [];

  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (result.success) validated[part] = result.data;
    else {
      details.push(...result.error.issues.map((i) => ({
        path: [part, ...i.path].join('.'),
        message: i.message,
      })));
    }
  }

  if (details.length) throw new AppError(400, 'VALIDATION_ERROR', 'Input tidak valid', details);
  req.validated = validated;
  next();
};
