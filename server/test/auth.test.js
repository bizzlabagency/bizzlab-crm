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
import { AuthToken } from '../dist/models/auth-token.js';
import { Session } from '../dist/models/session.js';
import { User } from '../dist/models/user.js';
import { createResendMailer } from '../dist/services/mailer.js';

const uri =
  process.env.MONGODB_TEST_URI ??
  'mongodb://127.0.0.1:27017/bizzlab_test';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: uri,
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});

const logger = pino({ level: 'silent' });

const buildWithMailer = (overrides = {}) => {
  const sent = [];
  const mailer = {
    async send(message) {
      sent.push(message);
    },
  };
  const app = createApp({
    env: {
      ...env,
      AUTH_RATE_LIMIT_MAX: 100,
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 60,
      ...overrides,
    },
    logger,
    isReady: async () => true,
    mailer,
  });
  return { app, sent, mailer };
};

const build = (overrides = {}) => buildWithMailer(overrides).app;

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

const extractToken = (text, path) => {
  const escaped = path.replaceAll('/', '\\/');
  const match = text.match(new RegExp(`${escaped}#token=([^\\s"']+)`));
  assert.ok(match?.[1], `token untuk ${path} harus ada di email`);
  return match[1];
};

async function registerAndVerify(app, sent, acc = account) {
  const beforeCount = sent.length;
  await post(app, '/register', acc).expect(202);
  assert.equal(sent.length, beforeCount + 1);
  const token = extractToken(sent.at(-1).text, '/verify-email');
  await post(app, '/verify-email', { token }).expect(200);
  return token;
}

