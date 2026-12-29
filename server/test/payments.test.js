import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Membership } from '../dist/models/membership.js';
import { Payment } from '../dist/models/payment.js';
import { Project } from '../dist/models/project.js';
import { ProjectStatus } from '../dist/models/project-status.js';
import { Prospect } from '../dist/models/prospect.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_payments_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});
const logger = pino({ level: 'silent' });
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100, RATE_LIMIT_MAX: 10_000 },
  logger,
  isReady: async () => true,
});
const BASE = '/api/v1/workspaces';
const models = [
  User,
  Session,
  Workspace,
  Membership,
  Stage,
  Prospect,
  ProjectStatus,
  Project,
  Payment,
  AuditLog,
];

const send = (method, path, user, body) =>
  request(app)
    [method](path)
    .set('X-CSRF-Protection', '1')
    .set('Cookie', user?.cookie ?? '')
    .send(body);

async function login(email) {
  const password = 'kata-sandi-panjang-1';
  await send('post', '/api/v1/auth/register', null, { name: 'Uji', email, password })
    .expect(202);
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerifiedAt: new Date() } });
  const res = await send('post', '/api/v1/auth/login', null, { email, password })
    .expect(200);
  return {
    id: res.body.user.id,
    cookie: res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '),
  };
}

describe('pembayaran', () => {
  let owner, admin, member, outsider, workspaceId, base, projectUrl, paymentsOverviewUrl;

  const createProject = async (body = {}, user = owner) =>
    (await send('post', projectUrl, user, { name: 'Proyek A', value: 10_000_000, ...body }).expect(201))
      .body.project;
  const projectPaymentsUrl = (projectId) => `${projectUrl}/${projectId}/payments`;
  const recordPayment = async (projectId, body = {}, user = owner) =>
    (
      await send('post', projectPaymentsUrl(projectId), user, {
        label: 'DP',
        amount: 4_000_000,
        paidAt: '2026-12-20T10:00:00.000Z',
        ...body,
      }).expect(201)
    ).body.payment;

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@bayar.test');
    admin = await login('admin@bayar.test');
    member = await login('member@bayar.test');
    outsider = await login('luar@bayar.test');
  });

  beforeEach(async () => {
    for (const model of [
      Workspace,
      Membership,
      Stage,
      Prospect,
      ProjectStatus,
      Project,
      Payment,
      AuditLog,
    ]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    projectUrl = `${base}/projects`;
    paymentsOverviewUrl = `${base}/payments`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: member.id, role: 'member' },
    ]);
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('kalkulasi status unpaid -> partial -> paid, dan proyek reguler Rp0 berstatus n_a', async () => {
    const project = await createProject({ value: 10_000_000 });
    const zeroProject = await createProject({ name: 'Nol', value: 0 });

    const initial = (await send('get', projectPaymentsUrl(project.id), member).expect(200)).body;
    assert.deepEqual(
      [initial.summary.paymentStatus, initial.summary.totalPaid, initial.summary.outstandingBalance],
      ['unpaid', 0, 10_000_000],
    );

    const dp = await recordPayment(project.id, { label: 'DP', amount: 4_000_000 }, admin);
    assert.deepEqual([dp.currency, dp.method, dp.version], ['IDR', 'bank_transfer', 0]);

    const partial = (await send('get', projectPaymentsUrl(project.id), member).expect(200)).body;
    assert.deepEqual(
      [partial.summary.paymentStatus, partial.summary.totalPaid, partial.summary.outstandingBalance],
      ['partial', 4_000_000, 6_000_000],
    );

    await recordPayment(project.id, {
      label: 'Pelunasan',
      amount: 6_000_000,
      method: 'qris',
      paidAt: '2026-12-25T10:00:00.000Z',
    });

    const paid = (await send('get', projectPaymentsUrl(project.id), owner).expect(200)).body;
    assert.deepEqual(
      [paid.summary.paymentStatus, paid.summary.totalPaid, paid.summary.outstandingBalance],
      ['paid', 10_000_000, 0],
    );
    assert.equal(paid.payments.length, 2);

    const zeroSummary = (await send('get', projectPaymentsUrl(zeroProject.id), owner).expect(200)).body.summary;
    assert.deepEqual(
      [zeroSummary.paymentStatus, zeroSummary.totalPaid, zeroSummary.outstandingBalance],
      ['n_a', 0, 0],
    );
    const exceedZero = await send('post', projectPaymentsUrl(zeroProject.id), owner, {
      label: 'DP',
      amount: 1,
      paidAt: '2026-12-20T10:00:00.000Z',
    }).expect(409);
    assert.equal(exceedZero.body.error.code, 'PAYMENT_EXCEEDS_PROJECT_VALUE');
  });

  test('proyek Pro Bono berstatus N/A, sisa Rp0, dan menolak pencatatan pembayaran', async () => {
    const proBono = await createProject({ name: 'NGO', category: 'pro_bono', value: 0 });
    const res = (await send('get', projectPaymentsUrl(proBono.id), owner).expect(200)).body;
    assert.deepEqual(
      [res.summary.paymentStatus, res.summary.totalPaid, res.summary.outstandingBalance],
      ['n_a', 0, 0],
    );

    const rejected = await send('post', projectPaymentsUrl(proBono.id), owner, {
      label: 'Donasi',
      amount: 100_000,
      paidAt: '2026-12-20T10:00:00.000Z',
    }).expect(409);
    assert.equal(rejected.body.error.code, 'PROJECT_PRO_BONO_NO_PAYMENT');
  });

  test('tolak overpayment termasuk dua request konkuren', async () => {
    const project = await createProject({ value: 10_000_000 });

    const single = await send('post', projectPaymentsUrl(project.id), owner, {
      label: 'Kelebihan',
      amount: 10_000_001,
      paidAt: '2026-12-20T10:00:00.000Z',
    }).expect(409);
    assert.equal(single.body.error.code, 'PAYMENT_EXCEEDS_PROJECT_VALUE');

    const concurrent = await Promise.all([
      send('post', projectPaymentsUrl(project.id), owner, {
        label: 'Termin A',
        amount: 6_000_000,
        paidAt: '2026-12-20T10:00:00.000Z',
      }),
      send('post', projectPaymentsUrl(project.id), admin, {
        label: 'Termin B',
        amount: 6_000_000,
        paidAt: '2026-12-20T10:00:00.000Z',
      }),
    ]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);

    const after = (await send('get', projectPaymentsUrl(project.id), owner).expect(200)).body.summary;
    assert.deepEqual([after.totalPaid, after.outstandingBalance], [6_000_000, 4_000_000]);
  });

  test('integritas nilai proyek: tolak turunkan value di bawah totalPaid & tolak Pro Bono jika ada pembayaran', async () => {
    const project = await createProject({ value: 10_000_000 });
    const payment = await recordPayment(project.id, { amount: 4_000_000 });

    const belowPaid = await send('patch', `${projectUrl}/${project.id}`, owner, {
      version: 0,
      value: 3_999_999,
    }).expect(409);
    assert.equal(belowPaid.body.error.code, 'PROJECT_VALUE_BELOW_PAID');

    const toProBono = await send('patch', `${projectUrl}/${project.id}`, owner, {
      version: 0,
      category: 'pro_bono',
    }).expect(409);
    assert.equal(toProBono.body.error.code, 'PROJECT_HAS_PAYMENTS_PRO_BONO');

    // Nilai sama persis dengan totalPaid diperbolehkan dan status langsung lunas.
    await send('patch', `${projectUrl}/${project.id}`, owner, {
      version: 0,
      value: 4_000_000,
    }).expect(200);
    const paidSummary = (await send('get', projectPaymentsUrl(project.id), owner).expect(200)).body.summary;
    assert.deepEqual([paidSummary.paymentStatus, paidSummary.outstandingBalance], ['paid', 0]);

    // Setelah pembayaran di-void (soft delete), proyek boleh diubah menjadi Pro Bono.
    await send('delete', `${projectPaymentsUrl(project.id)}/${payment.id}`, owner).expect(204);
    const nowProBono = (
      await send('patch', `${projectUrl}/${project.id}`, owner, {
        version: 1,
        category: 'pro_bono',
      }).expect(200)
    ).body.project;
    assert.deepEqual([nowProBono.category, nowProBono.value], ['pro_bono', 0]);
  });

  test('edit optimistic lock, tolak overpayment saat edit, soft delete, dan tampil di timeline proyek', async () => {
    const project = await createProject({ value: 10_000_000 });
    const p1 = await recordPayment(project.id, { label: 'DP', amount: 4_000_000 });
    await recordPayment(project.id, { label: 'Termin 2', amount: 3_000_000 });

    // Sisa max untuk p1 = 10jt - 3jt = 7jt
    await send('patch', `${projectPaymentsUrl(project.id)}/${p1.id}`, owner, {
      version: 0,
      amount: 7_000_001,
    }).expect(409);

    const updated = (
      await send('patch', `${projectPaymentsUrl(project.id)}/${p1.id}`, admin, {
        version: 0,
        label: 'DP Final',
        amount: 5_000_000,
        method: 'e_wallet',
      }).expect(200)
    ).body.payment;
    assert.deepEqual([updated.label, updated.amount, updated.method, updated.version], ['DP Final', 5_000_000, 'e_wallet', 1]);

    const stale = await send('patch', `${projectPaymentsUrl(project.id)}/${p1.id}`, owner, {
      version: 0,
      amount: 4_500_000,
    }).expect(409);
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');

    await send('delete', `${projectPaymentsUrl(project.id)}/${p1.id}`, owner).expect(204);
    assert.ok((await Payment.findById(p1.id)).deletedAt);

    const summary = (await send('get', projectPaymentsUrl(project.id), owner).expect(200)).body.summary;
    assert.deepEqual([summary.totalPaid, summary.outstandingBalance], [3_000_000, 7_000_000]);

    const activities = (await send('get', `${projectUrl}/${project.id}/activities`, member).expect(200))
      .body.activities;
    assert.deepEqual(
      activities.map((a) => a.action),
      ['payment.deleted', 'payment.updated', 'payment.created', 'payment.created', 'project.created'],
    );
  });

  test('RBAC: member read-only, ditolak 403 untuk create/update/delete', async () => {
    const project = await createProject({ value: 5_000_000 });
    const payment = await recordPayment(project.id, { amount: 1_000_000 });

    await send('get', paymentsOverviewUrl, member).expect(200);
    await send('get', projectPaymentsUrl(project.id), member).expect(200);

    await send('post', projectPaymentsUrl(project.id), member, {
      label: 'DP',
      amount: 1_000_000,
      paidAt: '2026-12-20T10:00:00.000Z',
    }).expect(403);
    await send('patch', `${projectPaymentsUrl(project.id)}/${payment.id}`, member, {
      version: 0,
      label: 'Ubah',
    }).expect(403);
    await send('delete', `${projectPaymentsUrl(project.id)}/${payment.id}`, member).expect(403);
  });

  test('input tidak valid ditolak', async () => {
    const project = await createProject({ value: 5_000_000 });

    for (const body of [
      {},
      { label: '', amount: 1000, paidAt: '2026-12-20T10:00:00.000Z' },
      { label: 'DP', amount: 0, paidAt: '2026-12-20T10:00:00.000Z' },
      { label: 'DP', amount: -10, paidAt: '2026-12-20T10:00:00.000Z' },
      { label: 'DP', amount: 1.5, paidAt: '2026-12-20T10:00:00.000Z' },
      { label: 'DP', amount: 1000, paidAt: '2026-12-20' },
      { label: 'DP', amount: 1000, paidAt: '2026-12-20T10:00:00.000Z', method: 'crypto' },
      { label: 'DP', amount: 1000, paidAt: '2026-12-20T10:00:00.000Z', workspaceId },
    ]) {
      await send('post', projectPaymentsUrl(project.id), owner, body).expect(400);
    }
    assert.equal(await Payment.countDocuments(), 0);
  });

  test('ringkasan keuangan workspace, filter, sorting, pagination, dan abaikan proyek terhapus', async () => {
    const unpaid = await createProject({ name: 'Alpha', company: 'PT Satu', value: 10_000_000 });
    const partial = await createProject({ name: 'Beta', company: 'PT Dua', value: 20_000_000 });
    const paid = await createProject({ name: 'Gamma', company: 'PT Tiga', value: 5_000_000 });
    await createProject({ name: 'Delta NGO', category: 'pro_bono', value: 0 });
    const deleted = await createProject({ name: 'Terhapus', value: 99_000_000 });

    await recordPayment(partial.id, { amount: 8_000_000 });
    await recordPayment(paid.id, { amount: 5_000_000 });
    await recordPayment(deleted.id, { amount: 50_000_000 });
    await send('delete', `${projectUrl}/${deleted.id}`, owner).expect(204);

    const overview = (await send('get', paymentsOverviewUrl, owner).expect(200)).body;
    assert.deepEqual(overview.summary, {
      totalProjectValue: 35_000_000,
      totalPaid: 13_000_000,
      totalOutstanding: 22_000_000,
      counts: { unpaid: 1, partial: 1, paid: 1, n_a: 1 },
    });
    assert.equal(overview.total, 4);

    const onlyPartial = (await send('get', `${paymentsOverviewUrl}?paymentStatus=partial`, owner).expect(200)).body;
    assert.deepEqual(onlyPartial.items.map((i) => i.projectId), [partial.id]);

    const byOutstanding = (await send('get', `${paymentsOverviewUrl}?sort=outstanding`, owner).expect(200)).body;
    assert.deepEqual(byOutstanding.items.slice(0, 2).map((i) => i.projectId), [partial.id, unpaid.id]);

    const search = (await send('get', `${paymentsOverviewUrl}?q=tiga`, owner).expect(200)).body;
    assert.deepEqual(search.items.map((i) => i.projectId), [paid.id]);

    const page2 = (await send('get', `${paymentsOverviewUrl}?sort=name&limit=2&page=2`, owner).expect(200)).body;
    assert.deepEqual([page2.total, page2.items.length], [4, 2]);
  });

  test('isolasi lintas workspace', async () => {
    const project = await createProject({ value: 10_000_000 });
    const payment = await recordPayment(project.id, { amount: 2_000_000 });

    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    const otherProject = (
      await send('post', `${BASE}/${other.id}/projects`, outsider, { name: 'P Lain', value: 5_000_000 }).expect(201)
    ).body.project;

    await send('get', paymentsOverviewUrl, outsider).expect(404);
    await send('get', projectPaymentsUrl(project.id), outsider).expect(404);
    await send('post', projectPaymentsUrl(project.id), outsider, {
      label: 'X',
      amount: 1000,
      paidAt: '2026-12-20T10:00:00.000Z',
    }).expect(404);
    await send('patch', `${BASE}/${other.id}/projects/${otherProject.id}/payments/${payment.id}`, outsider, {
      version: 0,
      label: 'Hack',
    }).expect(404);
    await send('delete', `${BASE}/${other.id}/projects/${otherProject.id}/payments/${payment.id}`, outsider).expect(404);
  });

  test('perubahan dibatalkan jika audit gagal', async (t) => {
    const project = await createProject({ value: 10_000_000 });
    const payment = await recordPayment(project.id, { amount: 2_000_000 });

    t.mock.method(AuditLog, 'create', async () => {
      throw new Error('gagal');
    });

    await send('post', projectPaymentsUrl(project.id), owner, {
      label: 'Batal',
      amount: 1_000_000,
      paidAt: '2026-12-20T10:00:00.000Z',
    }).expect(500);
    await send('patch', `${projectPaymentsUrl(project.id)}/${payment.id}`, owner, {
      version: 0,
      amount: 3_000_000,
    }).expect(500);
    await send('delete', `${projectPaymentsUrl(project.id)}/${payment.id}`, owner).expect(500);

    const all = await Payment.find({ workspaceId }).lean();
    assert.deepEqual(
      all.map((p) => [p.amount, p.version, p.deletedAt]),
      [[2_000_000, 0, null]],
    );
  });
});