
import assert from 'node:assert/strict';
import {
  after,
  before,
  beforeEach,
  describe,
  test,
} from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
} from '../dist/db/mongoose.js';
import { Session } from '../dist/models/session.js';
import { User } from '../dist/models/user.js';

const uri =
  process.env.MONGODB_TEST_URI ??
  'mongodb://127.0.0.1:27017/bizzlab_test';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: uri,
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});

const logger = pino({ level: 'silent' });

const build = (overrides = {}) =>
  createApp({
    env: {
      ...env,
      AUTH_RATE_LIMIT_MAX: 100,
      ...overrides,
    },
    logger,
    isReady: async () => true,
  });

const account = {
  name: 'Budi',
  email: 'budi@example.com',
  password: 'kata-sandi-panjang-1',
};

const credentials = {
  email: account.email,
  password: account.password,
};

const BASE = '/api/v1/auth';

const post = (app, path, body, cookie) => {
  const req = request(app)
    .post(BASE + path)
    .set('X-CSRF-Protection', '1');

  if (cookie) req.set('Cookie', cookie);

  return req.send(body);
};

const me = (app, cookie) =>
  request(app)
    .get(`${BASE}/me`)
    .set('Cookie', cookie ?? '');

const cookiesOf = (res) =>
  (res.headers['set-cookie'] ?? [])
    .map((c) => c.split(';')[0])
    .join('; ');

