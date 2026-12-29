import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Category } from '../dist/models/category.js';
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
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_reports_test',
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
  Category,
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

const daysAgoIso = (days) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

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

describe('laporan dashboard', () => {
  let owner, member, outsider, workspaceId, base, reportUrl, stages, statuses;

  const getReport = async (query = '', user = owner) =>
    (await send('get', `${reportUrl}${query}`, user).expect(200)).body.report;

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@laporan.test');
    member = await login('member@laporan.test');
    outsider = await login('luar@laporan.test');
  });

  beforeEach(async () => {
    for (const model of [
      Workspace,
      Membership,
      Stage,
      Category,
      Prospect,
      ProjectStatus,
      Project,
      Payment,
      AuditLog,
    ]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio BI' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    reportUrl = `${base}/reports/dashboard`;
    await Membership.create({ workspaceId, userId: member.id, role: 'member' });
    stages = (await send('get', `${base}/stages`, owner).expect(200)).body.stages;
    statuses = (await send('get', `${base}/project-statuses`, owner).expect(200)).body.statuses;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('workspace kosong mengembalikan nol dan null untuk rasio tanpa pembagi', async () => {
    const report = await getReport('', member);
    assert.equal(report.range, '12m');
    assert.deepEqual(report.overview, {
      activeProspectsCount: 0,
      activeProspectsValue: 0,
      wonProspectsCount: 0,
      lostProspectsCount: 0,
      winRate: null,
      activeProjectsCount: 0,
      totalProjectsCount: 0,
      regularProjectsCount: 0,
      proBonoProjectsCount: 0,
      totalProjectValue: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      collectionRate: null,
    });
    assert.equal(report.pipeline.stages.length, stages.length);
    assert.deepEqual(report.pipeline.byCategory, []);
    assert.equal(report.projects.byStatus.length, statuses.length);
    assert.deepEqual(report.projects.byBusinessCategory, []);
    assert.equal(report.revenue.monthlyTrend.length, 12);
    assert.deepEqual(report.revenue.byMethod, []);
    assert.deepEqual(report.activity.recent, []);
  });

  test('menghitung KPI pipeline, performa proyek, Pro Bono, pembayaran, dan aktivitas secara akurat', async () => {
    const openStage = stages.find((s) => s.type === 'open');
    const wonStage = stages.find((s) => s.type === 'won');
    const lostStage = stages.find((s) => s.type === 'lost');
    const activeStatus = statuses.find((s) => s.type === 'active');
    const completedStatus = statuses.find((s) => s.type === 'completed');

    // Prospek: 1 open (10jt), 1 won (20jt -> dikonversi), 1 lost (5jt)
    await send('post', `${base}/prospects`, owner, {
      name: 'Lead A',
      stageId: openStage.id,
      value: 10_000_000,
    }).expect(201);
    const won = (
      await send('post', `${base}/prospects`, owner, {
        name: 'Klien Menang',
        stageId: wonStage.id,
        value: 20_000_000,
      }).expect(201)
    ).body.prospect;
    await send('post', `${base}/prospects`, owner, {
      name: 'Lead Kalah',
      stageId: lostStage.id,
      value: 5_000_000,
    }).expect(201);

    // Konversi prospek won -> proyek (20jt, active)
    const converted = (
      await send('post', `${base}/prospects/${won.id}/convert`, owner, {
        statusId: activeStatus.id,
      }).expect(201)
    ).body.project;

    // Proyek reguler selesai (10jt, completed -> paid)
    const paidProject = (
      await send('post', `${base}/projects`, owner, {
        name: 'Proyek Lunas',
        statusId: completedStatus.id,
        value: 10_000_000,
      }).expect(201)
    ).body.project;

    // Proyek Pro Bono (active, value 0)
    await send('post', `${base}/projects`, owner, {
      name: 'Proyek NGO',
      statusId: activeStatus.id,
      category: 'pro_bono',
    }).expect(201);

    // Pembayaran: 5jt untuk converted (partial), 10jt untuk paidProject (paid)
    await send('post', `${base}/projects/${converted.id}/payments`, owner, {
      label: 'DP',
      amount: 5_000_000,
      method: 'bank_transfer',
      paidAt: daysAgoIso(2),
    }).expect(201);
    await send('post', `${base}/projects/${paidProject.id}/payments`, owner, {
      label: 'Lunas',
      amount: 10_000_000,
      method: 'qris',
      paidAt: daysAgoIso(1),
    }).expect(201);

    const report = await getReport('?range=30d', member);

    assert.deepEqual(report.overview, {
      activeProspectsCount: 1,
      activeProspectsValue: 10_000_000,
      wonProspectsCount: 1,
      lostProspectsCount: 1,
      winRate: 50,
      activeProjectsCount: 2,
      totalProjectsCount: 3,
      regularProjectsCount: 2,
      proBonoProjectsCount: 1,
      totalProjectValue: 30_000_000,
      totalPaid: 15_000_000,
      totalOutstanding: 15_000_000,
      collectionRate: 50,
    });
    assert.deepEqual(report.pipeline.conversion, {
      wonProspectsCount: 1,
      convertedProjectsCount: 1,
      unconvertedWonCount: 0,
      wonStageId: wonStage.id,
    });
    assert.deepEqual(report.projects.byPaymentStatus, {
      unpaid: 0,
      partial: 1,
      paid: 1,
      n_a: 1,
    });
    assert.equal(report.pipeline.byCategory.length, 1);
    assert.deepEqual(
      [report.pipeline.byCategory[0].name, report.pipeline.byCategory[0].count, report.pipeline.byCategory[0].totalValue],
      ['General', 3, 35_000_000],
    );
    assert.equal(report.projects.byBusinessCategory.length, 1);
    assert.deepEqual(
      [
        report.projects.byBusinessCategory[0].name,
        report.projects.byBusinessCategory[0].count,
        report.projects.byBusinessCategory[0].totalValue,
      ],
      ['General', 3, 30_000_000],
    );
    assert.deepEqual(report.revenue.byMethod, [
      { method: 'qris', count: 1, totalAmount: 10_000_000 },
      { method: 'bank_transfer', count: 1, totalAmount: 5_000_000 },
    ]);
    assert.equal(report.revenue.periodPaidTotal, 15_000_000);
    assert.equal(report.revenue.periodPaymentCount, 2);
    assert.deepEqual(report.activity.summary, {
      totalEvents: 9,
      prospectsCreated: 3,
      projectsCreated: 3,
      prospectsConverted: 1,
      paymentsRecorded: 2,
    });
    assert.equal(report.activity.recent[0].action, 'payment.created');
    assert.equal(report.activity.recent[0].targetPath, `/projects/${paidProject.id}`);
  });

  test('filter range mengatur tren pendapatan sementara overview tetap real-time', async () => {
    const project = (
      await send('post', `${base}/projects`, owner, {
        name: 'Kontrak Multi Tahun',
        value: 30_000_000,
      }).expect(201)
    ).body.project;

    await send('post', `${base}/projects/${project.id}/payments`, owner, {
      label: 'Termin Lama',
      amount: 10_000_000,
      paidAt: daysAgoIso(400),
    }).expect(201);
    await send('post', `${base}/projects/${project.id}/payments`, owner, {
      label: 'Termin 60 Hari',
      amount: 8_000_000,
      paidAt: daysAgoIso(60),
    }).expect(201);
    await send('post', `${base}/projects/${project.id}/payments`, owner, {
      label: 'Termin Baru',
      amount: 5_000_000,
      paidAt: daysAgoIso(5),
    }).expect(201);

    const r30 = await getReport('?range=30d');
    const r90 = await getReport('?range=90d');
    const rAll = await getReport('?range=all');

    // Snapshot overview selalu real-time (total 23jt dibayar, sisa 7jt).
    for (const r of [r30, r90, rAll]) {
      assert.deepEqual([r.overview.totalPaid, r.overview.totalOutstanding], [23_000_000, 7_000_000]);
    }

    assert.deepEqual([r30.revenue.periodPaidTotal, r30.revenue.periodPaymentCount], [5_000_000, 1]);
    assert.deepEqual([r90.revenue.periodPaidTotal, r90.revenue.periodPaymentCount], [13_000_000, 2]);
    assert.deepEqual([rAll.revenue.periodPaidTotal, rAll.revenue.periodPaymentCount], [23_000_000, 3]);
  });

  test('data yang di-soft-delete (prospek, proyek, pembayaran) tidak masuk perhitungan', async () => {
    const p = (
      await send('post', `${base}/prospects`, owner, { name: 'Hapus', value: 9_000_000 }).expect(201)
    ).body.prospect;
    await send('delete', `${base}/prospects/${p.id}`, owner).expect(204);

    const delProject = (
      await send('post', `${base}/projects`, owner, { name: 'Proyek Hapus', value: 50_000_000 }).expect(201)
    ).body.project;
    await send('post', `${base}/projects/${delProject.id}/payments`, owner, {
      label: 'DP',
      amount: 20_000_000,
      paidAt: daysAgoIso(1),
    }).expect(201);
    await send('delete', `${base}/projects/${delProject.id}`, owner).expect(204);

    const activeProject = (
      await send('post', `${base}/projects`, owner, { name: 'Aktif', value: 10_000_000 }).expect(201)
    ).body.project;
    const voidPay = (
      await send('post', `${base}/projects/${activeProject.id}/payments`, owner, {
        label: 'Salah',
        amount: 3_000_000,
        paidAt: daysAgoIso(1),
      }).expect(201)
    ).body.payment;
    await send('delete', `${base}/projects/${activeProject.id}/payments/${voidPay.id}`, owner).expect(204);

    const report = await getReport('?range=all');
    assert.deepEqual(
      [
        report.overview.activeProspectsCount,
        report.overview.totalProjectsCount,
        report.overview.totalProjectValue,
        report.overview.totalPaid,
        report.overview.totalOutstanding,
        report.revenue.periodPaidTotal,
      ],
      [0, 1, 10_000_000, 0, 10_000_000, 0],
    );
  });

  test('validasi query dan isolasi lintas workspace', async () => {
    await send('post', `${base}/projects`, owner, { name: 'Rahasia', value: 10_000_000 }).expect(201);

    await send('get', `${reportUrl}?range=7d`, owner).expect(400);
    await send('get', `${reportUrl}?workspaceId=${workspaceId}`, owner).expect(400);
    await send('get', reportUrl, outsider).expect(404);

    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    const otherReport = (
      await send('get', `${BASE}/${other.id}/reports/dashboard`, outsider).expect(200)
    ).body.report;
    assert.equal(otherReport.overview.totalProjectsCount, 0);
    assert.equal(otherReport.overview.totalProjectValue, 0);
  });
});