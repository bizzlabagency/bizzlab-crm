import { randomUUID } from 'node:crypto';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import type { AppEnv } from './config/env.js';

import { csrfProtection } from './middleware/csrf.js';
import {
  errorHandler,
  notFound,
} from './middleware/errors.js';

import { authRouter } from './routes/auth.js';
import { billingRouter } from './routes/billing.js';
import { healthRouter } from './routes/health.js';
import { invitationRouter } from './routes/invitations.js';
import { workspaceRouter } from './routes/workspaces.js';
import { createMailer, type Mailer } from './services/mailer.js';

import { AppError } from './utils/app-error.js';

import type { Logger } from 'pino';

interface CreateAppOptions {
  env: AppEnv;
  logger: Logger;
  isReady: () => Promise<boolean>;
  mailer?: Mailer;
}

export function createApp({
  env,
  logger,
  isReady,
  mailer = createMailer(env, logger),
}: CreateAppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  // HTTP request logging.
  app.use(
    pinoHttp({
      logger,

      genReqId: (_req, res) => {
        const id = randomUUID();

        res.setHeader('X-Request-Id', id);

        return id;
      },

      // Query string tidak dicatat karena bisa berisi
      // token undangan atau data pribadi.
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: req.url.split('?')[0],
        }),
      },
    }),
  );

  // Security headers.
  app.use(helmet());

  // CORS.
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  );

  // Health endpoints.
  app.use(
    '/health',
    healthRouter({ isReady }),
  );

  // Global API rate limit.
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,

      handler: () => {
        throw new AppError(
          429,
          'RATE_LIMITED',
          'Terlalu banyak request',
        );
      },
    }),
  );

  // JSON body parser.
  app.use(
    express.json({
      limit: '100kb',
    }),
  );

  // CSRF protection.
  app.use(
    '/api',
    csrfProtection(env),
  );

  // Cookie parser.
  app.use(cookieParser());

  // Authentication routes.
  app.use(
    '/api/v1/auth',
    authRouter({ env, mailer }),
  );

  // Billing & plan summary routes.
  app.use(
    '/api/v1/billing',
    billingRouter({ env }),
  );

  // Workspace routes.
  app.use(
    '/api/v1/workspaces',
    workspaceRouter({ env, mailer }),
  );

  // Invitation routes.
  app.use(
    '/api/v1/invitations',
    invitationRouter({ env }),
  );

  // Route modul berikutnya dipasang di sini.

  // 404 handler.
  app.use(notFound);

  // Centralized error handler.
  app.use(errorHandler);

  return app;
}
