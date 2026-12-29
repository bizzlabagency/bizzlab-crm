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

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_members_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});
const logger = pino({ level: 'silent' });
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100 },
  logger,
  isReady: async () => true,
});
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

// Membuat workspace milik user pertama, sisanya ditambahkan sesuai role.
async function setup(...roles) {
  const users = [];
  for (let i = 0; i < roles.length; i++) users.push(await login(`u${i}@example.com`));
  const res = await send('post', '/api/v1/workspaces', users[0].cookie, { name: 'Toko' })
    .expect(201);
  const id = res.body.workspace.id;
  for (let i = 1; i < roles.length; i++) {
    await Membership.create({ workspaceId: id, userId: users[i].id, role: roles[i] });
  }
  return { users, base: `/api/v1/workspaces/${id}/members` };
}

describe('members', () => {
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

  test('member melihat daftar tanpa data rahasia, orang luar 404', async () => {
    const { users, base } = await setup('owner', 'member');
    const outsider = await login('luar@example.com');

    const res = await send('get', base, users[1].cookie).expect(200);
    assert.equal(res.body.members.length, 2);
    assert.deepEqual(
      Object.keys(res.body.members[0]).sort(),
      ['email', 'name', 'role', 'userId'],
    );
    await send('get', base, outsider.cookie).expect(404);
    await send('delete', `${base}/${users[1].id}`, outsider.cookie).expect(404);
  });

  test('hanya owner yang bisa mengubah role', async () => {
    const { users: [owner, admin, member], base } = await setup('owner', 'admin', 'member');

    await send('patch', `${base}/${member.id}`, admin.cookie, { role: 'admin' }).expect(403);
    await send('patch', `${base}/${member.id}`, member.cookie, { role: 'owner' }).expect(403);
    await send('patch', `${base}/${member.id}`, owner.cookie, { role: 'bos' }).expect(400);
    await send('patch', `${base}/${member.id}`, owner.cookie, { role: 'admin' }).expect(204);
  });

  test('admin hanya bisa mengeluarkan member', async () => {
    const { users: [owner, admin, admin2, member], base } =
      await setup('owner', 'admin', 'admin', 'member');

    await send('delete', `${base}/${owner.id}`, admin.cookie).expect(403);
    await send('delete', `${base}/${admin2.id}`, admin.cookie).expect(403);
    await send('delete', `${base}/${admin.id}`, member.cookie).expect(403);
    await send('delete', `${base}/${member.id}`, admin.cookie).expect(204);
    await send('get', base, member.cookie).expect(404);
  });

  test('member bisa keluar sendiri', async () => {
    const { users: [, member], base } = await setup('owner', 'member');

    await send('delete', `${base}/${member.id}`, member.cookie).expect(204);
    assert.equal(await Membership.countDocuments(), 1);
  });

  test('owner terakhir tidak bisa keluar atau turun', async () => {
    const { users: [owner], base } = await setup('owner');

    const res = await send('delete', `${base}/${owner.id}`, owner.cookie).expect(409);
    assert.equal(res.body.error.code, 'LAST_OWNER');
    await send('patch', `${base}/${owner.id}`, owner.cookie, { role: 'member' }).expect(409);
  });

  test('dua owner saling menurunkan bersamaan, satu tetap owner', async () => {
    for (let round = 0; round < 5; round++) {
      for (const model of models) await model.deleteMany({});
      const { users: [a, b], base } = await setup('owner', 'owner');

      const results = await Promise.all([
        send('patch', `${base}/${b.id}`, a.cookie, { role: 'member' }),
        send('patch', `${base}/${a.id}`, b.cookie, { role: 'member' }),
      ]);

      assert.equal(results.filter((r) => r.status === 204).length, 1);
      assert.equal(await Membership.countDocuments({ role: 'owner' }), 1);
    }
  });
});
