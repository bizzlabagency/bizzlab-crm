import { z } from 'zod';

const schema = z.object({
  // Sengaja hanya path relatif, sesuai strategi same-origin.
  VITE_API_BASE_URL: z
    .string()
    .regex(/^\/(?!\/)/, 'harus path relatif, contoh /api/v1')
    .default('/api/v1'),
});

const parsed = schema.parse(import.meta.env);

export const env = {
  apiBaseUrl: parsed.VITE_API_BASE_URL,
} as const;