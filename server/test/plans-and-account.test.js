import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { AuthToken } from '../dist/models/auth-token.js';
import { Category } from '../dist/models/category.js';
import { Invitation } from '../dist/models/invitation.js';
import { Membership } from '../dist/models/membership.js';
import { PlanEvent } from '../dist/models/plan-event.js';
import { ProjectStatus } from '../dist/models/project-status.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';
import { backfillPlanFields } from '../dist/services/backfill-plan-fields.js';
import { setUserPlan } from '../dist/services/billing.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_plans_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});

const logger = pino({ level: 'silent' });
const sentEmails = [];
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100 },
  logger,
  isReady: async () => true,
  mailer: {
    async send(message) {
      sentEmails.push(message);
    },
  },
});

const models = [
  User,
  AuthToken,
  PlanEvent,
  Session,
  Workspace,
  Membership,
  Invitation,
  Stage,
  ProjectStatus,
  Category,
  AuditLog,
];

const send = (method, path, cookie, body) =>
  request(app)
    [method](path)
    .set('X-CSRF-Protection', '1')
    .set('Cookie', cookie ?? '')
    .send(body);

const cookiesOf = (res) =>
  (res.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]).join('; ');

async function createAccount(email, name = 'Uji', password = 'kata-sandi-panjang-1') {
  await send('post', '/api/v1/auth/register', '', { name, email, password }).expect(202);
  await User.updateOne(
    { email: email.toLowerCase() },
    { $set: { emailVerifiedAt: new Date() } },
  );
  const res = await send('post', '/api/v1/auth/login', '', { email, password }).expect(200);
  return {
    id: res.body.user.id,
    email: res.body.user.email,
    password,
    cookie: cookiesOf(res),
  };
}

