import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { Membership } from '../dist/models/membership.js';
import { Session } from '../dist/models/session.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';

// Database terpisah: node --test menjalankan file test secara paralel.
const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_workspace_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});
const logger = pino({ level: 'silent' });
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100 },
  logger,
  isReady: async () => true,
});
const BASE = '/api/v1/workspaces';
const models = [User, Session, Workspace, Membership];

const send = (method, path, cookie, body) =>
  request(app)
    [method](path)
    .set('X-CSRF-Protection', '1')
    .set('Cookie', cookie ?? '')
    .send(body);

async function login(email) {
  const password = 'kata-sandi-panjang-1';
  await send('post', '/api/v1/auth/register', '', { name: 'Uji', email, password })
    .expect(202);
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerifiedAt: new Date() } });
  const res = await send('post', '/api/v1/auth/login', '', { email, password })
    .expect(200);
  return {
    id: res.body.user.id,
    cookie: res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '),
  };
}

const createWorkspace = async (user, name) =>
  (await send('post', BASE, user.cookie, { name }).expect(201)).body.workspace;

describe('workspace', () => {
  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();
  });

  beforeEach(async () => {
    for (const model of models) await model.deleteMany({});
  });

  after(disconnectDatabase);

  test('wajib login', async () => {
    await send('get', BASE).expect(401);
    await send('post', BASE, '', { name: 'Tanpa Login' }).expect(401);
  });

  test('pembuat menjadi owner', async () => {
    const user = await login('a@example.com');
    const workspace = await createWorkspace(user, 'Toko A');

    assert.equal(workspace.role, 'owner');
    assert.equal(await Membership.countDocuments(), 1);
  });

  test('field tambahan ditolak', async () => {
    const user = await login('a@example.com');

    await send('post', BASE, user.cookie, { name: 'Toko', role: 'owner' })
      .expect(400);
    assert.equal(await Workspace.countDocuments(), 0);
  });

  test('user lain tidak bisa melihat atau mengubah workspace', async () => {
    const a = await login('a@example.com');
    const b = await login('b@example.com');
    const workspace = await createWorkspace(a, 'Toko A');
    const path = `${BASE}/${workspace.id}`;

    await send('get', path, b.cookie).expect(404);
    await send('patch', path, b.cookie, { name: 'Diambil' }).expect(404);

    const list = await send('get', BASE, b.cookie).expect(200);
    assert.deepEqual(list.body.workspaces, []);
    assert.equal((await Workspace.findById(workspace.id)).name, 'Toko A');
  });

  test('member bisa melihat tetapi tidak bisa mengubah, admin bisa', async () => {
    const a = await login('a@example.com');
    const b = await login('b@example.com');
    const workspace = await createWorkspace(a, 'Toko A');
    const path = `${BASE}/${workspace.id}`;
    await Membership.create({ workspaceId: workspace.id, userId: b.id, role: 'member' });

    await send('get', path, b.cookie).expect(200);
    await send('patch', path, b.cookie, { name: 'Baru' }).expect(403);

    await Membership.updateOne({ userId: b.id }, { role: 'admin' });
    const res = await send('patch', path, b.cookie, { name: 'Baru' }).expect(200);
    assert.equal(res.body.workspace.name, 'Baru');
  });

  test('id tidak valid dibalas 404', async () => {
    const user = await login('a@example.com');

    await send('get', `${BASE}/bukan-id`, user.cookie).expect(404);
  });
});
