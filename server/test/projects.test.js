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
import { Project } from '../dist/models/project.js';
import { ProjectStatus } from '../dist/models/project-status.js';
import { Prospect } from '../dist/models/prospect.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';
import { backfillProjectStatuses } from '../dist/services/backfill-project-statuses.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_projects_test',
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
  AuditLog,
];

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

describe('proyek', () => {
  let owner, admin, member, outsider, workspaceId, base, url, statusUrl, prospectUrl;
  let statuses, stages;

  const create = async (body = {}, user = owner) =>
    (await send('post', url, user, { name: 'Website Company', ...body }).expect(201)).body.project;
  const createProspect = async (body = {}, user = owner) =>
    (await send('post', prospectUrl, user, { name: 'Klien A', ...body }).expect(201)).body.prospect;
  const list = async (query = '') => (await send('get', `${url}${query}`, owner).expect(200)).body;
  const logs = (action) => AuditLog.find({ workspaceId, action }).lean();

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@proyek.test');
    admin = await login('admin@proyek.test');
    member = await login('member@proyek.test');
    outsider = await login('luar@proyek.test');
  });

  beforeEach(async () => {
    for (const model of [
      Workspace,
      Membership,
      Stage,
      Prospect,
      ProjectStatus,
      Project,
      AuditLog,
    ]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    url = `${base}/projects`;
    statusUrl = `${base}/project-statuses`;
    prospectUrl = `${base}/prospects`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: member.id, role: 'member' },
    ]);
    statuses = (await send('get', statusUrl, owner).expect(200)).body.statuses;
    stages = (await send('get', `${base}/stages`, owner).expect(200)).body.stages;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('status proyek default terbuat otomatis, nilai default proyek, member dapat membaca', async () => {
    assert.deepEqual(
      statuses.map((s) => [s.name, s.type]),
      [
        ['Planning', 'active'],
        ['In Progress', 'active'],
        ['Review', 'active'],
        ['Completed', 'completed'],
        ['Cancelled', 'cancelled'],
      ],
    );

    const p = await create();
    assert.equal(p.statusId, statuses[0].id);
    assert.equal(p.ownerId, owner.id);
    assert.equal(p.prospectId, null);
    assert.deepEqual([p.category, p.value, p.currency, p.version], ['regular', 0, 'IDR', 0]);

    const res = await send('get', `${url}/${p.id}`, member).expect(200);
    assert.equal(res.body.project.name, 'Website Company');
    const [log] = await logs('project.created');
    assert.equal(log.actorId.toString(), owner.id);
  });

  test('input tidak valid ditolak', async () => {
    for (const body of [
      {},
      { name: '' },
      { name: 'A', value: -1 },
      { name: 'A', value: 1.5 },
      { name: 'A', category: 'gratis' },
      { name: 'A', createdBy: member.id },
      { name: 'A', workspaceId },
      { name: 'A', prospectId: new mongoose.Types.ObjectId().toString() },
      { name: 'A', deletedAt: null },
      { name: { $ne: null } },
    ]) {
      await send('post', url, owner, body).expect(400);
    }
    await send('get', `${url}?limit=101`, owner).expect(400);
    assert.equal(await Project.countDocuments(), 0);
  });

  test('aturan Pro Bono: value wajib 0 pada create dan update', async () => {
    await send('post', url, owner, { name: 'Sosial', category: 'pro_bono', value: 1000 }).expect(400);

    const proBono = await create({ name: 'Sosial', category: 'pro_bono' });
    assert.deepEqual([proBono.category, proBono.value], ['pro_bono', 0]);

    // Proyek pro_bono tidak boleh diberi nilai > 0.
    const invalidUpdate = await send('patch', `${url}/${proBono.id}`, owner, {
      version: 0,
      value: 50_000,
    }).expect(400);
    assert.equal(invalidUpdate.body.error.code, 'PRO_BONO_VALUE_INVALID');

    // Proyek reguler bernilai > 0 yang diubah ke pro_bono otomatis jadi Rp0 dan diaudit.
    const regular = await create({ name: 'Komersial', value: 15_000_000 });
    await send('patch', `${url}/${regular.id}`, owner, {
      version: 0,
      category: 'pro_bono',
      value: 100,
    }).expect(400);

    const converted = (
      await send('patch', `${url}/${regular.id}`, owner, {
        version: 0,
        category: 'pro_bono',
      }).expect(200)
    ).body.project;
    assert.deepEqual([converted.category, converted.value, converted.version], ['pro_bono', 0, 1]);

    const [log] = await logs('project.updated');
    assert.deepEqual(log.changes, {
      category: { before: 'regular', after: 'pro_bono' },
      value: { before: 15_000_000, after: 0 },
    });
  });

  test('member mengubah; optimistic concurrency dan konflik bersamaan', async () => {
    const p = await create({ value: 5_000_000 });
    const res = await send('patch', `${url}/${p.id}`, member, {
      version: 0,
      value: 8_000_000,
      statusId: statuses[1].id,
      name: 'Website Company',
    }).expect(200);
    assert.equal(res.body.project.version, 1);

    const stale = await send('patch', `${url}/${p.id}`, owner, { version: 0, value: 1 }).expect(409);
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');

    const results = await Promise.all(
      [owner, admin].map((u, i) =>
        send('patch', `${url}/${p.id}`, u, { version: 1, value: i + 10 }),
      ),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  });

  test('penanggung jawab harus anggota; yang sudah keluar boleh dipertahankan', async () => {
    await send('post', url, owner, { name: 'A', ownerId: outsider.id }).expect(400);
    const p = await create({ ownerId: member.id });
    await Membership.deleteOne({ workspaceId, userId: member.id });
    await send('patch', `${url}/${p.id}`, owner, { version: 0, ownerId: member.id, value: 5 }).expect(200);
    await send('patch', `${url}/${p.id}`, owner, { version: 1, ownerId: null }).expect(200);
    await send('patch', `${url}/${p.id}`, owner, { version: 2, ownerId: member.id }).expect(400);
  });

  test('hapus proyek: member ditolak, admin berhasil (soft delete) dan diaudit', async () => {
    const p = await create();
    await send('delete', `${url}/${p.id}`, member).expect(403);
    await send('delete', `${url}/${p.id}`, admin).expect(204);
    await send('get', `${url}/${p.id}`, owner).expect(404);
    assert.equal((await list()).total, 0);
    assert.ok((await Project.findById(p.id)).deletedAt);
    assert.equal((await logs('project.deleted')).length, 1);
  });

  test('search, filter, sorting, dan pagination', async () => {
    await create({ name: 'Andi (A)', company: 'Kopi Senja', value: 100 });
    await create({
      name: 'budi',
      description: 'Portal senja',
      statusId: statuses[1].id,
      category: 'pro_bono',
      ownerId: member.id,
    });
    await create({ name: 'Citra', value: 900 });

    assert.equal((await list('?q=senja')).total, 2);
    assert.equal((await list('?q=(a)')).total, 1);
    assert.equal((await list('?q=.*')).total, 0);
    assert.equal((await list(`?statusId=${statuses[1].id}`)).projects[0].name, 'budi');
    assert.equal((await list('?category=pro_bono')).projects[0].name, 'budi');
    assert.equal((await list(`?ownerId=${member.id}`)).total, 1);

    const names = async (q) => (await list(q)).projects.map((p) => p.name);
    assert.deepEqual(await names('?sort=name'), ['Andi (A)', 'budi', 'Citra']);
    assert.deepEqual(await names('?sort=value'), ['Citra', 'Andi (A)', 'budi']);

    const page = await list('?limit=2&page=2');
    assert.deepEqual([page.total, page.projects.length], [3, 1]);
  });

  test('konversi prospect: hanya dari stage won, salin data, audit dua sisi, independen', async () => {
    const openStage = stages.find((s) => s.type === 'open');
    const wonStage = stages.find((s) => s.type === 'won');
    const lostStage = stages.find((s) => s.type === 'lost');

    const openProspect = await createProspect({ stageId: openStage.id, value: 12_000_000 });
    const lostProspect = await createProspect({ stageId: lostStage.id, value: 12_000_000 });

    const notWonOpen = await send('post', `${prospectUrl}/${openProspect.id}/convert`, member, {}).expect(409);
    assert.equal(notWonOpen.body.error.code, 'PROSPECT_NOT_WON');
    const notWonLost = await send('post', `${prospectUrl}/${lostProspect.id}/convert`, member, {}).expect(409);
    assert.equal(notWonLost.body.error.code, 'PROSPECT_NOT_WON');

    const wonProspect = await createProspect({
      name: 'Redesign App',
      company: 'PT Maju',
      stageId: wonStage.id,
      value: 25_000_000,
      ownerId: member.id,
    });

    const project = (
      await send('post', `${prospectUrl}/${wonProspect.id}/convert`, member, {
        description: 'Fase awal',
      }).expect(201)
    ).body.project;

    assert.equal(project.prospectId, wonProspect.id);
    assert.equal(project.name, 'Redesign App');
    assert.equal(project.company, 'PT Maju');
    assert.equal(project.value, 25_000_000);
    assert.equal(project.category, 'regular');
    assert.equal(project.ownerId, member.id);
    assert.equal(project.statusId, statuses[0].id);

    // Audit tercatat di sisi proyek maupun prospek.
    const projectActs = (await send('get', `${url}/${project.id}/activities`, owner).expect(200)).body.activities;
    assert.equal(projectActs[0].action, 'project.converted_from_prospect');
    const prospectActs = (
      await send('get', `${prospectUrl}/${wonProspect.id}/activities`, owner).expect(200)
    ).body.activities;
    assert.equal(prospectActs[0].action, 'prospect.converted');

    // Project tetap independen jika Prospect diubah lalu di-soft-delete.
    await send('patch', `${prospectUrl}/${wonProspect.id}`, owner, {
      version: wonProspect.version,
      name: 'Nama Berubah',
      value: 1,
      stageId: lostStage.id,
    }).expect(200);
    await send('delete', `${prospectUrl}/${wonProspect.id}`, owner).expect(204);

    const afterDelete = (await send('get', `${url}/${project.id}`, owner).expect(200)).body.project;
    assert.deepEqual(
      [afterDelete.name, afterDelete.value, afterDelete.prospectId],
      ['Redesign App', 25_000_000, wonProspect.id],
    );
  });

  test('konversi prospect Pro Bono memaksa value 0, dan owner keluar fallback ke actor', async () => {
    const wonStage = stages.find((s) => s.type === 'won');
    const wonProspect = await createProspect({
      name: 'NGO Site',
      stageId: wonStage.id,
      value: 50_000_000,
      ownerId: member.id,
    });
    await Membership.deleteOne({ workspaceId, userId: member.id });

    await send('post', `${prospectUrl}/${wonProspect.id}/convert`, owner, {
      category: 'pro_bono',
      value: 1000,
    }).expect(400);

    const project = (
      await send('post', `${prospectUrl}/${wonProspect.id}/convert`, owner, {
        category: 'pro_bono',
      }).expect(201)
    ).body.project;

    assert.deepEqual([project.category, project.value, project.ownerId], ['pro_bono', 0, owner.id]);
  });

  test('konversi ganda & konkuren ditolak; tetap ditolak setelah proyek dihapus', async () => {
    const wonStage = stages.find((s) => s.type === 'won');
    const wonProspect = await createProspect({ stageId: wonStage.id, value: 1_000_000 });

    const concurrent = await Promise.all([
      send('post', `${prospectUrl}/${wonProspect.id}/convert`, owner, {}),
      send('post', `${prospectUrl}/${wonProspect.id}/convert`, admin, {}),
    ]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);

    const created = concurrent.find((r) => r.status === 201).body.project;

    // Soft-delete proyek tetap tidak membuka konversi ulang.
    await send('delete', `${url}/${created.id}`, owner).expect(204);
    const retry = await send('post', `${prospectUrl}/${wonProspect.id}/convert`, owner, {}).expect(409);
    assert.equal(retry.body.error.code, 'PROSPECT_ALREADY_CONVERTED');
  });

  test('custom project status: RBAC, CRUD, reorder, delete + migrasi & riwayat aktivitas', async () => {
    await send('post', statusUrl, member, { name: 'QA', type: 'active' }).expect(403);

    const created = (
      await send('post', statusUrl, admin, { name: 'QA', type: 'active' }).expect(201)
    ).body.status;
    await send('post', statusUrl, owner, { name: 'qa', type: 'active' }).expect(409);

    const renamed = (
      await send('patch', `${statusUrl}/${created.id}`, owner, { name: 'Testing' }).expect(200)
    ).body.status;
    assert.equal(renamed.name, 'Testing');

    // Minimal satu status per tipe harus tersisa.
    const completed = statuses.find((s) => s.type === 'completed');
    const lastType = await send('delete', `${statusUrl}/${completed.id}`, owner).expect(409);
    assert.equal(lastType.body.error.code, 'LAST_PROJECT_STATUS_OF_TYPE');

    // Proyek di status Testing wajib dipindah saat status dihapus.
    const p = await create({ statusId: created.id });
    const inUse = await send('delete', `${statusUrl}/${created.id}`, owner).expect(409);
    assert.equal(inUse.body.error.code, 'PROJECT_STATUS_IN_USE');

    await send('delete', `${statusUrl}/${created.id}?moveTo=${statuses[1].id}`, owner).expect(204);
    const moved = (await send('get', `${url}/${p.id}`, owner).expect(200)).body.project;
    assert.equal(moved.statusId, statuses[1].id);

    // Rename status tujuan setelah perpindahan tidak mengubah riwayat kejadian.
    await send('patch', `${statusUrl}/${statuses[1].id}`, owner, { name: 'Development' }).expect(200);
    const acts = (await send('get', `${url}/${p.id}/activities`, owner).expect(200)).body.activities;
    assert.deepEqual(
      acts.map((a) => a.action),
      ['project.status_removed', 'project.created'],
    );
    assert.deepEqual(acts[0].changes, [
      { field: 'statusId', before: 'Testing', after: statuses[1].name },
    ]);

    // Reorder
    const current = (await send('get', statusUrl, owner).expect(200)).body.statuses;
    const reversedIds = [...current].reverse().map((s) => s.id);
    const reordered = (
      await send('put', `${statusUrl}/order`, owner, { statusIds: reversedIds }).expect(200)
    ).body.statuses;
    assert.deepEqual(
      reordered.map((s) => s.id),
      reversedIds,
    );
  });

  test('isolasi lintas workspace', async () => {
    const mine = await create();
    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    const otherUrl = `${BASE}/${other.id}/projects`;
    const foreignStatus = (
      await send('get', `${BASE}/${other.id}/project-statuses`, outsider).expect(200)
    ).body.statuses[0].id;

    await send('get', url, outsider).expect(404);
    await send('post', url, outsider, { name: 'X' }).expect(404);
    for (const method of ['get', 'delete']) {
      await send(method, `${url}/${mine.id}`, outsider).expect(404);
      await send(method, `${otherUrl}/${mine.id}`, outsider).expect(404);
    }
    await send('get', `${BASE}/${other.id}/projects/${mine.id}/activities`, outsider).expect(404);
    await send('patch', `${otherUrl}/${mine.id}`, outsider, { version: 0, value: 1 }).expect(404);
    await send('post', url, owner, { name: 'X', statusId: foreignStatus }).expect(400);
    await send('patch', `${url}/${mine.id}`, owner, { version: 0, statusId: foreignStatus }).expect(400);
    assert.equal((await send('get', otherUrl, outsider).expect(200)).body.total, 0);
  });

  test('perubahan dibatalkan jika audit gagal', async (t) => {
    const p = await create();
    t.mock.method(AuditLog, 'create', async () => {
      throw new Error('gagal');
    });
    await send('post', url, owner, { name: 'Batal' }).expect(500);
    await send('patch', `${url}/${p.id}`, owner, { version: 0, value: 9 }).expect(500);
    await send('delete', `${url}/${p.id}`, owner).expect(500);
    const all = await Project.find({ workspaceId }).lean();
    assert.deepEqual(
      all.map((x) => [x.value, x.version, x.deletedAt]),
      [[0, 0, null]],
    );
  });

  test('backfillProjectStatuses bersifat idempoten', async () => {
    await ProjectStatus.deleteMany({ workspaceId });
    assert.equal(await ProjectStatus.countDocuments({ workspaceId }), 0);

    const first = await backfillProjectStatuses(logger);
    assert.deepEqual(first, { initialized: 1, skipped: 0, failed: 0 });
    assert.equal(await ProjectStatus.countDocuments({ workspaceId }), 5);

    const second = await backfillProjectStatuses(logger);
    assert.deepEqual(second, { initialized: 0, skipped: 1, failed: 0 });
  });
});