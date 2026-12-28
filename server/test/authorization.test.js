// Matriks otorisasi dan isolasi workspace untuk semua route /workspaces/:workspaceId.
// Route baru wajib ditambahkan ke ROUTES.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Invitation } from '../dist/models/invitation.js';
import { Membership } from '../dist/models/membership.js';
import { Prospect } from '../dist/models/prospect.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_authz_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100, RATE_LIMIT_MAX: 10_000 },
  logger: pino({ level: 'silent' }),
  isReady: async () => true,
});
const BASE = '/api/v1/workspaces';
const models = [User, Session, Workspace, Membership, Invitation, Stage, Prospect, AuditLog];

const send = (method, path, user, body) =>
  request(app)
    [method](path)
    .set('X-CSRF-Protection', '1')
    .set('Cookie', user?.cookie ?? '')
    .send(body);

async function login(email) {
  const password = 'kata-sandi-panjang-1';
  await send('post', '/api/v1/auth/register', null, { name: 'Uji', email, password }).expect(202);
  const res = await send('post', '/api/v1/auth/login', null, { email, password }).expect(200);
  return {
    id: res.body.user.id,
    cookie: res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '),
  };
}

// [method, path, body, hanyaOwnerAdmin]
const ROUTES = [
  ['get', ''],
  ['patch', '', { name: 'Nama Baru' }, true],
  ['get', '/members'],
  ['patch', '/members/:userId', { role: 'admin' }, true],
  ['delete', '/members/:userId', undefined, true],
  ['post', '/invitations', { email: 'baru@contoh.test', role: 'member' }, true],
  ['get', '/invitations', undefined, true],
  ['delete', '/invitations/:invitationId', undefined, true],
  ['get', '/stages'],
  ['post', '/stages', { name: 'Tahap Uji', type: 'open' }, true],
  ['put', '/stages/order', { stageIds: [':stageId'] }, true],
  ['patch', '/stages/:stageId', { name: 'Ganti' }, true],
  ['delete', '/stages/:stageId', undefined, true],
  ['get', '/prospects'],
  ['post', '/prospects', { name: 'Calon' }],
  ['get', '/prospects/:prospectId'],
  ['get', '/prospects/:prospectId/activities'],
  ['patch', '/prospects/:prospectId', { name: 'Ubah', version: 0 }],
  ['delete', '/prospects/:prospectId', undefined, true],
];

describe('otorisasi dan isolasi workspace', () => {
  let owner, member, other, a, b, ids;

  const fill = (text) => text.replace(/:(userId|prospectId|invitationId|stageId)/g, (_, key) => ids[key]);
  const call = ([method, path, body], workspaceId, user) =>
    send(method, `${BASE}/${workspaceId}${fill(path)}`, user,
      body && JSON.parse(fill(JSON.stringify(body))));

  const snapshot = async () => {
    const data = {};
    for (const model of [Workspace, Membership, Invitation, Stage, Prospect]) {
      data[model.modelName] = await model.collection
        .find({ $or: [{ _id: new mongoose.Types.ObjectId(a) }, { workspaceId: new mongoose.Types.ObjectId(a) }] })
        .sort({ _id: 1 })
        .toArray();
    }
    return JSON.stringify(data);
  };

  before(async () => {
    await connectDatabase(env, pino({ level: 'silent' }));
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@contoh.test');
    member = await login('member@contoh.test');
    other = await login('lain@contoh.test');

    a = (await send('post', BASE, owner, { name: 'Studio A' }).expect(201)).body.workspace.id;
    b = (await send('post', BASE, other, { name: 'Studio B' }).expect(201)).body.workspace.id;
    await Membership.create({ workspaceId: a, userId: member.id, role: 'member' });

    const prospect = await send('post', `${BASE}/${a}/prospects`, owner, { name: 'Milik A' }).expect(201);
    const invite = await send('post', `${BASE}/${a}/invitations`, owner,
      { email: 'tamu@contoh.test', role: 'member' }).expect(201);
    const stages = await send('get', `${BASE}/${a}/stages`, owner).expect(200);
    ids = {
      userId: member.id,
      prospectId: prospect.body.prospect.id,
      invitationId: invite.body.invitation.id,
      stageId: stages.body.stages[0].id,
    };
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('tanpa login dibalas 401', async () => {
    for (const route of ROUTES) {
      const res = await call(route, a);
      assert.equal(res.status, 401, `${route[0]} ${route[1]}`);
    }
  });

  test('bukan anggota dibalas 404 dan data tidak berubah', async () => {
    const before = await snapshot();
    for (const route of ROUTES) {
      const res = await call(route, a, other);
      assert.equal(res.status, 404, `${route[0]} ${route[1]}`);
    }
    assert.equal(await snapshot(), before);
  });

  test('member ditolak 403 pada route owner/admin', async () => {
    const before = await snapshot();
    // Target anggota lain: keluar sendiri memang diizinkan untuk member.
    const own = ids.userId;
    ids.userId = owner.id;
    try {
      for (const route of ROUTES.filter((r) => r[3])) {
        const res = await call(route, a, member);
        assert.equal(res.status, 403, `${route[0]} ${route[1]}`);
      }
    } finally {
      ids.userId = own;
    }
    assert.equal(await snapshot(), before);
  });

  test('ID milik workspace lain tidak bisa dipakai lewat workspace sendiri', async () => {
    const before = await snapshot();
    const foreign = ROUTES.filter(([, path]) => path.includes(':') && path !== '/stages/order');
    for (const route of foreign) {
      const res = await call(route, b, other);
      assert.equal(res.status, 404, `${route[0]} ${route[1]} → ${res.status} ${res.body.error?.code}`);
    }
    const order = await call(ROUTES.find((r) => r[1] === '/stages/order'), b, other);
    assert.ok(order.status >= 400 && order.status < 500);
    assert.equal(await snapshot(), before);
  });
});
