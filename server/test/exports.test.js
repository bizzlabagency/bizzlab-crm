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
import { buildCsv, escapeCsvCell } from '../dist/utils/csv.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_exports_test',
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

describe('csv export dan formula injection', () => {
  let owner, admin, member, outsider, workspaceId, base;

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@export.test');
    admin = await login('admin@export.test');
    member = await login('member@export.test');
    outsider = await login('luar@export.test');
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
    const res = await send('post', BASE, owner, { name: 'Studio Export' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: member.id, role: 'member' },
    ]);
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('escapeCsvCell menetralkan formula injection dan karakter khusus', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell('+123'), "'+123");
    assert.equal(escapeCsvCell('-cmd'), "'-cmd");
    assert.equal(escapeCsvCell('@evil'), "'@evil");
    assert.equal(escapeCsvCell('  =1+1'), "'  =1+1");
    assert.equal(escapeCsvCell('Halo, "Dunia"'), '"Halo, ""Dunia"""');
    const csv = buildCsv(['Nama', 'Nilai'], [['PT A, Tbk', 1000]]);
    assert.ok(csv.startsWith('\uFEFFNama,Nilai\r\n"PT A, Tbk",1000\r\n'));
  });

  test('export prospects, projects, payments: filter, netralisasi formula, eksklusi soft-delete, isolasi', async () => {
    const p1 = (
      await send('post', `${base}/prospects`, owner, {
        name: '=HYPERLINK("http://evil")',
        company: 'PT Aman, Tbk',
        value: 5_000_000,
      }).expect(201)
    ).body.prospect;
    const pDeleted = (
      await send('post', `${base}/prospects`, owner, { name: 'Terhapus' }).expect(201)
    ).body.prospect;
    await send('delete', `${base}/prospects/${pDeleted.id}`, owner).expect(204);

    const prj = (
      await send('post', `${base}/projects`, owner, {
        name: 'Website Export',
        company: 'PT Klien',
        value: 10_000_000,
      }).expect(201)
    ).body.project;
    await send('post', `${base}/projects`, owner, {
      name: 'Pro Bono Export',
      category: 'pro_bono',
    }).expect(201);
    await send('post', `${base}/projects/${prj.id}/payments`, owner, {
      label: 'DP',
      amount: 4_000_000,
      paidAt: new Date().toISOString(),
    }).expect(201);

    // Member ditolak 403 untuk semua ekspor CSV massal.
    await send('get', `${base}/exports/prospects`, member).expect(403);
    await send('get', `${base}/exports/projects`, member).expect(403);
    await send('get', `${base}/exports/payments`, member).expect(403);

    // Export prospects (owner & admin diizinkan).
    const prospectsRes = await send('get', `${base}/exports/prospects`, admin).expect(200);
    assert.match(prospectsRes.headers['content-type'], /^text\/csv/);
    assert.match(prospectsRes.headers['content-disposition'], /bizzlab-prospects-\d{4}-\d{2}-\d{2}\.csv/);
    assert.ok(prospectsRes.text.includes('"\'=HYPERLINK(""http://evil"")"'));
    assert.ok(prospectsRes.text.includes('"PT Aman, Tbk"'));
    assert.ok(!prospectsRes.text.includes('Terhapus'));
    assert.ok(p1.id);

    // Export projects dengan filter category=pro_bono.
    const proBonoRes = await send('get', `${base}/exports/projects?category=pro_bono`, admin).expect(200);
    assert.ok(proBonoRes.text.includes('Pro Bono Export'));
    assert.ok(!proBonoRes.text.includes('Website Export'));

    // Export payments dengan filter paymentStatus=partial.
    const paymentsRes = await send('get', `${base}/exports/payments?paymentStatus=partial`, owner).expect(200);
    assert.ok(paymentsRes.text.includes('Website Export'));
    assert.ok(paymentsRes.text.includes('4000000,6000000'));
    assert.ok(!paymentsRes.text.includes('Pro Bono Export'));

    // Semua ekspor tercatat di AuditLog.
    const exportLogs = await AuditLog.find({ workspaceId, entityType: 'export' })
      .sort({ createdAt: 1 })
      .lean();
    assert.deepEqual(
      exportLogs.map((l) => [l.action, l.metadata.rowCount]),
      [
        ['export.prospects', 1],
        ['export.projects', 1],
        ['export.payments', 1],
      ],
    );

    // Isolasi workspace & validasi query ketat.
    await send('get', `${base}/exports/prospects`, outsider).expect(404);
    await send('get', `${base}/exports/projects`, outsider).expect(404);
    await send('get', `${base}/exports/payments`, outsider).expect(404);
    await send('get', `${base}/exports/prospects?page=1`, owner).expect(400);
  });
});
