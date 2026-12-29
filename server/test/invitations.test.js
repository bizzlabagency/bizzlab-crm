import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { Invitation } from '../dist/models/invitation.js';
import { Membership } from '../dist/models/membership.js';
import { Session } from '../dist/models/session.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_invites_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});
const logger = pino({ level: 'silent' });
const sentEmails = [];
let shouldFailMail = false;
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100 },
  logger,
  isReady: async () => true,
  mailer: {
    async send(message) {
      if (shouldFailMail) throw new Error('SMTP down');
      sentEmails.push(message);
    },
  },
});
const models = [User, Session, Workspace, Membership, Invitation];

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
  await User.updateOne(
    { email: email.toLowerCase() },
    { $set: { emailVerifiedAt: new Date(), plan: 'pro' } },
  );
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

const invite = (base, actor, email, role = 'member') =>
  send('post', base, actor.cookie, { email, role });
const tokenOf = (res) => res.body.link.split('#token=')[1];
const accept = (user, token) =>
  send('post', '/api/v1/invitations/accept', user.cookie, { token });

async function scenario(...roles) {
  const { users, base } = await setup(...roles);
  return { users, base: base.replace(/members$/, 'invitations') };
}

describe('invitations', () => {
  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();
  });

  beforeEach(async () => {
    sentEmails.length = 0;
    shouldFailMail = false;
    for (const model of models) await model.deleteMany({});
  });

  after(disconnectDatabase);

  test('izin mengundang sesuai role', async () => {
    const { users: [owner, admin, member], base } = await scenario('owner', 'admin', 'member');

    await invite(base, owner, 'x@example.com', 'admin').expect(201);
    await invite(base, admin, 'y@example.com').expect(201);
    await invite(base, admin, 'z@example.com', 'admin').expect(403);
    await invite(base, admin, 'x@example.com').expect(403);
    await invite(base, member, 'z@example.com').expect(403);
    await invite(base, owner, 'z@example.com', 'owner').expect(400);
    await invite(base, owner, 'u2@example.com').expect(409);
    await send('get', base, member.cookie).expect(403);
  });

  test('terima undangan sekali saja, token tidak disimpan asli', async () => {
    const { users: [owner], base } = await scenario('owner');
    const token = tokenOf(await invite(base, owner, 'Baru@example.com').expect(201));
    const guest = await login('baru@example.com');

    const stored = await Invitation.findOne().lean();
    assert.ok(!JSON.stringify(stored).includes(token));

    await accept(guest, token).expect(200);
    await accept(guest, token).expect(404);
    assert.equal(await Membership.countDocuments(), 2);
  });

  test('dua penerimaan bersamaan hanya membuat satu anggota', async () => {
    const { users: [owner], base } = await scenario('owner');
    const token = tokenOf(await invite(base, owner, 'baru@example.com'));
    const guest = await login('baru@example.com');

    const results = await Promise.all([accept(guest, token), accept(guest, token)]);

    assert.equal(results.filter((r) => r.status === 200).length, 1);
    assert.equal(await Membership.countDocuments(), 2);
  });

  test('email lain, kedaluwarsa, dan dibatalkan ditolak', async () => {
    const { users: [owner], base } = await scenario('owner');
    const other = await login('lain@example.com');
    const guest = await login('baru@example.com');

    let res = await invite(base, owner, 'baru@example.com');
    await accept(other, tokenOf(res)).expect(404);

    await Invitation.updateMany({}, { expiresAt: new Date(0) });
    await accept(guest, tokenOf(res)).expect(404);

    res = await invite(base, owner, 'baru@example.com');
    await send('delete', `${base}/${res.body.invitation.id}`, owner.cookie).expect(204);
    await accept(guest, tokenOf(res)).expect(404);
  });

  test('undangan lama mati setelah diganti atau pengundang dikeluarkan', async () => {
    const { users: [owner, admin], base } = await scenario('owner', 'admin');
    const guest = await login('baru@example.com');

    const first = tokenOf(await invite(base, admin, 'baru@example.com'));
    const second = tokenOf(await invite(base, admin, 'baru@example.com'));
    await accept(guest, first).expect(404);

    await send('delete', `${base.replace(/invitations$/, 'members')}/${admin.id}`, owner.cookie)
      .expect(204);
    await accept(guest, second).expect(404);
  });

  test('membuat undangan mengirim email undangan dan tetap mengembalikan link saat pengiriman gagal', async () => {
    const { users: [owner], base } = await scenario('owner');
    sentEmails.length = 0;

    const okRes = await invite(base, owner, 'baru@example.com', 'admin').expect(201);
    assert.equal(okRes.body.emailSent, true);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'baru@example.com');
    assert.ok(sentEmails[0].text.includes(okRes.body.link));
    assert.match(sentEmails[0].subject, /Toko/);

    shouldFailMail = true;
    const fallbackRes = await invite(base, owner, 'cadangan@example.com').expect(201);
    assert.equal(fallbackRes.body.emailSent, false);
    assert.match(fallbackRes.body.link, /\/invite#token=/);
  });
});
