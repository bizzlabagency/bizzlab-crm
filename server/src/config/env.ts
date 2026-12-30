
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { z } from 'zod';

const DEFAULT_WEB_DIST_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../dist',
);

const envBoolean = z
  .enum(['true', 'false', '1', '0'])
  .default('false')
  .transform((value) => value === 'true' || value === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'harus diawali mongodb:// atau mongodb+srv://'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean))
      .pipe(z.array(z.url()).min(1)),
    APP_PUBLIC_URL: z.url().optional(),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent'])
      .default('info'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    SESSION_SECRET: z.string().min(32, 'minimal 32 karakter acak'),
    ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    MAIL_PROVIDER: z.enum(['console', 'resend']).default('console'),
    RESEND_API_KEY: z.string().trim().min(1).optional(),
    MAIL_FROM: z
      .string()
      .trim()
      .min(3)
      .max(200)
      .default('BizzLab CRM <no-reply@mail.bizzlabcrm.com>'),
    EMAIL_VERIFY_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    RESEND_VERIFICATION_COOLDOWN_SECONDS: z.coerce
      .number()
      .int()
      .min(0)
      .max(600)
      .default(60),
    UNVERIFIED_RECLAIM_HOURS: z.coerce
      .number()
      .int()
      .min(0)
      .max(720)
      .default(24),
    AUTH_EMAIL_DAILY_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(10),
    INVITE_RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(20),
    EXPORT_RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(20),
    REPORT_RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(60),
    SERVE_WEB: envBoolean,
    WEB_DIST_DIR: z.string().trim().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.MAIL_PROVIDER === 'resend' && !data.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'wajib diisi saat MAIL_PROVIDER=resend',
      });
    }
  })
  .transform((data) => ({
    ...data,
    APP_PUBLIC_URL: (data.APP_PUBLIC_URL ?? data.CORS_ORIGINS[0] ?? 'http://localhost:5173').replace(
      /\/+$/,
      '',
    ),
    WEB_DIST_DIR: data.WEB_DIST_DIR
      ? path.resolve(data.WEB_DIST_DIR)
      : DEFAULT_WEB_DIST_DIR,
  }));

export type AppEnv = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const result = schema.safeParse(source);

  if (!result.success) {
    // Hanya nama variabel dan alasan, tanpa nilai, agar secret tidak masuk log.
    const issues = result.error.issues.map(
      (i) => `${i.path.join('.')}: ${i.message}`,
    );

    throw new Error(
      `Konfigurasi environment tidak valid:\n- ${issues.join('\n- ')}`,
    );
  }

  return Object.freeze(result.data);
}
