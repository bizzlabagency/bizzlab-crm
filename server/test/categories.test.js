import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';

import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Category } from '../dist/models/category.js';
import { Membership } from '../dist/models/membership.js';
import { Project } from '../dist/models/project.js';
import { ProjectStatus } from '../dist/models/project-status.js';
import { Prospect } from '../dist/models/prospect.js';
import { Session } from '../dist/models/session.js';
import { Stage } from '../dist/models/stage.js';
import { User } from '../dist/models/user.js';
import { Workspace } from '../dist/models/workspace.js';
import { backfillCategories } from '../dist/services/backfill-categories.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_categories_test',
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
  ProjectStatus,
  Category,
  Prospect,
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

describe('kategori custom prospek dan proyek', () => {
  let owner, admin, member, outsider, workspaceId, base, catUrl;
  let prospectCats, projectCats, stages;

  before(async () => {
    await connectDatabase(env, logger);
    assert.match(mongoose.connection.name, /_test$/);
    await mongoose.connection.dropDatabase();
    for (const model of models) await model.init();
    for (const model of models) await model.createIndexes();

    owner = await login('owner@cat.test');
    admin = await login('admin@cat.test');
    member = await login('member@cat.test');
    outsider = await login('luar@cat.test');
  });

  beforeEach(async () => {
    for (const model of [
      Workspace,
      Membership,
      Stage,
      ProjectStatus,
      Category,
      Prospect,
      Project,
      AuditLog,
    ]) {
      await model.collection.deleteMany({});
    }
    const res = await send('post', BASE, owner, { name: 'Studio Cat' }).expect(201);
    workspaceId = res.body.workspace.id;
    base = `${BASE}/${workspaceId}`;
    catUrl = `${base}/categories`;
    await Membership.create([
      { workspaceId, userId: admin.id, role: 'admin' },
      { workspaceId, userId: member.id, role: 'member' },
    ]);
    prospectCats = (await send('get', `${catUrl}?scope=prospect`, owner).expect(200)).body.categories;
    projectCats = (await send('get', `${catUrl}?scope=project`, owner).expect(200)).body.categories;
    stages = (await send('get', `${base}/stages`, owner).expect(200)).body.stages;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  test('22 kategori default per scope terbuat dengan General di posisi awal', async () => {
    assert.equal(prospectCats.length, 22);
    assert.equal(projectCats.length, 22);
    assert.equal(prospectCats[0].name, 'General');
    assert.equal(projectCats[0].name, 'General');
    assert.ok(prospectCats.some((c) => c.name === 'SaaS Service'));
    assert.ok(projectCats.some((c) => c.name === 'Custom Software Development'));

    // Prospect dan Project default masuk ke General jika categoryId tidak dikirim.
    const prospect = (
      await send('post', `${base}/prospects`, member, { name: 'Klien 1' }).expect(201)
    ).body.prospect;
    const project = (
      await send('post', `${base}/projects`, member, { name: 'Proyek 1' }).expect(201)
    ).body.project;
    assert.equal(prospect.categoryId, prospectCats[0].id);
    assert.equal(project.categoryId, projectCats[0].id);
  });

  test('RBAC, CRUD, duplikat case-insensitive, reorder, dan migrasi saat hapus', async () => {
    await send('post', catUrl, member, { scope: 'prospect', name: 'AI Consulting' }).expect(403);

    const created = (
      await send('post', catUrl, admin, { scope: 'prospect', name: 'AI Consulting' }).expect(201)
    ).body.category;
    await send('post', catUrl, owner, { scope: 'prospect', name: 'ai consulting' }).expect(409);

    // Nama sama di scope berbeda ('project') diperbolehkan.
    const createdProject = (
      await send('post', catUrl, owner, { scope: 'project', name: 'AI Consulting' }).expect(201)
    ).body.category;
    assert.equal(createdProject.scope, 'project');

    const renamed = (
      await send('patch', `${catUrl}/${created.id}`, owner, { name: 'AI Solutions' }).expect(200)
    ).body.category;
    assert.equal(renamed.name, 'AI Solutions');

    // Pakai kategori di prospek lalu hapus dengan migrasi.
    const p = (
      await send('post', `${base}/prospects`, owner, {
        name: 'Lead AI',
        categoryId: created.id,
      }).expect(201)
    ).body.prospect;

    const inUse = await send('delete', `${catUrl}/${created.id}`, owner).expect(409);
    assert.equal(inUse.body.error.code, 'CATEGORY_IN_USE');

    const target = prospectCats.find((c) => c.name === 'Software Development');
    await send('delete', `${catUrl}/${created.id}?moveTo=${target.id}`, owner).expect(204);

    const moved = (await send('get', `${base}/prospects/${p.id}`, owner).expect(200)).body.prospect;
    assert.equal(moved.categoryId, target.id);

    const acts = (
      await send('get', `${base}/prospects/${p.id}/activities`, owner).expect(200)
    ).body.activities;
    assert.equal(acts[0].action, 'prospect.category_removed');
    assert.deepEqual(acts[0].changes, [
      { field: 'categoryId', before: 'AI Solutions', after: 'Software Development' },
    ]);

    // Reorder kategori prospect.
    const latest = (await send('get', `${catUrl}?scope=prospect`, owner).expect(200)).body.categories;
    const swapped = [latest[1].id, latest[0].id, ...latest.slice(2).map((c) => c.id)];
    const reordered = (
      await send('put', `${catUrl}/order`, owner, {
        scope: 'prospect',
        categoryIds: swapped,
      }).expect(200)
    ).body.categories;
    assert.deepEqual(
      reordered.slice(0, 2).map((c) => c.id),
      [latest[1].id, latest[0].id],
    );
  });

  test('tolak lintas scope (prospect tidak boleh pakai kategori project & sebaliknya), filter, & konversi pintar', async () => {
    await send('post', `${base}/prospects`, owner, {
      name: 'Salah Scope',
      categoryId: projectCats[0].id,
    }).expect(400);
    await send('post', `${base}/projects`, owner, {
      name: 'Salah Scope',
      categoryId: prospectCats[0].id,
    }).expect(400);

    const wonStage = stages.find((s) => s.type === 'won');
    const prospectWeb = prospectCats.find((c) => c.name === 'Website Development');
    const projectWeb = projectCats.find((c) => c.name === 'Website Development');
    const prospectSaas = prospectCats.find((c) => c.name === 'SaaS Service');

    // Nama cocok persis ('Website Development') -> otomatis terpilih saat konversi.
    const wonWeb = (
      await send('post', `${base}/prospects`, owner, {
        name: 'Web Klien',
        stageId: wonStage.id,
        categoryId: prospectWeb.id,
      }).expect(201)
    ).body.prospect;
    const convWeb = (
      await send('post', `${base}/prospects/${wonWeb.id}/convert`, owner, {}).expect(201)
    ).body.project;
    assert.equal(convWeb.categoryId, projectWeb.id);

    // Nama beda ('SaaS Service' vs 'SaaS Development') -> fallback ke General jika tidak di-override.
    const wonSaas = (
      await send('post', `${base}/prospects`, owner, {
        name: 'SaaS Klien',
        stageId: wonStage.id,
        categoryId: prospectSaas.id,
      }).expect(201)
    ).body.prospect;
    const convSaas = (
      await send('post', `${base}/prospects/${wonSaas.id}/convert`, owner, {}).expect(201)
    ).body.project;
    assert.equal(convSaas.categoryId, projectCats[0].id);

    // Filter by categoryId.
    const filteredProspects = (
      await send('get', `${base}/prospects?categoryId=${prospectWeb.id}`, owner).expect(200)
    ).body;
    assert.equal(filteredProspects.total, 1);
    const filteredProjects = (
      await send('get', `${base}/projects?categoryId=${projectWeb.id}`, owner).expect(200)
    ).body;
    assert.equal(filteredProjects.total, 1);
  });

  test('isolasi lintas workspace & backfill idempoten untuk data lama tanpa categoryId', async () => {
    await send('get', catUrl, outsider).expect(404);
    const other = (await send('post', BASE, outsider, { name: 'Lain' }).expect(201)).body.workspace;
    const foreignCat = (
      await send('get', `${BASE}/${other.id}/categories?scope=prospect`, outsider).expect(200)
    ).body.categories[0].id;
    await send('post', `${base}/prospects`, owner, { name: 'X', categoryId: foreignCat }).expect(400);

    // Simulasikan workspace lama tanpa kategori + prospect & project lama dengan categoryId = null.
    const p = (await send('post', `${base}/prospects`, owner, { name: 'Lama P' }).expect(201)).body.prospect;
    const prj = (await send('post', `${base}/projects`, owner, { name: 'Lama Prj' }).expect(201)).body.project;
    await Category.deleteMany({ workspaceId });
    await Prospect.updateOne({ _id: p.id }, { $set: { categoryId: null } });
    await Project.updateOne({ _id: prj.id }, { $set: { categoryId: null } });

    const first = await backfillCategories(logger);
    assert.deepEqual(first, {
      initialized: 1,
      skipped: 1,
      prospectsUpdated: 1,
      projectsUpdated: 1,
      failed: 0,
    });

    const refreshedProspect = (await send('get', `${base}/prospects/${p.id}`, owner).expect(200)).body.prospect;
    const refreshedProject = (await send('get', `${base}/projects/${prj.id}`, owner).expect(200)).body.project;
    assert.ok(refreshedProspect.categoryId);
    assert.ok(refreshedProject.categoryId);

    const second = await backfillCategories(logger);
    assert.deepEqual(second, {
      initialized: 0,
      skipped: 2,
      prospectsUpdated: 0,
      projectsUpdated: 0,
      failed: 0,
    });
  });
});
