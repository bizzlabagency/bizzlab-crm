// Matriks otorisasi (Owner/Admin/Member) dan isolasi workspace untuk semua
// route /workspaces/:workspaceId. Route baru wajib ditambahkan ke ROUTES.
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
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerifiedAt: new Date(), plan: 'pro' } });
  const res = await send('post', '/api/v1/auth/login', null, { email, password }).expect(200);
  return {
    id: res.body.user.id,
    cookie: res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '),
  };
}

const ALL = ['owner', 'admin', 'member'];
const MANAGERS = ['owner', 'admin'];

// [method, path, body, role yang diizinkan]
// Untuk role yang diizinkan, data uji disiapkan ulang lewat prepare() agar
// permintaan benar-benar berhasil (2xx), bukan sekadar lolos middleware.
const ROUTES = [
  ['get', '', undefined, ALL],
  ['patch', '', { name: 'Nama Baru' }, MANAGERS],
  ['get', '/members', undefined, ALL],
  ['patch', '/members/:userId', { role: 'admin' }, ['owner']],
  ['delete', '/members/:userId', undefined, MANAGERS],
  ['post', '/invitations', { email: 'baru@contoh.test', role: 'member' }, MANAGERS],
  ['get', '/invitations', undefined, MANAGERS],
  ['delete', '/invitations/:invitationId', undefined, MANAGERS],
  ['get', '/stages', undefined, ALL],
  ['post', '/stages', { name: 'Tahap Uji', type: 'open' }, MANAGERS],
  ['put', '/stages/order', { stageIds: [':stageId'] }, MANAGERS],
  ['patch', '/stages/:stageId', { name: 'Ganti' }, MANAGERS],
  ['delete', '/stages/:stageId', undefined, MANAGERS],
  ['get', '/prospects', undefined, ALL],
  ['post', '/prospects', { name: 'Calon' }, ALL],
  ['get', '/prospects/:prospectId', undefined, ALL],
  ['get', '/prospects/:prospectId/activities', undefined, ALL],
  ['patch', '/prospects/:prospectId', { name: 'Ubah', version: 0 }, ALL],
  ['delete', '/prospects/:prospectId', undefined, MANAGERS],
];

const label = ([method, path]) => `${method.toUpperCase()} ${path || '/'}`;

