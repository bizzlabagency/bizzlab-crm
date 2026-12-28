import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

const paymentMethod = z.enum(['bank_transfer', 'cash', 'e_wallet', 'qris', 'other']);
const paymentStatus = z.enum(['n_a', 'unpaid', 'partial', 'paid']);
const projectCategory = z.enum(['regular', 'pro_bono']);

const payment = z.object({
  id: z.string(),
  projectId: z.string(),
  label: z.string(),
  amount: z.number(),
  currency: z.literal('IDR'),
  paidAt: z.string(),
  method: paymentMethod,
  notes: z.string(),
  version: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const projectPaymentSummary = z.object({
  projectId: z.string(),
  category: projectCategory,
  projectValue: z.number(),
  currency: z.literal('IDR'),
  totalPaid: z.number(),
  outstandingBalance: z.number(),
  paymentStatus,
});

const projectPaymentsResponse = z.object({
  summary: projectPaymentSummary,
  payments: z.array(payment),
});

const workspacePaymentItem = z.object({
  projectId: z.string(),
  projectName: z.string(),
  company: z.string(),
  category: projectCategory,
  value: z.number(),
  currency: z.literal('IDR'),
  totalPaid: z.number(),
  outstandingBalance: z.number(),
  paymentStatus,
  paymentCount: z.number(),
  lastPaidAt: z.string().nullable(),
});

const workspacePaymentsResponse = z.object({
  summary: z.object({
    totalProjectValue: z.number(),
    totalPaid: z.number(),
    totalOutstanding: z.number(),
    counts: z.object({
      unpaid: z.number(),
      partial: z.number(),
      paid: z.number(),
      n_a: z.number(),
    }),
  }),
  items: z.array(workspacePaymentItem),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type PaymentMethod = z.infer<typeof paymentMethod>;
export type PaymentStatus = z.infer<typeof paymentStatus>;
export type Payment = z.infer<typeof payment>;
export type ProjectPaymentSummary = z.infer<typeof projectPaymentSummary>;
export type WorkspacePaymentItem = z.infer<typeof workspacePaymentItem>;

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  bank_transfer: 'Transfer Bank',
  cash: 'Tunai',
  e_wallet: 'E-Wallet',
  qris: 'QRIS',
  other: 'Lainnya',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  n_a: 'N/A',
  unpaid: 'Belum dibayar',
  partial: 'Sebagian',
  paid: 'Lunas',
};

export interface PaymentInput {
  label: string;
  amount: number;
  paidAt: string;
  method: PaymentMethod;
  notes: string;
}

export interface WorkspacePaymentFilters {
  q: string;
  paymentStatus: string;
  category: string;
  sort: string;
  page: number;
}

const base = (workspaceId: string) => `/workspaces/${workspaceId}`;

export const paymentsKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'payments'] as const;

export const workspacePaymentsQuery = (
  workspaceId: string,
  { q, paymentStatus: status, category, sort, page: current }: WorkspacePaymentFilters,
) => {
  const params = new URLSearchParams({ page: String(current), sort });
  if (q) params.set('q', q);
  if (status) params.set('paymentStatus', status);
  if (category) params.set('category', category);

  return queryOptions({
    queryKey: [...paymentsKey(workspaceId), 'overview', params.toString()],
    queryFn: ({ signal }) =>
      api.request(`${base(workspaceId)}/payments?${params}`, {
        signal,
        schema: workspacePaymentsResponse,
      }),
    placeholderData: keepPreviousData,
  });
};

export const projectPaymentsQuery = (workspaceId: string, projectId: string) =>
  queryOptions({
    queryKey: [...paymentsKey(workspaceId), 'project', projectId],
    queryFn: ({ signal }) =>
      api.request(
        `${base(workspaceId)}/projects/${encodeURIComponent(projectId)}/payments`,
        {
          signal,
          schema: projectPaymentsResponse,
        },
      ),
  });

export const paymentApi = {
  create: async (workspaceId: string, projectId: string, body: PaymentInput) =>
    (
      await api.request(
        `${base(workspaceId)}/projects/${encodeURIComponent(projectId)}/payments`,
        {
          method: 'POST',
          body,
          schema: z.object({ payment }),
        },
      )
    ).payment,
  update: async (
    workspaceId: string,
    projectId: string,
    paymentId: string,
    body: PaymentInput & { version: number },
  ) =>
    (
      await api.request(
        `${base(workspaceId)}/projects/${encodeURIComponent(projectId)}/payments/${encodeURIComponent(paymentId)}`,
        {
          method: 'PATCH',
          body,
          schema: z.object({ payment }),
        },
      )
    ).payment,
  remove: (workspaceId: string, projectId: string, paymentId: string) =>
    api.request(
      `${base(workspaceId)}/projects/${encodeURIComponent(projectId)}/payments/${encodeURIComponent(paymentId)}`,
      { method: 'DELETE' },
    ),
};