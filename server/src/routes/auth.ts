
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { AppEnv } from '../config/env.js';

import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';

import {
  toPublicUser,
  User,
  type UserDocument,
} from '../models/user.js';

import {
  loginBody,
  registerBody,
  type LoginBody,
  type RegisterBody,
} from '../schemas/auth.js';

import {
  hashPassword,
  verifyPassword,
} from '../services/password.js';

import { createSessionService } from '../services/session.js';

import { AppError } from '../utils/app-error.js';

import {
  ACCESS_COOKIE,
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
} from '../utils/auth-cookies.js';

interface AuthRouterOptions {
  env: AppEnv;
}

export function authRouter({ env }: AuthRouterOptions) {
  const router = Router();
  const sessions = createSessionService(env);

  const limiter = (
    limit: number,
    options: {
      identifier: string;
      skipSuccessfulRequests?: boolean;
    } = { identifier: 'default' },
  ) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: () => {
        throw new AppError(
          429,
          'RATE_LIMITED',
          'Terlalu banyak request',
        );
      },
      ...options,
    });

  const registerLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'register',
  });

  // Hanya login gagal yang dihitung.
  const loginLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'login',
    skipSuccessfulRequests: true,
  });

  const refreshLimiter = limiter(env.AUTH_RATE_LIMIT_MAX * 6, {
    identifier: 'refresh',
  });

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // REGISTER
  router.post(
    '/register',
    registerLimiter,
    validate({ body: registerBody }),
    async (req, res) => {
      const body = req.validated?.body as RegisterBody;
      const { name, email, password } = body;

      // Hash tetap dilakukan sebelum pengecekan email duplikat.
      const passwordHash = await hashPassword(password);

      try {
        await User.create({
          name,
          email,
          passwordHash,
        });
      } catch (error: unknown) {
        const isDuplicate =
          error instanceof Error &&
          'code' in error &&
          error.code === 11000;

        if (!isDuplicate) {
          throw error;
        }
      }

      // Respons identik untuk mencegah email enumeration.
      res.status(202).json({
        message: 'Permintaan registrasi diterima. Silakan login.',
      });
    },
  );

  // LOGIN
  router.post(
    '/login',
    loginLimiter,
    validate({ body: loginBody }),
    async (req, res) => {
      const body = req.validated?.body as LoginBody;
      const { email, password } = body;

      const user = await User.findOne({ email }).select(
        '+passwordHash',
      );

      // Tetap jalankan verifikasi untuk menjaga pola respons.
      const passwordValid = await verifyPassword(
        user?.passwordHash,
        password,
      );

      if (!passwordValid || !user) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Email atau password salah',
        );
      }

      // Ganti sesi lama pada browser ini.
      await sessions.revoke({
        refreshToken: req.cookies?.[REFRESH_COOKIE],
      });

      const session = await sessions.create(user._id);

      setAuthCookies(res, env, session);

      res.json({
        user: toPublicUser(user as UserDocument),
      });
    },
  );

  // REFRESH
  router.post(
    '/refresh',
    refreshLimiter,
    async (req, res) => {
      const token = req.cookies?.[REFRESH_COOKIE];

      const result =
        typeof token === 'string'
          ? await sessions.rotate(token)
          : null;

      if (!result || 'reused' in result) {
        if (result && 'reused' in result) {
          req.log.warn(
            { userId: result.userId },
            'Refresh token dipakai ulang, sesi dicabut',
          );
        }

        clearAuthCookies(res, env);

        throw new AppError(
          401,
          'UNAUTHENTICATED',
          'Sesi tidak valid, silakan login kembali',
        );
      }

      setAuthCookies(res, env, result);

      res.status(204).end();
    },
  );

  // LOGOUT
  router.post('/logout', async (req, res) => {
    await sessions.revoke({
      accessToken: req.cookies?.[ACCESS_COOKIE],
      refreshToken: req.cookies?.[REFRESH_COOKIE],
    });

    clearAuthCookies(res, env);

    res.status(204).end();
  });

  // CURRENT USER
  router.get(
    '/me',
    authenticate(sessions),
    (req, res) => {
      res.json({
        user: req.user,
      });
    },
  );

  return router;
}
