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
import { diffChanges, recordAudit } from '../dist/services/audit.js';
import { backfillStages } from '../dist/services/backfill-stages.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_stages_test',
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
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerifiedAt: new Date(), plan: 'pro' } });
  const res = await send('post', '/api/v1/auth/login', null, { email, password })
    .expect(200);
  return {
    id: res.body.user.id,
    cookie: res.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '),
  };
}

describe('pipeline dan audit log', () => {
  let owner, admin, member, outsider, workspaceId, url;

  const list = async (user = owner, path = url) =>
    (await send('get', path, user).expect(200)).body.stages;
  const logs = (action, id = workspaceId) =>
    AuditLog.find({ workspaceId: id, action }).lean();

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
    // Koleksi mentah dipakai karena model AuditLog menolak delete.
    for (const model of [Workspace, Membership, Stage, Prospect, AuditLog]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio' }).expect(201);
    workspaceId = res.body.workspace.id;
    url = `${BASE}/${workspaceId}/stages`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: member.id, role: 'member' },
    ]);
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('workspace baru mendapat pipeline default dan satu audit', async () => {
    const stages = await list(member);
    assert.deepEqual(
      stages.map((s) => [s.name, s.type, s.position]),
      [
        ['New Lead', 'open', 0], ['Contacted', 'open', 1], ['Interested', 'open', 2],
        ['Meeting', 'open', 3], ['Proposal', 'open', 4], ['Won', 'won', 5], ['Lost', 'lost', 6],
      ],
    );
    const [log] = await logs('stage.defaults_initialized');
    assert.equal(log.actorId.toString(), owner.id);
  });

  test('pembuatan workspace dibatalkan jika audit gagal', async (t) => {
    t.mock.method(AuditLog, 'create', async () => { throw new Error('gagal'); });
    const counts = () => Promise.all([Workspace, Membership, Stage].map((m) => m.countDocuments()));
    const before = await counts();
    await send('post', BASE, owner, { name: 'Batal' }).expect(500);
    assert.deepEqual(await counts(), before);
  });

  test('backfill mengisi workspace lama, idempoten, tidak menyentuh yang sudah ada', async () => {
    const legacy = await Workspace.create({ name: 'Lama', slug: 'lama', createdBy: owner.id });
    const existing = await Stage.find({ workspaceId }).lean();

    assert.deepEqual(await backfillStages(logger), { initialized: 1, skipped: 1, failed: 0 });
    assert.deepEqual(await backfillStages(logger), { initialized: 0, skipped: 2, failed: 0 });
    assert.equal(await Stage.countDocuments({ workspaceId: legacy.id }), 7);
    assert.deepEqual(await Stage.find({ workspaceId }).lean(), existing);

    const entries = await logs('stage.defaults_initialized', legacy.id);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].actorId, null);
  });

  test('backfill yang gagal tidak menyisakan data dan bisa diulang', async (t) => {
    await Workspace.create({ name: 'Lama', slug: 'lama', createdBy: owner.id });
    const mock = t.mock.method(AuditLog, 'create', async () => { throw new Error('gagal'); });
    assert.equal((await backfillStages(logger)).failed, 1);
    assert.equal(await Stage.countDocuments(), 7);
    mock.mock.restore();
    assert.equal((await backfillStages(logger)).initialized, 1);
  });

  test('admin membuat dan mengganti nama; id tetap; hanya field berubah dicatat', async () => {
    const { body } = await send('post', url, admin, { name: 'Negosiasi', type: 'open' }).expect(201);
    assert.equal(body.stage.position, 7);

    const renamed = await send('patch', `${url}/${body.stage.id}`, admin, { name: 'Nego' }).expect(200);
    assert.equal(renamed.body.stage.id, body.stage.id);

    const [log] = await logs('stage.updated');
    assert.equal(log.actorId.toString(), admin.id);
    assert.deepEqual(log.changes, { name: { before: 'Negosiasi', after: 'Nego' } });

    // Tanpa perubahan tidak ada audit baru.
    await send('patch', `${url}/${body.stage.id}`, admin, { name: 'Nego' }).expect(200);
    assert.equal((await logs('stage.updated')).length, 1);
  });

  test('nama duplikat dan field tambahan ditolak', async () => {
    await send('post', url, owner, { name: '  new   LEAD ', type: 'open' }).expect(409);
    const stages = await list();
    await send('patch', `${url}/${stages[1].id}`, owner, { name: 'won' }).expect(409);
    await send('patch', `${url}/${stages[1].id}`, owner, { name: 'X', type: 'won' }).expect(400);
    await send('post', url, owner, { name: 'Y', type: 'open', actorId: member.id }).expect(400);
    await send('post', url, owner, { name: 'Y', type: 'open', workspaceId }).expect(400);
  });

  test('permintaan bersamaan dengan nama sama hanya membuat satu', async () => {
    const results = await Promise.all(
      [owner, admin].map((u) => send('post', url, u, { name: 'Sama', type: 'open' })),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal(await Stage.countDocuments({ workspaceId, name: 'Sama' }), 1);
  });

  test('member hanya bisa melihat', async () => {
    const [first] = await list(member);
    await send('post', url, member, { name: 'X', type: 'open' }).expect(403);
    await send('patch', `${url}/${first.id}`, member, { name: 'X' }).expect(403);
    await send('delete', `${url}/${first.id}`, member).expect(403);
    await send('put', `${url}/order`, member, { stageIds: [first.id] }).expect(403);
    await send('get', url, null).expect(401);
  });

  test('isolasi lintas workspace', async () => {
    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    const otherUrl = `${BASE}/${other.id}/stages`;
    const foreign = (await list(outsider, otherUrl))[0];
    const mine = (await list())[0];

    await send('get', url, outsider).expect(404);
    await send('post', url, outsider, { name: 'X', type: 'open' }).expect(404);
    await send('patch', `${url}/${foreign.id}`, owner, { name: 'X' }).expect(404);
    await send('delete', `${url}/${foreign.id}`, owner).expect(404);
    await send('delete', `${url}/${mine.id}?moveTo=${foreign.id}`, owner).expect(400);
    const ids = (await list()).map((s) => s.id);
    await send('put', `${url}/order`, owner, { stageIds: [foreign.id, ...ids.slice(1)] }).expect(409);
    assert.equal((await list(outsider, otherUrl))[0].name, 'New Lead');
  });

  test('urutan ulang menghasilkan posisi unik berurutan dan diaudit', async () => {
    const ids = (await list()).map((s) => s.id);
    const next = [...ids].reverse();
    const res = await send('put', `${url}/order`, owner, { stageIds: next }).expect(200);
    assert.deepEqual(res.body.stages.map((s) => s.id), next);
    assert.deepEqual(res.body.stages.map((s) => s.position), [0, 1, 2, 3, 4, 5, 6]);
    const [log] = await logs('stage.reordered');
    assert.deepEqual(log.changes.order, { before: ids, after: next });

    await send('put', `${url}/order`, owner, { stageIds: next.slice(1) }).expect(409);
    await send('put', `${url}/order`, owner, { stageIds: [next[0], ...next.slice(0, 6)] }).expect(409);
  });

  test('hapus stage kosong merapikan posisi; stage terakhir per tipe dilindungi', async () => {
    const stages = await list();
    await send('delete', `${url}/${stages[1].id}`, owner).expect(204);
    assert.deepEqual((await list()).map((s) => s.position), [0, 1, 2, 3, 4, 5]);
    assert.equal((await logs('stage.deleted'))[0].changes.name.before, 'Contacted');

    const res = await send('delete', `${url}/${stages[5].id}`, owner).expect(409);
    assert.equal(res.body.error.code, 'LAST_STAGE_OF_TYPE');
  });

  test('stage yang dipakai harus dipindahkan, secara atomik', async (t) => {
    const [from, to] = await list();
    const prospect = await Prospect.create({ workspaceId, stageId: from.id, name: 'P', createdBy: owner.id });
    const current = async () => (await Prospect.findById(prospect.id)).stageId.toString();

    const blocked = await send('delete', `${url}/${from.id}`, owner).expect(409);
    assert.equal(blocked.body.error.code, 'STAGE_IN_USE');
    await send('delete', `${url}/${from.id}?moveTo=${from.id}`, owner).expect(400);

    const mock = t.mock.method(AuditLog, 'create', async () => { throw new Error('gagal'); });
    await send('delete', `${url}/${from.id}?moveTo=${to.id}`, owner).expect(500);
    assert.equal(await current(), from.id);
    assert.equal(await Stage.countDocuments({ workspaceId }), 7);
    mock.mock.restore();

    await send('delete', `${url}/${from.id}?moveTo=${to.id}`, owner).expect(204);
    assert.equal(await current(), to.id);
    const [log] = await logs('stage.deleted');
    assert.deepEqual(log.metadata.movedProspectIds, [prospect.id]);
  });

  test('audit tidak bisa diubah, dihapus, atau diakses lewat API', async () => {
    const entry = await AuditLog.findOne({ workspaceId });
    await assert.rejects(AuditLog.updateOne({ _id: entry._id }, { $set: { action: 'x.y' } }), /append-only/);
    await assert.rejects(AuditLog.deleteMany({}), /append-only/);
    await assert.rejects(entry.deleteOne(), /append-only/);
    entry.set('metadata', { a: 1 });
    await assert.rejects(entry.save(), /append-only/);

    for (const method of ['get', 'patch', 'delete']) {
      await send(method, `${BASE}/${workspaceId}/audit-logs`, owner).expect(404);
    }
  });

  test('data sensitif dibuang dan transaksi diwajibkan', async () => {
    assert.deepEqual(
      diffChanges({ passwordHash: 'a', name: 'a' }, { passwordHash: 'b', name: 'a' }, ['passwordHash', 'name']),
      {},
    );

    const event = {
      workspaceId, actorId: owner.id, action: 'test.created', entityType: 'test', entityId: workspaceId,
      metadata: { nested: [{ refreshToken: 'x', password: 'y', ok: 1 }] },
    };
    await mongoose.connection.transaction((session) => recordAudit(event, session));
    const [log] = await logs('test.created');
    assert.deepEqual(log.metadata, { nested: [{ ok: 1 }] });

    const session = await mongoose.startSession();
    await assert.rejects(recordAudit(event, session), /transaksi/);
    await session.endSession();
  });
});
