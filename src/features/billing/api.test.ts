import { describe, expect, it } from 'vitest';

import {
  billingSummarySchema,
  buildManualUpgradeLinks,
} from '@/features/billing/api';

describe('billing helpers', () => {
  it('membangun pesan upgrade manual yang memuat identitas akun', () => {
    const result = buildManualUpgradeLinks(
      { id: 'u123', name: 'Budi', email: 'budi@example.com' },
      'Butuh undang tim',
    );

    expect(result.message).toContain('Budi');
    expect(result.message).toContain('budi@example.com');
    expect(result.message).toContain('u123');
    expect(result.message).toContain('Butuh undang tim');
    expect(result.mailtoUrl).toContain('mailto:');
  });

  it('memvalidasi payload billing summary', () => {
    const parsed = billingSummarySchema.parse({
      plan: 'free',
      planExpiresAt: null,
      limits: {
        label: 'Free',
        monthlyPriceIdr: 0,
        maxOwnedWorkspaces: 1,
        unlimitedWorkspacesLabel: false,
        canInviteMembers: false,
        maxCustomStages: 5,
        maxCustomProjectStatuses: 5,
        maxCustomProspectCategories: 5,
        maxCustomProjectCategories: 5,
        canCustomizeTheme: false,
        allowedThemes: ['default'],
      },
      catalog: {
        free: {
          label: 'Free',
          monthlyPriceIdr: 0,
          maxOwnedWorkspaces: 1,
          unlimitedWorkspacesLabel: false,
          canInviteMembers: false,
          maxCustomStages: 5,
          maxCustomProjectStatuses: 5,
          maxCustomProspectCategories: 5,
          maxCustomProjectCategories: 5,
          canCustomizeTheme: false,
          allowedThemes: ['default'],
        },
        pro: {
          label: 'Pro',
          monthlyPriceIdr: 149000,
          maxOwnedWorkspaces: 50,
          unlimitedWorkspacesLabel: true,
          canInviteMembers: true,
          maxCustomStages: 30,
          maxCustomProjectStatuses: 30,
          maxCustomProspectCategories: 50,
          maxCustomProjectCategories: 50,
          canCustomizeTheme: true,
          allowedThemes: ['default', 'dark', 'pro'],
        },
      },
      usage: { ownedWorkspaces: 1 },
      workspaces: [],
      recentEvents: [],
    });

    expect(parsed.plan).toBe('free');
    expect(parsed.catalog.pro.monthlyPriceIdr).toBe(149000);
  });
});