async function login(app, sent) {
  await registerAndVerify(app, sent);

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
      AuthToken.init(),
      Session.init(),
    ]);

    await Promise.all([
      User.createIndexes(),
      AuthToken.createIndexes(),
      Session.createIndexes(),
    ]);
  });

  beforeEach(() =>
    Promise.all([
      User.deleteMany({}),
      AuthToken.deleteMany({}),
      Session.deleteMany({}),
    ]),
  );

  after(disconnectDatabase);

  test('register menyimpan hash argon2id, email belum terverifikasi, dan kirim email verifikasi', async () => {
    const { app, sent } = buildWithMailer();

    const res = await post(app, '/register', account)
      .expect(202);

    assert.equal(res.headers['set-cookie'], undefined);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, account.email);
    assert.match(sent[0].text, /\/verify-email#token=/);

    const user = await User.findOne({
      email: account.email,
    })
      .select('+passwordHash')
      .lean();

    assert.match(user.passwordHash, /^\$argon2id\$/);
    assert.equal(user.emailVerifiedAt, null);
    assert.ok(!JSON.stringify(user).includes(account.password));

    // Token verifikasi tidak pernah disimpan dalam bentuk asli di database.
    const token = extractToken(sent[0].text, '/verify-email');
    const storedToken = await AuthToken.findOne().lean();
    assert.ok(storedToken);
    assert.ok(!JSON.stringify(storedToken).includes(token));
  });

  test('login ditolak (403 EMAIL_NOT_VERIFIED) sebelum verifikasi email, dan berhasil sesudah verifikasi', async () => {
    const { app, sent } = buildWithMailer();

    await post(app, '/register', account).expect(202);

    // Password salah tetap 401 (tidak membocorkan status verifikasi).
    const wrong = await post(app, '/login', {
      ...credentials,
      password: 'password-salah-banget',
    }).expect(401);
    assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');

    // Password benar tapi belum verifikasi -> 403 EMAIL_NOT_VERIFIED.
    const unverified = await post(app, '/login', credentials).expect(403);
    assert.equal(unverified.body.error.code, 'EMAIL_NOT_VERIFIED');
    assert.equal(unverified.headers['set-cookie'], undefined);

    // Verifikasi token via POST.
    const token = extractToken(sent[0].text, '/verify-email');
    await post(app, '/verify-email', { token }).expect(200);

    // Token hanya bisa dipakai satu kali.
    const reused = await post(app, '/verify-email', { token }).expect(400);
    assert.equal(reused.body.error.code, 'VERIFICATION_TOKEN_INVALID');

    // Login berhasil setelah verifikasi.
    const res = await post(app, '/login', credentials).expect(200);
    assert.ok(res.body.user.emailVerifiedAt);
  });

  test('register ulang email terverifikasi memberi respons identik tanpa mengubah akun', async () => {
    const { app, sent } = buildWithMailer();

    await registerAndVerify(app, sent);
    const countAfterVerify = sent.length;

    const second = await post(app, '/register', {
      ...account,
      email: 'BUDI@example.com',
      password: 'password-penyerang-123',
    }).expect(202);

    assert.equal(sent.length, countAfterVerify);
    assert.equal(await User.countDocuments(), 1);
    assert.ok(second.body.message);

    await post(app, '/login', credentials).expect(200);
  });

  test('anti-pre-hijacking: register ulang dalam grace period TIDAK menimpa password, dan hanya boleh diambil ulang setelah lewat 24 jam + token kedaluwarsa', async () => {
    const { app, sent } = buildWithMailer({
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 60,
      UNVERIFIED_RECLAIM_HOURS: 24,
    });

    // Korban mendaftar pertama kali.
    await post(app, '/register', account).expect(202);
    assert.equal(sent.length, 1);
    const victimToken = extractToken(sent[0].text, '/verify-email');

    // Penyerang mencoba menimpa akun yang belum diverifikasi dalam jendela cooldown/grace period.
    await post(app, '/register', {
      ...account,
      name: 'Penyerang',
      password: 'password-penyerang-1234',
    }).expect(202);
    assert.equal(sent.length, 1);

    // Korban mengklik token verifikasi miliknya -> akun tetap memakai password korban, BUKAN penyerang!
    await post(app, '/verify-email', { token: victimToken }).expect(200);
    await post(app, '/login', {
      email: account.email,
      password: 'password-penyerang-1234',
    }).expect(401);
    await post(app, '/login', credentials).expect(200);
  });

  test('anti-squatting aman: akun belum terverifikasi yang sudah >24 jam dan tokennya kedaluwarsa boleh diambil ulang dengan invalidasi token lama', async () => {
    const { app, sent } = buildWithMailer({
      UNVERIFIED_RECLAIM_HOURS: 24,
    });

    await post(app, '/register', {
      ...account,
      password: 'password-iseng-orang-lain',
    }).expect(202);

    const oldToken = extractToken(sent[0].text, '/verify-email');

    // Simulasikan akun sudah tua (>24 jam) dan token verifikasi lama sudah kedaluwarsa.
    const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
    await User.collection.updateOne(
      { email: account.email },
      { $set: { createdAt: oldDate, updatedAt: oldDate } },
    );
    await AuthToken.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    await post(app, '/register', account).expect(202);
    assert.equal(sent.length, 2);
    assert.equal(await User.countDocuments(), 1);

    const newToken = extractToken(sent[1].text, '/verify-email');
    // Token lama tetap ditolak (kedaluwarsa + credentialVersion sudah naik).
    await post(app, '/verify-email', { token: oldToken }).expect(400);
    await post(app, '/verify-email', { token: newToken }).expect(200);

    // Password pemilik asli bisa login.
    await post(app, '/login', credentials).expect(200);
  });

  test('resend-verification menghormati cooldown dan respons identik untuk email tak dikenal / sudah terverifikasi', async () => {
    const { app, sent } = buildWithMailer({
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 60,
    });

    await post(app, '/register', account).expect(202);
    assert.equal(sent.length, 1);

    // Dalam cooldown -> tidak mengirim email kedua, tapi respons tetap 202.
    const withinCooldown = await post(app, '/resend-verification', {
      email: account.email,
    }).expect(202);
    assert.equal(sent.length, 1);

    // Email tak dikenal -> respons identik, tidak mengirim email.
    const unknown = await post(app, '/resend-verification', {
      email: 'tidak-ada@example.com',
    }).expect(202);
    assert.deepEqual(unknown.body, withinCooldown.body);
    assert.equal(sent.length, 1);

    // Mundurkan createdAt token agar melewati cooldown (timestamps immutable di Mongoose).
    await AuthToken.collection.updateMany(
      {},
      { $set: { createdAt: new Date(Date.now() - 120_000) } },
    );

    await post(app, '/resend-verification', {
      email: account.email,
    }).expect(202);
    assert.equal(sent.length, 2);

    // Verifikasi dengan token terbaru.
    const latestToken = extractToken(sent[1].text, '/verify-email');
    await post(app, '/verify-email', { token: latestToken }).expect(200);

    // Sudah terverifikasi -> resend tidak mengirim email lagi.
    await post(app, '/resend-verification', {
      email: account.email,
    }).expect(202);
    assert.equal(sent.length, 2);
  });

  test('forgot-password dan reset-password memperbarui password dan mencabut seluruh sesi aktif', async () => {
    const { app, sent } = buildWithMailer({
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 0,
    });

    await registerAndVerify(app, sent);

    // Buat 2 sesi aktif (mis. desktop & mobile).
    const sessionA = cookiesOf(await post(app, '/login', credentials).expect(200));
    const sessionB = cookiesOf(await post(app, '/login', credentials).expect(200));
    await me(app, sessionA).expect(200);
    await me(app, sessionB).expect(200);

    // Forgot password untuk email tak dikenal tetap 202 identik.
    const unknown = await post(app, '/forgot-password', {
      email: 'ghost@example.com',
    }).expect(202);

    const known = await post(app, '/forgot-password', {
      email: account.email,
    }).expect(202);
    assert.deepEqual(unknown.body, known.body);

    const resetToken = extractToken(sent.at(-1).text, '/reset-password');

    // Token reset password tidak boleh dipakai di endpoint verify-email.
    await post(app, '/verify-email', { token: resetToken }).expect(400);

    const newPassword = 'kata-sandi-baru-super-aman-2';
    await post(app, '/reset-password', {
      token: resetToken,
      password: newPassword,
    }).expect(200);

    // Token reset hanya bisa dipakai sekali.
    await post(app, '/reset-password', {
      token: resetToken,
      password: 'kata-sandi-baru-lain-3',
    }).expect(400);

    // Semua sesi lama dicabut.
    await me(app, sessionA).expect(401);
    await me(app, sessionB).expect(401);
    assert.equal(await Session.countDocuments(), 0);

    // Password lama ditolak, password baru diterima.
    await post(app, '/login', credentials).expect(401);
    await post(app, '/login', {
      email: account.email,
      password: newPassword,
    }).expect(200);
  });

  test('reset-password sekaligus memverifikasi email akun yang sebelumnya belum terverifikasi', async () => {
    const { app, sent } = buildWithMailer({
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 0,
    });

    await post(app, '/register', account).expect(202);
    await post(app, '/forgot-password', { email: account.email }).expect(202);

    const resetToken = extractToken(sent.at(-1).text, '/reset-password');
    const newPassword = 'kata-sandi-baru-terverifikasi-1';

    await post(app, '/reset-password', {
      token: resetToken,
      password: newPassword,
    }).expect(200);

    await post(app, '/login', {
      email: account.email,
      password: newPassword,
    }).expect(200);
  });

  test('token verifikasi & reset yang kedaluwarsa ditolak', async () => {
    const { app, sent } = buildWithMailer({
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 0,
    });

    await post(app, '/register', account).expect(202);
    const verifyToken = extractToken(sent.at(-1).text, '/verify-email');
    await AuthToken.updateMany({}, { $set: { expiresAt: new Date(0) } });
    await post(app, '/verify-email', { token: verifyToken }).expect(400);

    await post(app, '/forgot-password', { email: account.email }).expect(202);
    const resetToken = extractToken(sent.at(-1).text, '/reset-password');
    await AuthToken.updateMany({}, { $set: { expiresAt: new Date(0) } });
    await post(app, '/reset-password', {
      token: resetToken,
      password: 'kata-sandi-baru-kedaluwarsa',
    }).expect(400);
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
    const { app, sent } = buildWithMailer();

    await registerAndVerify(app, sent);

    const res = await post(app, '/login', credentials)
      .expect(200);

    assert.deepEqual(
      Object.keys(res.body.user).sort(),
      ['createdAt', 'email', 'emailVerifiedAt', 'id', 'name', 'plan', 'planExpiresAt', 'theme'],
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

  test('cookie memakai atribut Secure di production atau saat APP_PUBLIC_URL HTTPS', async () => {
    const { app, sent } = buildWithMailer({ NODE_ENV: 'production' });

    await registerAndVerify(app, sent);

    const res = await post(app, '/login', credentials)
      .expect(200);

    for (const c of res.headers['set-cookie']) {
      assert.match(c, /; Secure/);
    }

    const { app: httpsStaging } = buildWithMailer({
      NODE_ENV: 'test',
      APP_PUBLIC_URL: 'https://staging.bizzlabcrm.com',
    });
    const stagingRes = await post(httpsStaging, '/login', credentials).expect(200);
    for (const c of stagingRes.headers['set-cookie']) {
      assert.match(c, /; Secure/);
    }
  });

  test('login gagal tidak membedakan email tak dikenal dan password salah', async () => {
    const { app, sent } = buildWithMailer();

    await registerAndVerify(app, sent);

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
    const { app, sent } = buildWithMailer();

    await me(app).expect(401);
    await me(app, 'bl_access=palsu').expect(401);

    const cookie = await login(app, sent);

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
    const { app, sent } = buildWithMailer();
    const first = await login(app, sent);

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
    const { app, sent } = buildWithMailer();

    const first = await login(app, sent);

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
    const { app, sent } = buildWithMailer();
    const cookie = await login(app, sent);

    await Session.updateMany(
      {},
      { expiresAt: new Date(0) },
    );

    await post(app, '/refresh', undefined, cookie)
      .expect(401);

    await me(app, cookie).expect(401);
  });

  test('logout mencabut sesi di server dan idempoten', async () => {
    const { app, sent } = buildWithMailer();
    const cookie = await login(app, sent);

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
    const { app, sent } = buildWithMailer();
    const cookie = await login(app, sent);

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

  test('change-password memiliki rate limit, membatalkan reset token lama, dan mengirim email notifikasi', async () => {
    const { app, sent } = buildWithMailer({
      AUTH_RATE_LIMIT_MAX: 2,
      RESEND_VERIFICATION_COOLDOWN_SECONDS: 0,
    });

    const cookie = await login(app, sent);

    // Minta token reset password sebelum user mengganti password.
    await post(app, '/forgot-password', { email: account.email }).expect(202);
    const pendingResetToken = extractToken(sent.at(-1).text, '/reset-password');

    // Ganti password melalui change-password -> token reset lama harus ikut batal & email notifikasi terkirim.
    const sentBefore = sent.length;
    const changed = await post(
      app,
      '/change-password',
      {
        currentPassword: account.password,
        newPassword: 'kata-sandi-baru-aman-999',
      },
      cookie,
    ).expect(200);
    const freshCookie = cookiesOf(changed);

    assert.equal(sent.length, sentBefore + 1);
    assert.match(sent.at(-1).subject, /diubah/i);

    await post(app, '/reset-password', {
      token: pendingResetToken,
      password: 'password-ambil-alih-123',
    }).expect(400);

    // Percobaan ke-2 diizinkan (gagal 401), percobaan ke-3 terkena rate limit 429.
    await post(
      app,
      '/change-password',
      {
        currentPassword: 'password-salah-banget',
        newPassword: 'kata-sandi-baru-aman-888',
      },
      freshCookie,
    ).expect(401);

    const limited = await post(
      app,
      '/change-password',
      {
        currentPassword: 'password-salah-banget',
        newPassword: 'kata-sandi-baru-aman-777',
      },
      freshCookie,
    ).expect(429);
    assert.equal(limited.body.error.code, 'RATE_LIMITED');
  });

  test('env validasi menolak MAIL_PROVIDER=resend tanpa RESEND_API_KEY', () => {
    assert.throws(
      () =>
        loadEnv({
          NODE_ENV: 'test',
          MONGODB_URI: uri,
          SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
          MAIL_PROVIDER: 'resend',
        }),
      /RESEND_API_KEY/,
    );

    const parsed = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URI: uri,
      SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
      CORS_ORIGINS: 'https://bizzlabcrm.com/',
    });
    assert.equal(parsed.APP_PUBLIC_URL, 'https://bizzlabcrm.com');
  });

  test('ResendMailer mengirim payload yang benar ke Resend API', async () => {
    const calls = [];
    const mailer = createResendMailer({
      apiKey: 're_test_key',
      from: 'BizzLab CRM <no-reply@mail.bizzlabcrm.com>',
      logger,
      fetchFn: async (url, init) => {
        calls.push({ url, init });
        return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
      },
    });

    await mailer.send({
      to: 'user@example.com',
      subject: 'Uji Coba',
      html: '<p>Halo</p>',
      text: 'Halo',
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].init.headers.Authorization, 'Bearer re_test_key');
    const payload = JSON.parse(calls[0].init.body);
    assert.deepEqual(payload.to, ['user@example.com']);
    assert.equal(payload.subject, 'Uji Coba');
  });
});
