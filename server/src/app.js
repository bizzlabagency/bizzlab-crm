import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { AppError } from './utils/app-error.js';

export function createApp({ env, logger, isReady }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(pinoHttp({
    logger,
    genReqId: (_req, res) => {
      const id = randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    // Query string tidak dicatat: nantinya bisa berisi token undangan atau data pribadi.
    serializers: { req: (req) => ({ id: req.id, method: req.method, url: req.url.split('?')[0] }) },
  }));
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));

  app.use('/health', healthRouter({ isReady }));

  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => { throw new AppError(429, 'RATE_LIMITED', 'Terlalu banyak request'); },
  }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', csrfProtection(env));
  app.use(cookieParser());

  app.use('/api/v1/auth', authRouter({ env }));
  // Route modul berikutnya dipasang di sini.

  app.use(notFound);
  app.use(errorHandler);
  return app;
}