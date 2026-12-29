import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { userPlanSchema, type User } from '@/features/auth/schemas';
import { roleSchema } from '@/features/workspace/api';
import { api } from '@/lib/api';
import { env } from '@/lib/env';

const planLimitsSchema = z.object({
  label: z.string(),
  monthlyPriceIdr: z.number(),
  maxOwnedWorkspaces: z.number(),
  unlimitedWorkspacesLabel: z.boolean(),
  canInviteMembers: z.boolean(),
  maxCustomStages: z.number(),
  maxCustomProjectStatuses: z.number(),
  maxCustomProspectCategories: z.number(),
  maxCustomProjectCategories: z.number(),
  canCustomizeTheme: z.boolean(),
  allowedThemes: z.array(z.string()),
});

const workspaceUsageSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: roleSchema,
  isBillingOwner: z.boolean(),
  plan: userPlanSchema,
  customCounts: z.object({
    stages: z.number(),
    projectStatuses: z.number(),
    prospectCategories: z.number(),
    projectCategories: z.number(),
  }),
});

const planEventSchema = z.object({
  id: z.string(),
  previousPlan: userPlanSchema,
  nextPlan: userPlanSchema,
  nextExpiresAt: z.string().nullable(),
  source: z.enum(['manual_cli', 'payment_gateway', 'system']),
  note: z.string(),
  createdAt: z.string(),
});

export const billingSummarySchema = z.object({
  plan: userPlanSchema,
  planExpiresAt: z.string().nullable(),
  limits: planLimitsSchema,
  catalog: z.object({
    free: planLimitsSchema,
    pro: planLimitsSchema,
  }),
  usage: z.object({
    ownedWorkspaces: z.number(),
  }),
  workspaces: z.array(workspaceUsageSchema),
  recentEvents: z.array(planEventSchema),
});

export type BillingSummary = z.infer<typeof billingSummarySchema>;

export const billingSummaryQuery = queryOptions({
  queryKey: ['billing', 'summary'],
  queryFn: ({ signal }) =>
    api.request('/billing/summary', {
      signal,
      schema: billingSummarySchema,
    }),
});

export function buildManualUpgradeLinks(
  user: Pick<User, 'id' | 'name' | 'email'>,
  reason?: string,
) {
  const lines = [
    'Halo tim BizzLab CRM, saya ingin upgrade akun ke paket Pro (Rp149.000/bulan).',
    `Nama: ${user.name}`,
    `Email akun: ${user.email}`,
    `ID Akun: ${user.id}`,
  ];
  if (reason) {
    lines.push(`Kebutuhan: ${reason}`);
  }
  const message = lines.join('\n');

  const whatsappUrl = env.billingWhatsApp
    ? `https://wa.me/${env.billingWhatsApp}?text=${encodeURIComponent(message)}`
    : null;

  const emailSubject = `Upgrade BizzLab CRM Pro — ${user.email}`;
  const mailtoUrl = `mailto:${encodeURIComponent(env.billingEmail)}?subject=${encodeURIComponent(
    emailSubject,
  )}&body=${encodeURIComponent(message)}`;

  return {
    message,
    whatsappUrl,
    mailtoUrl,
    billingEmail: env.billingEmail,
  };
}