describe('Phase 15: account settings, plans & entitlements', () => {
  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();
  });

  beforeEach(async () => {
    sentEmails.length = 0;
    for (const model of models) {
      if (model === AuditLog) {
        await AuditLog.collection.deleteMany({});
      } else {
        await model.deleteMany({});
      }
    }
  });

  after(disconnectDatabase);

  test('pengaturan akun: ubah nama, ganti password mencabut sesi perangkat lain, dan logout-all', async () => {
    const user = await createAccount('akun@example.com', 'Budi Awal');

    // Login perangkat kedua.
    const secondLogin = await send('post', '/api/v1/auth/login', '', {
      email: user.email,
      password: user.password,
    }).expect(200);
    const otherDeviceCookie = cookiesOf(secondLogin);

    // Ubah nama profil.
    const renamed = await send('patch', '/api/v1/auth/me', user.cookie, {
      name: 'Budi Santoso',
    }).expect(200);
    assert.equal(renamed.body.user.name, 'Budi Santoso');
    assert.equal(renamed.body.user.plan, 'free');

    // Tolak field asing pada PATCH /me.
    await send('patch', '/api/v1/auth/me', user.cookie, {
      name: 'Budi',
      plan: 'pro',
    }).expect(400);

    // Password lama salah ditolak 401.
    await send('post', '/api/v1/auth/change-password', user.cookie, {
      currentPassword: 'password-salah-123',
      newPassword: 'password-baru-panjang-2',
    }).expect(401);

    // Ganti password berhasil: browser ini mendapat sesi baru, perangkat lain dicabut.
    const changed = await send('post', '/api/v1/auth/change-password', user.cookie, {
      currentPassword: user.password,
      newPassword: 'password-baru-panjang-2',
    }).expect(200);
    const freshCookie = cookiesOf(changed);
    assert.ok(freshCookie.includes('bl_access='));

    await send('get', '/api/v1/auth/me', otherDeviceCookie).expect(401);
    await send('get', '/api/v1/auth/me', freshCookie).expect(200);

    // Password lama tidak bisa dipakai login lagi.
    await send('post', '/api/v1/auth/login', '', {
      email: user.email,
      password: user.password,
    }).expect(401);

    // Logout all mencabut semua sesi termasuk perangkat ini.
    const thirdLogin = await send('post', '/api/v1/auth/login', '', {
      email: user.email,
      password: 'password-baru-panjang-2',
    }).expect(200);
    const thirdCookie = cookiesOf(thirdLogin);

    await send('post', '/api/v1/auth/logout-all', freshCookie).expect(204);
    await send('get', '/api/v1/auth/me', freshCookie).expect(401);
    await send('get', '/api/v1/auth/me', thirdCookie).expect(401);
    assert.equal(await Session.countDocuments(), 0);
  });

  test('Free Plan: maks 1 workspace milik sendiri (termasuk anti race condition)', async () => {
    const freeUser = await createAccount('free@example.com');

    // Dua request paralel hanya boleh meloloskan tepat 1 workspace.
    const results = await Promise.all([
      send('post', '/api/v1/workspaces', freeUser.cookie, { name: 'WS Satu' }),
      send('post', '/api/v1/workspaces', freeUser.cookie, { name: 'WS Dua' }),
    ]);

    const created = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 403);
    assert.equal(created.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(created[0].body.workspace.plan, 'free');
    assert.equal(rejected[0].body.error.code, 'PLAN_LIMIT_EXCEEDED');
    assert.equal(rejected[0].body.error.details.feature, 'workspaces');
  });

  test('Free Plan tidak bisa undang anggota, tetapi tetap bisa gabung Workspace Pro orang lain', async () => {
    const freeUser = await createAccount('solo@example.com', 'Solo');
    const proUser = await createAccount('agency@example.com', 'Agency Owner');

    // Workspace Free menolak undangan.
    const freeWs = await send('post', '/api/v1/workspaces', freeUser.cookie, {
      name: 'Solo Studio',
    }).expect(201);
    const blockedInvite = await send(
      'post',
      `/api/v1/workspaces/${freeWs.body.workspace.id}/invitations`,
      freeUser.cookie,
      { email: 'teman@example.com', role: 'member' },
    ).expect(403);
    assert.equal(blockedInvite.body.error.code, 'PLAN_LIMIT_EXCEEDED');
    assert.equal(blockedInvite.body.error.details.feature, 'team_invitations');

    // Upgrade agency@example.com ke Pro -> bisa buat multi-workspace & undang akun Free.
    await setUserPlan({
      email: proUser.email,
      plan: 'pro',
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
      source: 'manual_cli',
      note: 'Test Pro',
    });

    const proWs1 = await send('post', '/api/v1/workspaces', proUser.cookie, {
      name: 'Agency Alpha',
    }).expect(201);
    const proWs2 = await send('post', '/api/v1/workspaces', proUser.cookie, {
      name: 'Agency Beta',
    }).expect(201);
    assert.equal(proWs1.body.workspace.plan, 'pro');
    assert.equal(proWs2.body.workspace.plan, 'pro');

    const inviteRes = await send(
      'post',
      `/api/v1/workspaces/${proWs1.body.workspace.id}/invitations`,
      proUser.cookie,
      { email: freeUser.email, role: 'admin' },
    ).expect(201);
    const token = inviteRes.body.link.split('#token=')[1];

    // Akun Free tetap bisa menerima undangan ke Workspace Pro.
    await send('post', '/api/v1/invitations/accept', freeUser.cookie, { token }).expect(200);

    // Akun Free melihat kedua workspace dengan status plan masing-masing.
    const list = await send('get', '/api/v1/workspaces', freeUser.cookie).expect(200);
    assert.equal(list.body.workspaces.length, 2);
    const joined = list.body.workspaces.find((w) => w.id === proWs1.body.workspace.id);
    assert.equal(joined.plan, 'pro');
    assert.equal(joined.isBillingOwner, false);
    assert.equal(joined.role, 'admin');
  });

  test('Free Plan: rename default bebas, penambahan kustom dibatasi maksimal 5 per jenis', async () => {
    const freeUser = await createAccount('custom@example.com');
    const wsRes = await send('post', '/api/v1/workspaces', freeUser.cookie, {
      name: 'Studio Free',
    }).expect(201);
    const wsId = wsRes.body.workspace.id;

    // 1. Pipeline Stages: rename default bebas + 5 penambahan kustom sukses, ke-6 ditolak.
    const stagesRes = await send('get', `/api/v1/workspaces/${wsId}/stages`, freeUser.cookie).expect(200);
    await send(
      'patch',
      `/api/v1/workspaces/${wsId}/stages/${stagesRes.body.stages[0].id}`,
      freeUser.cookie,
      { name: 'Lead Masuk Baru' },
    ).expect(200);

    let lastCustomStageId = '';
    for (let i = 1; i <= 5; i++) {
      const created = await send('post', `/api/v1/workspaces/${wsId}/stages`, freeUser.cookie, {
        name: `Custom Stage ${i}`,
        type: 'open',
      }).expect(201);
      lastCustomStageId = created.body.stage.id;
    }

    const stageBlocked = await send('post', `/api/v1/workspaces/${wsId}/stages`, freeUser.cookie, {
      name: 'Custom Stage 6',
      type: 'open',
    }).expect(403);
    assert.equal(stageBlocked.body.error.code, 'PLAN_LIMIT_EXCEEDED');
    assert.equal(stageBlocked.body.error.details.feature, 'custom_stages');

    // Hapus 1 custom stage membuka kembali 1 slot.
    await send(
      'delete',
      `/api/v1/workspaces/${wsId}/stages/${lastCustomStageId}`,
      freeUser.cookie,
    ).expect(204);
    await send('post', `/api/v1/workspaces/${wsId}/stages`, freeUser.cookie, {
      name: 'Custom Stage Pengganti',
      type: 'open',
    }).expect(201);

    // 2. Project Statuses: 5 penambahan kustom sukses, ke-6 ditolak.
    for (let i = 1; i <= 5; i++) {
      await send('post', `/api/v1/workspaces/${wsId}/project-statuses`, freeUser.cookie, {
        name: `Custom Status ${i}`,
        type: 'active',
      }).expect(201);
    }
    const statusBlocked = await send(
      'post',
      `/api/v1/workspaces/${wsId}/project-statuses`,
      freeUser.cookie,
      { name: 'Custom Status 6', type: 'active' },
    ).expect(403);
    assert.equal(statusBlocked.body.error.code, 'PLAN_LIMIT_EXCEEDED');
    assert.equal(statusBlocked.body.error.details.feature, 'custom_project_statuses');

    // 3. Prospect Categories & Project Categories: masing-masing maksimal 5 kustom.
    for (const scope of ['prospect', 'project']) {
      for (let i = 1; i <= 5; i++) {
        await send('post', `/api/v1/workspaces/${wsId}/categories`, freeUser.cookie, {
          scope,
          name: `Custom ${scope} ${i}`,
        }).expect(201);
      }
      const catBlocked = await send(
        'post',
        `/api/v1/workspaces/${wsId}/categories`,
        freeUser.cookie,
        { scope, name: `Custom ${scope} 6` },
      ).expect(403);
      assert.equal(catBlocked.body.error.code, 'PLAN_LIMIT_EXCEEDED');
    }
  });

  test('graceful downgrade saat Pro kedaluwarsa & billing summary menampilkan kuota dan riwayat', async () => {
    const owner = await createAccount('downgrade@example.com');
    const invitee = await createAccount('invitee@example.com');

    await setUserPlan({
      email: owner.email,
      plan: 'pro',
      expiresAt: new Date(Date.now() + 86_400_000),
      source: 'manual_cli',
      note: 'Aktivasi 1 hari',
    });

    const ws1 = await send('post', '/api/v1/workspaces', owner.cookie, { name: 'WS 1' }).expect(201);
    await send('post', '/api/v1/workspaces', owner.cookie, { name: 'WS 2' }).expect(201);

    const inviteRes = await send(
      'post',
      `/api/v1/workspaces/${ws1.body.workspace.id}/invitations`,
      owner.cookie,
      { email: invitee.email, role: 'member' },
    ).expect(201);
    const staleToken = inviteRes.body.link.split('#token=')[1];

    // Simulasikan masa Pro habis.
    await User.updateOne(
      { _id: owner.id },
      { $set: { planExpiresAt: new Date(Date.now() - 1000) } },
    );

    // Data & multi-workspace lama tetap bisa diakses (tidak dihapus), status menjadi free.
    const wsList = await send('get', '/api/v1/workspaces', owner.cookie).expect(200);
    assert.equal(wsList.body.workspaces.length, 2);
    assert.equal(wsList.body.workspaces[0].plan, 'free');

    // Membuat workspace ke-3 & menerima undangan lama diblokir.
    await send('post', '/api/v1/workspaces', owner.cookie, { name: 'WS 3' }).expect(403);
    await send('post', '/api/v1/invitations/accept', invitee.cookie, {
      token: staleToken,
    }).expect(403);

    // Billing summary melaporkan plan efektif 'free', 2 owned workspaces, dan riwayat event.
    const summary = await send('get', '/api/v1/billing/summary', owner.cookie).expect(200);
    assert.equal(summary.body.plan, 'free');
    assert.equal(summary.body.usage.ownedWorkspaces, 2);
    assert.equal(summary.body.recentEvents.length, 1);
    assert.equal(summary.body.recentEvents[0].nextPlan, 'pro');
  });

  test('backfillPlanFields idempoten untuk dokumen lama tanpa ownerId dan isDefault', async () => {
    const user = await createAccount('legacy@example.com');
    const wsRes = await send('post', '/api/v1/workspaces', user.cookie, { name: 'Legacy' }).expect(201);
    const wsId = wsRes.body.workspace.id;

    // Hapus ownerId & isDefault seperti data pre-Phase-15.
    await Workspace.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(wsId) },
      { $unset: { ownerId: '' } },
    );
    await Stage.collection.updateMany({}, { $unset: { isDefault: '' } });

    const first = await backfillPlanFields();
    assert.equal(first.workspacesUpdated, 1);
    assert.equal(first.defaultStagesMarked, 7);

    const second = await backfillPlanFields();
    assert.equal(second.workspacesUpdated, 0);
    assert.equal(second.defaultStagesMarked, 0);
  });

  test('Phase 16: tema Dark & Pro Studio hanya untuk akun Pro + graceful downgrade ke default', async () => {
    const user = await createAccount('theme@example.com');

    // Akun Free default di tema 'default'.
    const meFree = await send('get', '/api/v1/auth/me', user.cookie).expect(200);
    assert.equal(meFree.body.user.theme, 'default');

    // Akun Free ditolak saat mencoba mengubah ke dark atau pro.
    for (const theme of ['dark', 'pro']) {
      const blocked = await send('patch', '/api/v1/auth/theme', user.cookie, {
        theme,
      }).expect(403);
      assert.equal(blocked.body.error.code, 'PLAN_LIMIT_EXCEEDED');
      assert.equal(blocked.body.error.details.feature, 'theme_customization');
    }

    // Input tidak valid ditolak 400.
    await send('patch', '/api/v1/auth/theme', user.cookie, {
      theme: 'neon',
    }).expect(400);

    // Upgrade ke Pro -> bisa ganti ke dark & pro.
    await setUserPlan({
      email: user.email,
      plan: 'pro',
      expiresAt: new Date(Date.now() + 86_400_000),
      source: 'manual_cli',
      note: 'Test tema Pro',
    });

    const darkRes = await send('patch', '/api/v1/auth/theme', user.cookie, {
      theme: 'dark',
    }).expect(200);
    assert.equal(darkRes.body.user.theme, 'dark');

    const proRes = await send('patch', '/api/v1/auth/theme', user.cookie, {
      theme: 'pro',
    }).expect(200);
    assert.equal(proRes.body.user.theme, 'pro');

    // Simulasi Pro habis -> tema efektif otomatis kembali ke 'default'.
    await User.updateOne(
      { _id: user.id },
      { $set: { planExpiresAt: new Date(Date.now() - 1000) } },
    );

    const afterExpire = await send('get', '/api/v1/auth/me', user.cookie).expect(200);
    assert.equal(afterExpire.body.user.plan, 'free');
    assert.equal(afterExpire.body.user.theme, 'default');

    // Perpanjang Pro lagi -> preferensi tema 'pro' otomatis aktif kembali.
    await setUserPlan({
      email: user.email,
      plan: 'pro',
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
      source: 'manual_cli',
      note: 'Perpanjang Pro',
    });

    const afterRenew = await send('get', '/api/v1/auth/me', user.cookie).expect(200);
    assert.equal(afterRenew.body.user.plan, 'pro');
    assert.equal(afterRenew.body.user.theme, 'pro');
  });
});
