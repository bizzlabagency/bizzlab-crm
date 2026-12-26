
import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import pino from 'pino';
import request from 'supertest';
import { z } from 'zod';

import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import '../dist/db/mongoose.js';
import { errorHandler } from '../dist/middleware/errors.js';
import { validate } from '../dist/middleware/validate.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/bizzlab_test',
  SESSION_SECRET:
    'bizzlab-test-only-secret-do-not-use-in-production-123456',
});

const logger = pino({ level: 'silent' });

const build = (ready = true, overrides = {}) =>
  createApp({
    env: { ...env, ...overrides },
    logger,
    isReady: async () => ready,
  });

test('env menolak konfigurasi tanpa MONGODB_URI', () => {
  assert.throws(() => loadEnv({}), /MONGODB_URI/);
});

test('health live dan ready', async () => {
  await request(build()).get('/health/live').expect(200);
  await request(build(true)).get('/health/ready').expect(200);
  await request(build(false)).get('/health/ready').expect(503);
});

test('404 berformat konsisten dengan header keamanan', async () => {
  const res = await request(build())
    .get('/api/tidak-ada')
    .expect(404);

  assert.equal(res.body.error.code, 'NOT_FOUND');
  assert.equal(res.body.error.requestId, res.headers['x-request-id']);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-powered-by'], undefined);
});

test('JSON rusak dan payload terlalu besar ditolak', async () => {
  const post = (body) =>
    request(build())
      .post('/api/x')
      .set('Content-Type', 'application/json')
      .send(body);

  assert.equal((await post('{rusak')).status, 400);

  assert.equal(
    (
      await post(
        JSON.stringify({
          a: 'x'.repeat(200_000),
        }),
      )
    ).status,
    413,
  );
});

test('CORS hanya untuk origin yang diizinkan', async () => {
  const get = (origin) =>
    request(build())
      .get('/health/live')
      .set('Origin', origin);

  assert.equal(
    (
      await get('http://localhost:5173')
    ).headers['access-control-allow-origin'],
    'http://localhost:5173',
  );

  assert.equal(
    (
      await get('https://evil.example')
    ).headers['access-control-allow-origin'],
    undefined,
  );
});

test('rate limit pada /api', async () => {
  const app = build(true, { RATE_LIMIT_MAX: 1 });

  await request(app).get('/api/x').expect(404);

  const res = await request(app)
    .get('/api/x')
    .expect(429);

  assert.equal(res.body.error.code, 'RATE_LIMITED');
});

test('validate menolak field tak dikenal', async () => {
  const app = express();

  app.use(express.json());

  app.post(
    '/',
    validate({
      body: z.strictObject({
        name: z.string().min(1),
      }),
    }),
    (req, res) => res.json(req.validated.body),
  );

  app.use(errorHandler);

  await request(app)
    .post('/')
    .send({ name: 'A' })
    .expect(200, { name: 'A' });

  const res = await request(app)
    .post('/')
    .send({
      name: 'A',
      workspaceId: 'milik-orang-lain',
    })
    .expect(400);

  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('mongoose menetralkan operator injection dan menolak filter di luar schema', async () => {
  const M = mongoose.model(
    'T',
    new mongoose.Schema(
      { email: String },
      {
        bufferCommands: false,
        autoCreate: false,
        autoIndex: false,
      },
    ),
  );

  await assert.rejects(
    M.find({ email: { $ne: null } }).exec(),
    /Cast to string failed/,
  );

  await assert.rejects(
    M.find({ workspace: 'x' }).exec(),
    /not in schema/,
  );
});
