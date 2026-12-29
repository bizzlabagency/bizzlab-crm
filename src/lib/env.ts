import { z } from 'zod';

const schema = z.object({
  // Sengaja hanya path relatif, sesuai strategi same-origin.
  VITE_API_BASE_URL: z
    .string()
    .regex(/^\/(?!\/)/, 'harus path relatif, contoh /api/v1')
    .default('/api/v1'),
  VITE_BILLING_WHATSAPP: z.string().trim().optional().default(''),
  VITE_BILLING_EMAIL: z
    .string()
    .trim()
    .optional()
    .default('billing@bizzlabcrm.com'),
});

const parsed = schema.parse(import.meta.env);

export const env = {
  apiBaseUrl: parsed.VITE_API_BASE_URL,
  billingWhatsApp: parsed.VITE_BILLING_WHATSAPP.replace(/[^\d]/g, ''),
  billingEmail: parsed.VITE_BILLING_EMAIL || 'billing@bizzlabcrm.com',
} as const;