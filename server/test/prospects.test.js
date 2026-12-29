import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Membership } from '../dist/models/membership.js';
import { Prospect } from '../dist/models/prospect.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_prospects_test',
  SESSION_SECRET: 'test-only-secret-0123456789-abcdefghij',
});
const logger = pino({ level: 'silent' });
const app = createApp({
  env: { ...env, AUTH_RATE_LIMIT_MAX: 100, RATE_LIMIT_MAX: 10_000 },
  logger,
  isReady: async () => true,
});
const BASE = '/api/v1/workspaces';
const models = [User, Session, Workspace, Membership, Stage, Prospect, AuditLog];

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

describe('prospek', () => {
  let owner, admin, member, outsider, workspaceId, base, url, stages;

  const create = async (body = {}, user = owner) =>
    (await send('post', url, user, { name: 'Budi', ...body }).expect(201)).body.prospect;
  const list = async (query = '') => (await send('get', `${url}${query}`, owner).expect(200)).body;
  const logs = (action) => AuditLog.find({ workspaceId, action }).lean();

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@contoh.test');
    admin = await login('admin@contoh.test');
    member = await login('member@contoh.test');
    outsider = await login('luar@contoh.test');
  });

  beforeEach(async () => {
    for (const model of [Workspace, Membership, Stage, Prospect, AuditLog]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    url = `${base}/prospects`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: member.id, role: 'member' },
    ]);
    stages = (await send('get', `${base}/stages`, owner).expect(200)).body.stages;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('nilai default, dan member melihat prospek milik orang lain', async () => {
    const p = await create();
    assert.equal(p.stageId, stages[0].id);
    assert.equal(p.ownerId, owner.id);
    assert.deepEqual([p.value, p.currency, p.version], [0, 'IDR', 0]);
    const res = await send('get', `${url}/${p.id}`, member).expect(200);
    assert.equal(res.body.prospect.name, 'Budi');
    const [log] = await logs('prospect.created');
    assert.equal(log.actorId.toString(), owner.id);
  });

  test('input tidak valid ditolak', async () => {
    for (const body of [
      {}, { name: '' }, { name: 'A', value: -1 }, { name: 'A', value: 1.5 },
      { name: 'A', email: 'salah' }, { name: 'A', createdBy: member.id },
      { name: 'A', workspaceId }, { name: 'A', deletedAt: null }, { name: { $ne: null } },
    ]) {
      await send('post', url, owner, body).expect(400);
    }
    await send('get', `${url}?limit=101`, owner).expect(400);
    assert.equal(await Prospect.countDocuments(), 0);
  });

  test('member mengubah; hanya field berubah diaudit; versi lama ditolak', async () => {
    const p = await create({ value: 5_000_000 });
    const patch = { version: 0, value: 10_000_000, stageId: stages[1].id, name: 'Budi' };
    const res = await send('patch', `${url}/${p.id}`, member, patch).expect(200);
    assert.equal(res.body.prospect.version, 1);

    const [log] = await logs('prospect.updated');
    assert.equal(log.actorId.toString(), member.id);
    assert.deepEqual(log.changes, {
      value: { before: 5_000_000, after: 10_000_000 },
      stageId: { before: stages[0].id, after: stages[1].id },
    });

    const stale = await send('patch', `${url}/${p.id}`, owner, { version: 0, value: 1 }).expect(409);
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');
    await send('patch', `${url}/${p.id}`, owner, { version: 1, value: 10_000_000 }).expect(200);
    assert.equal((await logs('prospect.updated')).length, 1);
  });

  test('dua perubahan bersamaan: satu berhasil, satu konflik', async () => {
    const p = await create();
    const results = await Promise.all(
      [owner, admin].map((u, i) => send('patch', `${url}/${p.id}`, u, { version: 0, value: i + 1 })),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  });

  test('penanggung jawab harus anggota; yang sudah keluar boleh tetap', async () => {
    await send('post', url, owner, { name: 'A', ownerId: outsider.id }).expect(400);
    const p = await create({ ownerId: member.id });
    await Membership.deleteOne({ workspaceId, userId: member.id });
    await send('patch', `${url}/${p.id}`, owner, { version: 0, ownerId: member.id, value: 5 }).expect(200);
    await send('patch', `${url}/${p.id}`, owner, { version: 1, ownerId: null }).expect(200);
    await send('patch', `${url}/${p.id}`, owner, { version: 2, ownerId: member.id }).expect(400);
    await send('get', url, member).expect(404);
  });

  test('hapus: member ditolak, soft delete dan diaudit', async () => {
    const p = await create();
    await send('delete', `${url}/${p.id}`, member).expect(403);
    await send('delete', `${url}/${p.id}`, admin).expect(204);
    await send('get', `${url}/${p.id}`, owner).expect(404);
    await send('delete', `${url}/${p.id}`, owner).expect(404);
    assert.equal((await list()).total, 0);
    assert.ok((await Prospect.findById(p.id)).deletedAt);
    assert.equal((await logs('prospect.deleted')).length, 1);
  });

  test('search, filter, dan pagination; karakter regex diperlakukan biasa', async () => {
    await create({ name: 'Andi (A)', company: 'Kopi Senja' });
    await create({ name: 'Sari', stageId: stages[2].id, ownerId: member.id });
    await create({ name: 'Tono', email: 'tono@senja.test' });

    assert.equal((await list('?q=senja')).total, 2);
    assert.equal((await list('?q=(a)')).total, 1);
    assert.equal((await list('?q=.*')).total, 0);
    assert.equal((await list(`?stageId=${stages[2].id}`)).prospects[0].name, 'Sari');
    assert.equal((await list(`?ownerId=${member.id}&q=sa`)).total, 1);

    const page = await list('?limit=2&page=2');
    assert.deepEqual([page.total, page.prospects.length], [3, 1]);
  });

  test('sorting: nama, nilai, dan follow-up dengan yang kosong di akhir', async () => {
    await create({ name: 'budi', value: 5, nextFollowUpAt: '2027-02-01T00:00:00.000Z' });
    await create({ name: 'Citra', value: 9 });
    await create({ name: 'Andi', value: 1, nextFollowUpAt: '2027-01-01T00:00:00.000Z' });

    const names = async (query) => (await list(query)).prospects.map((p) => p.name);
    assert.deepEqual(await names('?sort=name'), ['Andi', 'budi', 'Citra']);
    assert.deepEqual(await names('?sort=value'), ['Citra', 'budi', 'Andi']);
    assert.deepEqual(await names('?sort=followup'), ['Andi', 'budi', 'Citra']);
    assert.deepEqual(await names('?sort=followup&limit=1&page=3'), ['Citra']);
    await send('get', `${url}?sort=email`, owner).expect(400);
  });

  test('riwayat aktivitas: perubahan, perpindahan karena tahap dihapus, isolasi', async () => {
    const p = await create({ stageId: stages[0].id });
    await send('patch', `${url}/${p.id}`, owner, { version: p.version, value: 500 }).expect(200);
    await send('delete', `${BASE}/${workspaceId}/stages/${stages[0].id}?moveTo=${stages[1].id}`, owner).expect(204);

    const path = `${url}/${p.id}/activities`;
    const { activities } = (await send('get', path, member).expect(200)).body;
    assert.deepEqual(
      activities.map((a) => a.action),
      ['prospect.stage_removed', 'prospect.updated', 'prospect.created'],
    );
    assert.deepEqual(activities[0].changes, [
      { field: 'stageId', before: stages[0].name, after: stages[1].name },
    ]);
    assert.deepEqual(activities[1].changes, [{ field: 'value', before: 0, after: 500 }]);
    await send('get', path, outsider).expect(404);
  });

  test('riwayat: nama tahap tetap seperti saat kejadian setelah rename', async () => {
    const p = await create({ stageId: stages[0].id });
    await send('patch', `${url}/${p.id}`, owner, { version: 0, stageId: stages[1].id }).expect(200);
    await send('patch', `${base}/stages/${stages[1].id}`, owner, { name: 'Nama Baru' }).expect(200);

    const { activities } = (await send('get', `${url}/${p.id}/activities`, owner).expect(200)).body;
    assert.deepEqual(activities[0].changes, [
      { field: 'stageId', before: stages[0].name, after: stages[1].name },
    ]);
  });

  test('riwayat: pagination, validasi query, dan isolasi lintas workspace', async () => {
    const p = await create();
    await send('patch', `${url}/${p.id}`, owner, { version: 0, value: 1 }).expect(200);
    await send('patch', `${url}/${p.id}`, owner, { version: 1, value: 2 }).expect(200);

    const path = `${url}/${p.id}/activities`;
    const second = (await send('get', `${path}?limit=2&page=2`, owner).expect(200)).body;
    assert.deepEqual([second.total, second.activities.length], [3, 1]);
    assert.equal(second.activities[0].action, 'prospect.created');
    await send('get', `${path}?limit=51`, owner).expect(400);
    await send('get', `${path}?workspaceId=${workspaceId}`, owner).expect(400);

    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    await send('get', `${BASE}/${other.id}/prospects/${p.id}/activities`, outsider).expect(404);
  });

  test('isolasi lintas workspace', async () => {
    const mine = await create();
    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    const otherUrl = `${BASE}/${other.id}/prospects`;
    const foreignStage = (await send('get', `${BASE}/${other.id}/stages`, outsider)).body.stages[0].id;

    await send('get', url, outsider).expect(404);
    await send('post', url, outsider, { name: 'X' }).expect(404);
    for (const method of ['get', 'delete']) {
      await send(method, `${url}/${mine.id}`, outsider).expect(404);
      await send(method, `${otherUrl}/${mine.id}`, outsider).expect(404);
    }
    await send('patch', `${otherUrl}/${mine.id}`, outsider, { version: 0, value: 1 }).expect(404);
    await send('post', url, owner, { name: 'X', stageId: foreignStage }).expect(400);
    await send('patch', `${url}/${mine.id}`, owner, { version: 0, stageId: foreignStage }).expect(400);
    assert.equal((await send('get', otherUrl, outsider).expect(200)).body.total, 0);
  });

  test('perubahan dibatalkan jika audit gagal', async (t) => {
    const p = await create();
    t.mock.method(AuditLog, 'create', async () => { throw new Error('gagal'); });
    await send('post', url, owner, { name: 'Batal' }).expect(500);
    await send('patch', `${url}/${p.id}`, owner, { version: 0, value: 9 }).expect(500);
    await send('delete', `${url}/${p.id}`, owner).expect(500);
    const all = await Prospect.find({ workspaceId }).lean();
    assert.deepEqual(all.map((x) => [x.value, x.version, x.deletedAt]), [[0, 0, null]]);
  });

  test('hapus stage: prospek aktif wajib dipindah, yang terhapus ikut otomatis', async () => {
    const p = await create();
    const stageUrl = `${base}/stages/${stages[0].id}`;
    await send('delete', stageUrl, owner).expect(409);
    await send('delete', `${url}/${p.id}`, owner).expect(204);
    await send('delete', stageUrl, owner).expect(204);
    assert.equal((await Prospect.findById(p.id)).stageId.toString(), stages[1].id);
  });
});
