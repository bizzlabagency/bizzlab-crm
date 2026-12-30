import { z } from 'zod';

import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../models/payment.js';
import { PROJECT_CATEGORIES } from '../models/project.js';

const MAX_MONETARY_VALUE = 1_000_000_000_000_000;

const fields = {
  label: z.string().trim().min(1).max(100),
  amount: z.number().int().min(1).max(MAX_MONETARY_VALUE),
  paidAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  method: z.enum(PAYMENT_METHODS),
  notes: z.string().trim().max(1000),
};

export const createPaymentBody = z.strictObject({
  label: fields.label,
  amount: fields.amount,
  paidAt: fields.paidAt,
  method: fields.method.default('bank_transfer'),
  notes: fields.notes.default(''),
});
export type CreatePaymentBody = z.infer<typeof createPaymentBody>;

export const updatePaymentBody = z
  .strictObject(fields)
  .partial()
  .extend({ version: z.number().int().min(0) })
  .refine((body) => Object.keys(body).length > 1, 'Tidak ada field yang diubah');
export type UpdatePaymentBody = z.infer<typeof updatePaymentBody>;

export const listWorkspacePaymentsQuery = z.strictObject({
  q: z.string().trim().max(100).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  category: z.enum(PROJECT_CATEGORIES).optional(),
  sort: z.enum(['updated', 'name', 'value', 'paid', 'outstanding']).default('updated'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListWorkspacePaymentsQuery = z.infer<typeof listWorkspacePaymentsQuery>;