describe('otorisasi dan isolasi workspace', () => {
  let owner, admin, member, target, other, a, b, ids;
  let counter = 0;
  const unique = (prefix) => `${prefix} ${++counter}`;

  const fill = (text) => text.replace(/:(userId|prospectId|invitationId|stageId)/g, (_, key) => ids[key]);
  const call = ([method, path, body], workspaceId, user, override = {}) =>
    send(method, `${BASE}/${workspaceId}${fill(override.path ?? path)}`, user,
      override.body ?? (body && JSON.parse(fill(JSON.stringify(body)))));
  const asOwner = (method, path, body) => send(method, `${BASE}/${a}${path}`, owner, body);

  // Data segar untuk satu permintaan yang diharapkan berhasil.
  async function prepare([method, path]) {
    const key = `${method} ${path}`;

    if (path === '/members/:userId') {
      await Membership.updateOne(
        { workspaceId: a, userId: target.id },
        { $set: { role: 'member' } },
        { upsert: true },
      );
      return { path: `/members/${target.id}` };
    }
    if (key === 'post /invitations') {
      return { body: { email: `${unique('undang').replace(' ', '-')}@contoh.test`, role: 'member' } };
    }
    if (key === 'delete /invitations/:invitationId') {
      const res = await asOwner('post', '/invitations',
        { email: `${unique('batal').replace(' ', '-')}@contoh.test`, role: 'member' }).expect(201);
      return { path: `/invitations/${res.body.invitation.id}` };
    }
    if (key === 'post /stages') return { body: { name: unique('Tahap'), type: 'open' } };
    if (key === 'put /stages/order') {
      const res = await asOwner('get', '/stages').expect(200);
      return { body: { stageIds: res.body.stages.map((s) => s.id).reverse() } };
    }
    if (key === 'patch /stages/:stageId') return { body: { name: unique('Ganti') } };
    if (key === 'delete /stages/:stageId') {
      const res = await asOwner('post', '/stages', { name: unique('Hapus'), type: 'open' }).expect(201);
      return { path: `/stages/${res.body.stage.id}` };
    }
    if (key === 'patch /prospects/:prospectId') {
      const res = await asOwner('get', `/prospects/${ids.prospectId}`).expect(200);
      return { body: { name: unique('Ubah'), version: res.body.prospect.version } };
    }
    if (key === 'delete /prospects/:prospectId') {
      const res = await asOwner('post', '/prospects', { name: unique('Dihapus') }).expect(201);
      return { path: `/prospects/${res.body.prospect.id}` };
    }
    return {};
  }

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

  const roleOf = async (user) => (await Membership.findOne({ workspaceId: a, userId: user.id }))?.role;

  before(async () => {
    await connectDatabase(env, pino({ level: 'silent' }));
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@contoh.test');
    admin = await login('admin@contoh.test');
    member = await login('member@contoh.test');
    target = await login('target@contoh.test');
    other = await login('lain@contoh.test');

    a = (await send('post', BASE, owner, { name: 'Studio A' }).expect(201)).body.workspace.id;
    b = (await send('post', BASE, other, { name: 'Studio B' }).expect(201)).body.workspace.id;
    await Membership.create({ workspaceId: a, userId: admin.id, role: 'admin' });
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
      assert.equal(res.status, 401, label(route));
    }
  });

  test('bukan anggota dibalas 404 dan data tidak berubah', async () => {
    const before = await snapshot();
    for (const route of ROUTES) {
      const res = await call(route, a, other);
      assert.equal(res.status, 404, label(route));
    }
    assert.equal(await snapshot(), before);
  });

  for (const role of ALL) {
    test(`${role}: semua route yang diizinkan berhasil (2xx)`, async () => {
      const user = { owner, admin, member }[role];
      for (const route of ROUTES.filter((r) => r[3].includes(role))) {
        const override = await prepare(route);
        const res = await call(route, a, user, override);
        assert.ok(
          res.status >= 200 && res.status < 300,
          `${role} ${label(route)} → ${res.status} ${res.body?.error?.code ?? ''}`,
        );
      }
      // Role pengguna uji tidak berubah oleh rangkaian di atas.
      assert.equal(await roleOf(user), role);
    });
  }

  for (const role of ['admin', 'member']) {
    test(`${role}: route di luar haknya dibalas 403 dan data tidak berubah`, async () => {
      const user = { admin, member }[role];
      // Member: target Owner, karena keluar sendiri memang diizinkan.
      // Admin: target Member, karena hanya ubah role yang khusus Owner.
      await Membership.updateOne(
        { workspaceId: a, userId: target.id },
        { $set: { role: 'member' } },
        { upsert: true },
      );
      const own = ids.userId;
      ids.userId = role === 'member' ? owner.id : target.id;
      const before = await snapshot();
      try {
        for (const route of ROUTES.filter((r) => !r[3].includes(role))) {
          const res = await call(route, a, user);
          assert.equal(res.status, 403, `${role} ${label(route)} → ${res.status}`);
        }
      } finally {
        ids.userId = own;
      }
      assert.equal(await snapshot(), before);
    });
  }

  test('admin tidak bisa menaikkan hak akses atau menyentuh Owner', async () => {
    await Membership.updateOne(
      { workspaceId: a, userId: target.id },
      { $set: { role: 'member' } },
      { upsert: true },
    );
    const ownerInvite = await asOwner('post', '/invitations',
      { email: 'calon-admin@contoh.test', role: 'admin' }).expect(201);
    const before = await snapshot();
    const path = (p) => `${BASE}/${a}${p}`;

    const attempts = [
      ['patch', `/members/${target.id}`, { role: 'admin' }],
      ['patch', `/members/${admin.id}`, { role: 'owner' }],
      ['patch', `/members/${owner.id}`, { role: 'member' }],
      ['delete', `/members/${owner.id}`],
      ['post', '/invitations', { email: 'admin-baru@contoh.test', role: 'admin' }],
      ['delete', `/invitations/${ownerInvite.body.invitation.id}`],
    ];
    for (const [method, p, body] of attempts) {
      const res = await send(method, path(p), admin, body);
      assert.equal(res.status, 403, `admin ${method.toUpperCase()} ${p} → ${res.status}`);
    }

    assert.equal(await snapshot(), before);
    assert.equal(await roleOf(owner), 'owner');
    assert.equal(await roleOf(admin), 'admin');
    assert.equal(await roleOf(target), 'member');
  });

  test('member tidak bisa mengubah role siapa pun, termasuk dirinya', async () => {
    const before = await snapshot();
    for (const userId of [member.id, owner.id, admin.id]) {
      const res = await send('patch', `${BASE}/${a}/members/${userId}`, member, { role: 'owner' });
      assert.equal(res.status, 403);
    }
    assert.equal(await snapshot(), before);
    assert.equal(await roleOf(member), 'member');
  });

  test('role diturunkan: akses langsung ikut berubah tanpa login ulang', async () => {
    await Membership.updateOne({ workspaceId: a, userId: target.id }, { $set: { role: 'admin' } }, { upsert: true });
    // Sesi yang sama dipakai sepanjang test: role dibaca ulang setiap permintaan.
    const session = target;
    await send('post', `${BASE}/${a}/stages`, session, { name: unique('Admin'), type: 'open' }).expect(201);

    await asOwner('patch', `/members/${target.id}`, { role: 'member' }).expect(204);
    await send('post', `${BASE}/${a}/stages`, session, { name: unique('Member'), type: 'open' }).expect(403);
    await send('post', `${BASE}/${a}/prospects`, session, { name: unique('Tetap boleh') }).expect(201);

    await asOwner('delete', `/members/${target.id}`).expect(204);
    await send('get', `${BASE}/${a}/prospects`, session).expect(404);
  });

  test('ID milik workspace lain tidak bisa dipakai lewat workspace sendiri', async () => {
    const before = await snapshot();
    const foreign = ROUTES.filter(([, path]) => path.includes(':') && path !== '/stages/order');
    for (const route of foreign) {
      const res = await call(route, b, other);
      assert.equal(res.status, 404, `${label(route)} → ${res.status} ${res.body.error?.code}`);
    }
    const order = await call(ROUTES.find((r) => r[1] === '/stages/order'), b, other);
    assert.ok(order.status >= 400 && order.status < 500);
    assert.equal(await snapshot(), before);
  });
});
