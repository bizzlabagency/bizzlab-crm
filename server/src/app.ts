import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';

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

function buildHelmetOptions(env: AppEnv): Parameters<typeof helmet>[0] {
  const isHttpsPublic =
    env.NODE_ENV === 'production' && env.APP_PUBLIC_URL.startsWith('https://');

  return {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],
        // Dibutuhkan untuk Google Fonts stylesheet, animasi GSAP/Lenis, dan style inline bar/progress React.
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: isHttpsPublic ? [] : null,
      },
    },
  };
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

  // Security headers (CSP disesuaikan untuk SPA, Google Fonts, GSAP, dan print).
  app.use(helmet(buildHelmetOptions(env)));
  app.use((_req, res, next) => {
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    );
    next();
  });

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

  // Same-origin production serving untuk static build Vite (dist/).
  if (env.SERVE_WEB) {
    const webDir = env.WEB_DIST_DIR;
    const indexHtmlPath = path.join(webDir, 'index.html');
    const assetsDir = path.join(webDir, 'assets') + path.sep;
    const brandDir = path.join(webDir, 'brand') + path.sep;

    if (!existsSync(indexHtmlPath)) {
      throw new Error(
        `SERVE_WEB=true namun file frontend tidak ditemukan di ${indexHtmlPath}. Jalankan build web terlebih dahulu.`,
      );
    }

    app.use(
      express.static(webDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.startsWith(assetsDir)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            return;
          }
          if (
            filePath.startsWith(brandDir) ||
            path.basename(filePath) === 'favicon.svg'
          ) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return;
          }
          res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );

    // SPA fallback (aman untuk Express 5 tanpa wildcard path-to-regexp).
    // Route /api/*, /health/*, dan file hilang di /assets/* tetap jatuh ke 404 JSON.
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      if (
        req.path === '/api' ||
        req.path.startsWith('/api/') ||
        req.path === '/health' ||
        req.path.startsWith('/health/') ||
        req.path.startsWith('/assets/')
      ) {
        return next();
      }

      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  // 404 handler.
  app.use(notFound);

  // Centralized error handler.
  app.use(errorHandler);

  return app;
}
