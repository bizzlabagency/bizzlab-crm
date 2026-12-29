import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Interaction } from '../dist/models/interaction.js';
import { Membership } from '../dist/models/membership.js';
import { Notification } from '../dist/models/notification.js';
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
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_phase9_test',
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
  Interaction,
  Notification,
  AuditLog,
];

const send = (method, path, user, body) =>
  request(app)
    [method](path)
    .set('X-CSRF-Protection', '1')
    .set('Cookie', user?.cookie ?? '')
    .send(body);

async function login(email, name = 'Uji') {
  const password = 'kata-sandi-panjang-1';
  await send('post', '/api/v1/auth/register', null, { name, email, password })
    .expect(202);
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerifiedAt: new Date() } });
  const res = await send('post', '/api/v1/auth/login', null, { email, password })
    .expect(200);
  return {
    id: res.body.user.id,
    cookie: res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '),
  };
}

describe('interaksi, follow-up, dan notifikasi', () => {
  let owner, admin, memberA, memberB, outsider, workspaceId, base, stages;

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@p9.test', 'Owner');
    admin = await login('admin@p9.test', 'Admin');
    memberA = await login('membera@p9.test', 'Member A');
    memberB = await login('memberb@p9.test', 'Member B');
    outsider = await login('luar@p9.test', 'Luar');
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
      Interaction,
      Notification,
      AuditLog,
    ]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio CRM' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: memberA.id, role: 'member' },
      { workspaceId, userId: memberB.id, role: 'member' },
    ]);
    stages = (await send('get', `${base}/stages`, owner).expect(200)).body.stages;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('interaksi pada prospect & project: CRUD, RBAC penghapusan, audit, dan isolasi', async () => {
    const prospect = (
      await send('post', `${base}/prospects`, owner, { name: 'Klien 1' }).expect(201)
    ).body.prospect;
    const project = (
      await send('post', `${base}/projects`, owner, { name: 'Proyek 1' }).expect(201)
    ).body.project;

    const pUrl = `${base}/prospects/${prospect.id}/interactions`;
    const prjUrl = `${base}/projects/${project.id}/interactions`;

    const noteA = (
      await send('post', pUrl, memberA, {
        type: 'call',
        content: 'Diskusi kebutuhan awal',
      }).expect(201)
    ).body.interaction;
    assert.deepEqual([noteA.type, noteA.createdById], ['call', memberA.id]);

    const noteB = (
      await send('post', prjUrl, memberB, {
        type: 'meeting',
        content: 'Kickoff sprint 1',
      }).expect(201)
    ).body.interaction;
    assert.equal(noteB.entityType, 'project');

    // Member lain tidak boleh menghapus catatan milik memberA.
    await send('delete', `${pUrl}/${noteA.id}`, memberB).expect(403);
    // Pembuat sendiri boleh menghapus.
    await send('delete', `${pUrl}/${noteA.id}`, memberA).expect(204);
    // Admin boleh menghapus catatan milik memberB.
    await send('delete', `${prjUrl}/${noteB.id}`, admin).expect(204);

    assert.equal((await send('get', pUrl, owner).expect(200)).body.total, 0);
    assert.equal((await send('get', prjUrl, owner).expect(200)).body.total, 0);
    assert.equal(await AuditLog.countDocuments({ workspaceId, action: 'interaction.created' }), 2);
    assert.equal(await AuditLog.countDocuments({ workspaceId, action: 'interaction.deleted' }), 2);

    // Isolasi lintas workspace.
    await send('get', pUrl, outsider).expect(404);
    await send('post', pUrl, outsider, { content: 'hack' }).expect(404);
  });

  test('follow-up queue: mengelompokkan overdue & upcoming, abaikan won/lost/deleted, scope mine vs all', async () => {
    const openStage = stages.find((s) => s.type === 'open');
    const wonStage = stages.find((s) => s.type === 'won');
    const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const futureIso = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    await send('post', `${base}/prospects`, owner, {
      name: 'Overdue A',
      stageId: openStage.id,
      ownerId: memberA.id,
      nextFollowUpAt: pastIso,
    }).expect(201);
    await send('post', `${base}/prospects`, owner, {
      name: 'Upcoming B',
      stageId: openStage.id,
      ownerId: memberB.id,
      nextFollowUpAt: futureIso,
    }).expect(201);
    // Won & soft-deleted tidak boleh muncul di queue follow-up.
    await send('post', `${base}/prospects`, owner, {
      name: 'Sudah Menang',
      stageId: wonStage.id,
      ownerId: memberA.id,
      nextFollowUpAt: pastIso,
    }).expect(201);
    const deleted = (
      await send('post', `${base}/prospects`, owner, {
        name: 'Akan Dihapus',
        stageId: openStage.id,
        ownerId: memberA.id,
        nextFollowUpAt: pastIso,
      }).expect(201)
    ).body.prospect;
    await send('delete', `${base}/prospects/${deleted.id}`, owner).expect(204);

    const mineA = (
      await send('get', `${base}/notifications/follow-ups?scope=mine`, memberA).expect(200)
    ).body;
    assert.deepEqual(mineA.counts, { overdue: 1, today: 0, upcoming: 0 });
    assert.equal(mineA.overdue[0].name, 'Overdue A');

    const all = (
      await send('get', `${base}/notifications/follow-ups?scope=all`, memberA).expect(200)
    ).body;
    assert.deepEqual(all.counts, { overdue: 1, today: 0, upcoming: 1 });
  });

  test('notifikasi penugasan & pembayaran: skip diri sendiri, read/read-all, isolasi penerima', async () => {
    // Owner membuat prospek untuk diri sendiri -> tidak ada notifikasi.
    await send('post', `${base}/prospects`, owner, { name: 'Milik Sendiri' }).expect(201);
    assert.equal(
      (await send('get', `${base}/notifications`, owner).expect(200)).body.unreadCount,
      0,
    );

    // Owner menugaskan prospek ke memberA -> 1 notifikasi untuk memberA.
    await send('post', `${base}/prospects`, owner, {
      name: 'Prospek Penting',
      ownerId: memberA.id,
    }).expect(201);

    // Owner membuat proyek untuk memberA -> +1 notifikasi.
    const project = (
      await send('post', `${base}/projects`, owner, {
        name: 'Proyek Web',
        value: 10_000_000,
        ownerId: memberA.id,
      }).expect(201)
    ).body.project;

    // Admin mencatat pembayaran pada proyek milik memberA -> +1 notifikasi.
    await send('post', `${base}/projects/${project.id}/payments`, admin, {
      label: 'DP',
      amount: 3_000_000,
      paidAt: new Date().toISOString(),
    }).expect(201);

    const inbox = (await send('get', `${base}/notifications`, memberA).expect(200)).body;
    assert.equal(inbox.unreadCount, 3);
    assert.deepEqual(
      inbox.notifications.map((n) => n.type),
      ['payment.recorded', 'project.assigned', 'prospect.assigned'],
    );

    // memberB tidak bisa menandai baca notifikasi milik memberA.
    await send('patch', `${base}/notifications/${inbox.notifications[0].id}/read`, memberB).expect(404);

    // memberA menandai 1 dibaca, lalu read-all.
    await send('patch', `${base}/notifications/${inbox.notifications[0].id}/read`, memberA).expect(204);
    assert.equal(
      (await send('get', `${base}/notifications?unreadOnly=true`, memberA).expect(200)).body.unreadCount,
      2,
    );

    await send('post', `${base}/notifications/read-all`, memberA).expect(204);
    assert.equal(
      (await send('get', `${base}/notifications`, memberA).expect(200)).body.unreadCount,
      0,
    );

    // Outsider ditolak 404.
    await send('get', `${base}/notifications`, outsider).expect(404);
  });
});