const only = (cookie, name) =>
  cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`));

async function login(app) {
  await post(app, '/register', account).expect(202);

  return cookiesOf(
    await post(app, '/login', credentials).expect(200),
  );
}

describe('authentication', () => {
  before(async () => {
    await connectDatabase(env, logger);

    // Pengaman: jangan pernah menghapus database selain database test.
    assert.match(
      mongoose.connection.name,
      /_test$/,
      'nama database test harus berakhiran _test',
    );

    await mongoose.connection.dropDatabase();

    await Promise.all([
      User.init(),
      Session.init(),
    ]);

    await Promise.all([
      User.createIndexes(),
      Session.createIndexes(),
    ]);
  });

  beforeEach(() =>
    Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
    ]),
  );

  after(disconnectDatabase);

  test('register menyimpan hash argon2id, bukan password', async () => {
    const res = await post(build(), '/register', account)
      .expect(202);

    assert.equal(res.headers['set-cookie'], undefined);

    const user = await User.findOne({
      email: account.email,
    })
      .select('+passwordHash')
      .lean();

    assert.match(user.passwordHash, /^\$argon2id\$/);
    assert.ok(!JSON.stringify(user).includes(account.password));
  });

  test('register email yang sama memberi respons identik tanpa mengubah akun', async () => {
    const app = build();

    const first = await post(app, '/register', account)
      .expect(202);

    const second = await post(app, '/register', {
      ...account,
      email: 'BUDI@example.com',
      password: 'password-penyerang-123',
    }).expect(202);

    assert.deepEqual(second.body, first.body);
    assert.equal(await User.countDocuments(), 1);

    await post(app, '/login', credentials).expect(200);
  });

  test('register menolak input tidak valid dan field tambahan', async () => {
    const app = build();

    for (const body of [
      { ...account, password: 'pendek' },
      { ...account, email: 'bukan-email' },
      { ...account, role: 'Owner' },
      {},
    ]) {
      const res = await post(app, '/register', body)
        .expect(400);

      assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    }

    assert.equal(await User.countDocuments(), 0);
  });

  test('login memberi cookie HttpOnly tanpa membocorkan hash atau token', async () => {
    const app = build();

    await post(app, '/register', account).expect(202);

    const res = await post(app, '/login', credentials)
      .expect(200);

    assert.deepEqual(
      Object.keys(res.body.user).sort(),
      ['createdAt', 'email', 'id', 'name'],
    );

    const cookies = res.headers['set-cookie'];

    assert.equal(cookies.length, 2);

    for (const c of cookies) {
      assert.match(c, /HttpOnly.*SameSite=Lax/);
    }

    assert.match(
      cookies.find((c) => c.startsWith('bl_refresh=')),
      /Path=\/api\/v1\/auth/,
    );
  });

  test('cookie memakai atribut Secure di production', async () => {
    const app = build({ NODE_ENV: 'production' });

    await post(app, '/register', account).expect(202);

    const res = await post(app, '/login', credentials)
      .expect(200);

    for (const c of res.headers['set-cookie']) {
      assert.match(c, /; Secure/);
    }
  });

  test('login gagal tidak membedakan email tak dikenal dan password salah', async () => {
    const app = build();

    await post(app, '/register', account).expect(202);

    const wrong = await post(app, '/login', {
      ...credentials,
      password: 'salah',
    }).expect(401);

    const unknown = await post(app, '/login', {
      ...credentials,
      email: 'x@example.com',
    }).expect(401);

    const strip = ({ error: { requestId, ...rest } }) => rest;

    assert.deepEqual(
      strip(wrong.body),
      strip(unknown.body),
    );
  });

  test('login menolak operator injection', async () => {
    await post(
      build(),
      '/login',
      {
        email: { $ne: null },
        password: 'x',
      },
    ).expect(400);
  });

  test('protected route: tanpa, palsu, valid, dan kedaluwarsa', async () => {
    const app = build();

    await me(app).expect(401);
    await me(app, 'bl_access=palsu').expect(401);

    const cookie = await login(app);

    const res = await me(app, cookie).expect(200);

    assert.equal(res.body.user.email, account.email);
    assert.equal(res.body.user.passwordHash, undefined);

    // Refresh token tidak boleh dipakai sebagai access token.
    await me(
      app,
      only(cookie, 'bl_refresh')
        .replace('bl_refresh', 'bl_access'),
    ).expect(401);

    await Session.updateMany(
      {},
      { accessExpiresAt: new Date(0) },
    );

    await me(app, cookie).expect(401);
  });

  test('refresh merotasi token dan mematikan access token lama', async () => {
    const app = build();
    const first = await login(app);

    const res = await post(
      app,
      '/refresh',
      undefined,
      first,
    ).expect(204);

    const second = cookiesOf(res);

    assert.notEqual(
      only(second, 'bl_refresh'),
      only(first, 'bl_refresh'),
    );

    await me(app, first).expect(401);
    await me(app, second).expect(200);
  });

  test('pemakaian ulang refresh token mencabut seluruh sesi', async () => {
    const app = build();

    const first = await login(app);

    const second = cookiesOf(
      await post(app, '/refresh', undefined, first)
        .expect(204),
    );

    await post(app, '/refresh', undefined, first)
      .expect(401);

    await me(app, second).expect(401);

    await post(app, '/refresh', undefined, second)
      .expect(401);

    assert.equal(await Session.countDocuments(), 0);
  });

  test('refresh ditolak setelah sesi melewati batas umur absolut', async () => {
    const app = build();
    const cookie = await login(app);

    await Session.updateMany(
      {},
      { expiresAt: new Date(0) },
    );

    await post(app, '/refresh', undefined, cookie)
      .expect(401);

    await me(app, cookie).expect(401);
  });

  test('logout mencabut sesi di server dan idempoten', async () => {
    const app = build();
    const cookie = await login(app);

    const res = await post(
      app,
      '/logout',
      undefined,
      cookie,
    ).expect(204);

    assert.equal(res.headers['set-cookie'].length, 2);

    // Cookie lama yang disalin tetap tidak bisa dipakai.
    await me(app, cookie).expect(401);

    await post(app, '/refresh', undefined, cookie)
      .expect(401);

    await post(app, '/logout', undefined, cookie)
      .expect(204);
  });

  test('CSRF: tanpa header atau origin asing ditolak', async () => {
    const app = build();
    const cookie = await login(app);

    await request(app)
      .post(`${BASE}/logout`)
      .set('Cookie', cookie)
      .expect(403);

    await post(app, '/logout', undefined, cookie)
      .set('Origin', 'https://evil.example')
      .expect(403);

    await me(app, cookie).expect(200);

    await post(app, '/logout', undefined, cookie)
      .set('Origin', 'http://localhost:5173')
      .expect(204);
  });

  test('rate limit login', async () => {
    const app = build({ AUTH_RATE_LIMIT_MAX: 2 });

    const attempt = () =>
      post(app, '/login', {
        email: 'x@example.com',
        password: 'salah',
      });

    await attempt().expect(401);
    await attempt().expect(401);

    const res = await attempt().expect(429);

    assert.equal(res.body.error.code, 'RATE_LIMITED');
  });
});
