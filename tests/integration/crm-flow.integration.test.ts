import { QueryClient } from '@tanstack/react-query';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { authApi } from '@/features/auth/api';
import { withAuthLock } from '@/features/auth/lock';
import { createRefresher } from '@/features/auth/refresher';
import { categoriesQuery, categoryApi } from '@/features/categories/api';
import { interactionApi, interactionsQuery } from '@/features/interactions/api';
import {
  followUpsQuery,
  notificationApi,
  notificationsQuery,
} from '@/features/notifications/api';
import {
  paymentApi,
  projectPaymentsQuery,
  workspacePaymentsQuery,
} from '@/features/payments/api';
import {
  projectApi,
  projectsQuery,
  projectStatusesQuery,
} from '@/features/projects/api';
import { prospectApi, prospectsQuery, stagesQuery } from '@/features/prospects/api';
import { dashboardReportQuery } from '@/features/reports/api';
import { workspaceApi } from '@/features/workspace/api';
import { setUnauthorizedHandler } from '@/lib/api';

// Backend khusus test (port 4100), bukan backend development.
const ORIGIN = 'http://127.0.0.1:4100';

const jar = new Map<string, { value: string; path: string }>();
const realFetch = globalThis.fetch;

async function cookieFetch(input: RequestInfo | URL, init?: RequestInit) {
  const path = String(input);
  const headers = new Headers(init?.headers);
  const cookie = [...jar]
    .filter(([, item]) => path.startsWith(item.path))
    .map(([name, item]) => `${name}=${item.value}`)
    .join('; ');
  if (cookie) headers.set('Cookie', cookie);

  const response = await realFetch(`${ORIGIN}${path}`, { ...init, headers });

  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0] ?? '';
    const separator = pair.indexOf('=');
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);

    if (value) {
      jar.set(name, { value, path: /Path=([^;]+)/i.exec(line)?.[1] ?? '/' });
    } else {
      jar.delete(name);
    }
  }

  return response;
}

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const account = {
  name: 'CRM Flow Integration',
  email: `crm-flow-${Date.now()}@example.com`,
  password: 'kata-sandi-panjang-1',
  confirmPassword: 'kata-sandi-panjang-1',
};

describe('alur CRM end-to-end (Phase 6-11) terhadap backend asli', () => {
  let workspaceId = '';
  let wonStageId = '';
  let openStageId = '';
  let projectId = '';

  beforeAll(async () => {
    vi.stubGlobal('fetch', cookieFetch);
    setUnauthorizedHandler(
      createRefresher({
        hasSession: authApi.hasSession,
        refresh: authApi.refresh,
        withLock: withAuthLock,
      }),
    );

    await authApi.register(account);
    await authApi.login({ email: account.email, password: account.password });
  });

  afterAll(async () => {
    await authApi.logout().catch(() => undefined);
    vi.unstubAllGlobals();
  });

  it('membuat dan mengganti nama workspace (Settings)', async () => {
    const ws = await workspaceApi.create('BizzLab Flow');
    workspaceId = ws.id;
    const renamed = await workspaceApi.rename(workspaceId, 'BizzLab Flow Renamed');
    expect(renamed.name).toBe('BizzLab Flow Renamed');

    const stages = await client.fetchQuery(stagesQuery(workspaceId));
    wonStageId = stages.find((s) => s.type === 'won')!.id;
    openStageId = stages.find((s) => s.type === 'open')!.id;
    const statuses = await client.fetchQuery(projectStatusesQuery(workspaceId));
    expect(statuses.length).toBe(5);
  });

  it('mengelola custom kategori, membuat prospek Won, dan konversi ke proyek', async () => {
    await categoryApi.create(workspaceId, { scope: 'prospect', name: 'ERP Custom' });
    const prospectCats = await client.fetchQuery(categoriesQuery(workspaceId, 'prospect'));
    const projectCats = await client.fetchQuery(categoriesQuery(workspaceId, 'project'));
    const webProspectCat = prospectCats.find((c) => c.name === 'Website Development')!;
    const webProjectCat = projectCats.find((c) => c.name === 'Website Development')!;

    await prospectApi.create(workspaceId, {
      name: 'Klien Integrasi',
      company: 'PT Integrasi',
      email: 'klien@integrasi.test',
      phone: '08123456789',
      stageId: wonStageId,
      categoryId: webProspectCat.id,
      value: 20_000_000,
      ownerId: null,
      nextFollowUpAt: null,
    });

    const list = await client.fetchQuery(
      prospectsQuery(workspaceId, {
        q: 'Integrasi',
        stageId: '',
        categoryId: webProspectCat.id,
        ownerId: '',
        sort: 'updated',
        page: 1,
      }),
    );
    expect(list.total).toBe(1);
    const prospect = list.prospects[0]!;

    const converted = await projectApi.convertFromProspect(workspaceId, prospect.id, {});
    projectId = converted.id;
    expect(converted.prospectId).toBe(prospect.id);
    expect(converted.categoryId).toBe(webProjectCat.id);
    expect(converted.value).toBe(20_000_000);

    const projectList = await client.fetchQuery(
      projectsQuery(workspaceId, {
        q: '',
        statusId: '',
        categoryId: webProjectCat.id,
        category: '',
        ownerId: '',
        sort: 'updated',
        page: 1,
      }),
    );
    expect(projectList.total).toBe(1);
  });

  it('mencatat pembayaran cicilan, menolak overpayment, dan memverifikasi Dashboard BI', async () => {
    await paymentApi.create(workspaceId, projectId, {
      label: 'DP 50%',
      amount: 10_000_000,
      paidAt: new Date().toISOString(),
      method: 'bank_transfer',
      notes: 'Transfer tahap 1',
    });

    await expect(
      paymentApi.create(workspaceId, projectId, {
        label: 'Kelebihan',
        amount: 15_000_000,
        paidAt: new Date().toISOString(),
        method: 'cash',
        notes: '',
      }),
    ).rejects.toMatchObject({ code: 'PAYMENT_EXCEEDS_PROJECT_VALUE' });

    const projectPayments = await client.fetchQuery(projectPaymentsQuery(workspaceId, projectId));
    expect(projectPayments.summary.paymentStatus).toBe('partial');
    expect(projectPayments.summary.outstandingBalance).toBe(10_000_000);

    const overview = await client.fetchQuery(
      workspacePaymentsQuery(workspaceId, {
        q: '',
        paymentStatus: '',
        category: '',
        sort: 'updated',
        page: 1,
      }),
    );
    expect(overview.summary.totalPaid).toBe(10_000_000);
    expect(overview.summary.totalOutstanding).toBe(10_000_000);

    const report = await client.fetchQuery(dashboardReportQuery(workspaceId, '30d'));
    expect(report.overview.totalPaid).toBe(10_000_000);
    expect(report.overview.totalOutstanding).toBe(10_000_000);
    expect(report.projects.byBusinessCategory[0]?.name).toBe('Website Development');
  });

  it('mencatat interaksi manual dan memverifikasi follow-up & notifikasi', async () => {
    const note = await interactionApi.create(workspaceId, 'project', projectId, {
      type: 'meeting',
      content: 'Review progres minggu pertama',
    });
    expect(note.type).toBe('meeting');

    const interactions = await client.fetchInfiniteQuery(
      interactionsQuery(workspaceId, 'project', projectId),
    );
    expect(interactions.pages[0]?.total).toBe(1);

    await prospectApi.create(workspaceId, {
      name: 'Follow-up Overdue',
      company: '',
      email: '',
      phone: '',
      stageId: openStageId,
      value: 1_000_000,
      ownerId: null,
      nextFollowUpAt: new Date(Date.now() - 3_600_000).toISOString(),
    });

    const followUps = await client.fetchQuery(followUpsQuery(workspaceId, 'all'));
    expect(followUps.counts.overdue).toBe(1);

    const inbox = await client.fetchQuery(
      notificationsQuery(workspaceId, { unreadOnly: false, page: 1 }),
    );
    expect(inbox.unreadCount).toBe(0);
    await notificationApi.markAllRead(workspaceId);
  });
});
