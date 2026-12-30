import { createHmac } from 'node:crypto';

import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';

import type { AppEnv } from '../config/env.js';
import { PLAN_LIMITS, resolveEffectivePlan } from '../config/plans.js';

import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';

import { Session } from '../models/session.js';
import {
  toPublicUser,
  User,
  type UserDocument,
} from '../models/user.js';

import {
  changePasswordBody,
  forgotPasswordBody,
  loginBody,
  registerBody,
  resendVerificationBody,
  resetPasswordBody,
  updateProfileBody,
  updateThemeBody,
  verifyEmailBody,
  type ChangePasswordBody,
  type ForgotPasswordBody,
  type LoginBody,
  type RegisterBody,
  type ResendVerificationBody,
  type ResetPasswordBody,
  type UpdateProfileBody,
  type UpdateThemeBody,
  type VerifyEmailBody,
} from '../schemas/auth.js';

import {
  consumeAuthToken,
  hasActiveAuthToken,
  invalidateUserTokens,
  isWithinTokenCooldown,
  issueAuthToken,
} from '../services/auth-tokens.js';
import { createPlanLimitError } from '../services/entitlements.js';
import {
  buildPasswordChangedMessage,
  buildPasswordResetMessage,
  buildVerifyEmailMessage,
} from '../services/email-templates.js';
import type { Mailer } from '../services/mailer.js';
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
  mailer: Mailer;
}

const REGISTER_ACCEPTED_MESSAGE =
  'Permintaan registrasi diterima. Silakan cek email Anda untuk verifikasi akun.';

const RESEND_ACCEPTED_MESSAGE =
  'Jika email terdaftar dan belum diverifikasi, link verifikasi baru telah dikirim.';

const FORGOT_PASSWORD_ACCEPTED_MESSAGE =
  'Jika email terdaftar, link reset password telah dikirim ke inbox Anda.';

export function authRouter({ env, mailer }: AuthRouterOptions) {
  const router = Router();
  const sessions = createSessionService(env);

  const limiter = (
    limit: number,
    options: {
      identifier: string;
      windowMs?: number;
      skipSuccessfulRequests?: boolean;
      keyGenerator?: (req: Request) => string;
      skip?: (req: Request) => boolean;
    } = { identifier: 'default' },
  ) =>
    rateLimit({
      windowMs: options.windowMs ?? 15 * 60 * 1000,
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

  const emailKey = (scope: string, raw: unknown): string => {
    const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    return createHmac('sha256', env.SESSION_SECRET)
      .update(`rl:${scope}:${normalized}`)
      .digest('hex');
  };

  const hasBodyEmail = (raw: unknown): boolean =>
    typeof raw === 'string' && raw.trim().length > 0;

  const registerLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'register',
  });

  // Hanya login gagal yang dihitung (per IP + per akun untuk menahan serangan terdistribusi).
  const loginLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'login',
    skipSuccessfulRequests: true,
  });

  const loginAccountLimiter = limiter(env.AUTH_RATE_LIMIT_MAX * 2, {
    identifier: 'login-account',
    skipSuccessfulRequests: true,
    skip: (req) => !hasBodyEmail((req.body as { email?: unknown } | undefined)?.email),
    keyGenerator: (req) =>
      emailKey('login', (req.body as { email?: unknown } | undefined)?.email),
  });

  const refreshLimiter = limiter(env.AUTH_RATE_LIMIT_MAX * 6, {
    identifier: 'refresh',
  });

  const verifyEmailLimiter = limiter(env.AUTH_RATE_LIMIT_MAX * 2, {
    identifier: 'verify-email',
  });

  const resendVerificationLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'resend-verification',
  });

  const resendDailyEmailLimiter = limiter(env.AUTH_EMAIL_DAILY_LIMIT, {
    identifier: 'resend-daily-email',
    windowMs: 24 * 60 * 60 * 1000,
    skip: (req) => !hasBodyEmail((req.body as { email?: unknown } | undefined)?.email),
    keyGenerator: (req) =>
      emailKey('resend', (req.body as { email?: unknown } | undefined)?.email),
  });

  const forgotPasswordLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'forgot-password',
  });

  const forgotDailyEmailLimiter = limiter(env.AUTH_EMAIL_DAILY_LIMIT, {
    identifier: 'forgot-daily-email',
    windowMs: 24 * 60 * 60 * 1000,
    skip: (req) => !hasBodyEmail((req.body as { email?: unknown } | undefined)?.email),
    keyGenerator: (req) =>
      emailKey('forgot', (req.body as { email?: unknown } | undefined)?.email),
  });

  const resetPasswordLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'reset-password',
  });

  const changePasswordIpLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'change-password-ip',
  });

  const changePasswordUserLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, {
    identifier: 'change-password-user',
    keyGenerator: (req) => `user:${req.user!.id}`,
  });

  const sendVerificationEmail = async (
    user: Pick<UserDocument, '_id' | 'name' | 'email' | 'credentialVersion'>,
    log: { error: (obj: unknown, msg: string) => void },
  ) => {
    const { token } = await issueAuthToken({
      secret: env.SESSION_SECRET,
      userId: user._id,
      purpose: 'email_verification',
      ttlMinutes: env.EMAIL_VERIFY_TTL_MINUTES,
      credentialVersion: user.credentialVersion ?? 0,
    });

    const verifyUrl = `${env.APP_PUBLIC_URL}/verify-email#token=${token}`;

    try {
      await mailer.send(
        buildVerifyEmailMessage({
          to: user.email,
          name: user.name,
          verifyUrl,
          ttlMinutes: env.EMAIL_VERIFY_TTL_MINUTES,
          appPublicUrl: env.APP_PUBLIC_URL,
        }),
      );
    } catch (error: unknown) {
      log.error({ err: error, userId: user._id.toString() }, 'Gagal mengirim email verifikasi');
    }
  };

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

      const existing = (await User.findOne({ email }).select(
        '+credentialVersion',
      )) as UserDocument | null;

      if (!existing) {
        try {
          const created = await User.create({
            name,
            email,
            passwordHash,
            emailVerifiedAt: null,
            credentialVersion: 0,
          });
          await sendVerificationEmail(created, req.log);
        } catch (error: unknown) {
          const isDuplicate =
            error instanceof Error &&
            'code' in error &&
            error.code === 11000;

          if (!isDuplicate) {
            throw error;
          }
        }
      } else if (!existing.emailVerifiedAt) {
        // Anti-pre-hijacking & anti-squatting:
        // Akun belum terverifikasi TIDAK BOLEH ditimpa selama masih dalam masa tenggang
        // (default 24 jam) atau selama masih memiliki token verifikasi aktif.
        // Jika sudah lewat masa tenggang dan token lama sudah kadaluwarsa, akun boleh
        // diambil ulang dengan menaikkan credentialVersion dan membatalkan semua token lama.
        const reclaimWindowMs = env.UNVERIFIED_RECLAIM_HOURS * 60 * 60 * 1000;
        const accountAgeMs = Date.now() - existing.updatedAt.getTime();
        const hasActiveToken = await hasActiveAuthToken({
          userId: existing._id,
          purpose: 'email_verification',
        });

        if (accountAgeMs >= reclaimWindowMs && !hasActiveToken) {
          const updated = await User.findOneAndUpdate(
            {
              _id: existing._id,
              emailVerifiedAt: null,
              updatedAt: existing.updatedAt,
            },
            {
              $set: { name, passwordHash },
              $inc: { credentialVersion: 1 },
            },
            { returnDocument: 'after' },
          ).select('+credentialVersion');

          if (updated) {
            await invalidateUserTokens(updated._id, ['email_verification']);
            await sendVerificationEmail(updated, req.log);
          }
        }
      }

      // Respons identik untuk mencegah email enumeration.
      res.status(202).json({
        message: REGISTER_ACCEPTED_MESSAGE,
      });
    },
  );

  // VERIFY EMAIL (POST agar tidak terkonsumsi otomatis oleh email scanner)
  router.post(
    '/verify-email',
    verifyEmailLimiter,
    validate({ body: verifyEmailBody }),
    async (req, res) => {
      const { token } = req.validated?.body as VerifyEmailBody;

      const consumed = await consumeAuthToken({
        secret: env.SESSION_SECRET,
        purpose: 'email_verification',
        token,
      });

      if (!consumed) {
        throw new AppError(
          400,
          'VERIFICATION_TOKEN_INVALID',
          'Link verifikasi tidak valid atau sudah kedaluwarsa',
        );
      }

      const user = await User.findById(consumed.userId).select('+credentialVersion');
      if (
        !user ||
        (consumed.credentialVersion ?? 0) !== (user.credentialVersion ?? 0)
      ) {
        throw new AppError(
          400,
          'VERIFICATION_TOKEN_INVALID',
          'Link verifikasi tidak valid atau sudah kedaluwarsa',
        );
      }

      if (!user.emailVerifiedAt) {
        await User.updateOne(
          { _id: user._id, emailVerifiedAt: null },
          { $set: { emailVerifiedAt: new Date() } },
        );
      }

      await invalidateUserTokens(user._id, ['email_verification']);

      res.json({
        message: 'Email berhasil diverifikasi. Silakan masuk ke akun Anda.',
      });
    },
  );

  // RESEND VERIFICATION EMAIL
  router.post(
    '/resend-verification',
    resendVerificationLimiter,
    resendDailyEmailLimiter,
    validate({ body: resendVerificationBody }),
    async (req, res) => {
      const { email } = req.validated?.body as ResendVerificationBody;

      const user = await User.findOne({ email }).select('+credentialVersion');

      if (user && !user.emailVerifiedAt) {
        const inCooldown = await isWithinTokenCooldown({
          userId: user._id,
          purpose: 'email_verification',
          cooldownSeconds: env.RESEND_VERIFICATION_COOLDOWN_SECONDS,
        });

        if (!inCooldown) {
          await sendVerificationEmail(user, req.log);
        }
      }

      // Respons identik untuk mencegah email enumeration.
      res.status(202).json({
        message: RESEND_ACCEPTED_MESSAGE,
      });
    },
  );

  // LOGIN
  router.post(
    '/login',
    loginLimiter,
    loginAccountLimiter,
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
        req.log.warn(
          { event: 'auth.login_failed', ip: req.ip, userId: user?._id.toString() ?? null },
          'Percobaan login gagal',
        );
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Email atau password salah',
        );
      }

      if (!user.emailVerifiedAt) {
        throw new AppError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Email belum diverifikasi. Silakan cek inbox Anda.',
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

  // FORGOT PASSWORD
  router.post(
    '/forgot-password',
    forgotPasswordLimiter,
    forgotDailyEmailLimiter,
    validate({ body: forgotPasswordBody }),
    async (req, res) => {
      const { email } = req.validated?.body as ForgotPasswordBody;

      const user = await User.findOne({ email });

      if (user) {
        const inCooldown = await isWithinTokenCooldown({
          userId: user._id,
          purpose: 'password_reset',
          cooldownSeconds: env.RESEND_VERIFICATION_COOLDOWN_SECONDS,
        });

        if (!inCooldown) {
          const { token } = await issueAuthToken({
            secret: env.SESSION_SECRET,
            userId: user._id,
            purpose: 'password_reset',
            ttlMinutes: env.PASSWORD_RESET_TTL_MINUTES,
          });

          const resetUrl = `${env.APP_PUBLIC_URL}/reset-password#token=${token}`;

          try {
            await mailer.send(
              buildPasswordResetMessage({
                to: user.email,
                name: user.name,
                resetUrl,
                ttlMinutes: env.PASSWORD_RESET_TTL_MINUTES,
                appPublicUrl: env.APP_PUBLIC_URL,
              }),
            );
          } catch (error: unknown) {
            req.log.error(
              { err: error, userId: user._id.toString() },
              'Gagal mengirim email reset password',
            );
          }
        }
      }

      res.status(202).json({
        message: FORGOT_PASSWORD_ACCEPTED_MESSAGE,
      });
    },
  );

  // RESET PASSWORD
  router.post(
    '/reset-password',
    resetPasswordLimiter,
    validate({ body: resetPasswordBody }),
    async (req, res) => {
      const { token, password } = req.validated?.body as ResetPasswordBody;
      const passwordHash = await hashPassword(password);

      await mongoose.connection.transaction(async (session) => {
        const consumed = await consumeAuthToken({
          secret: env.SESSION_SECRET,
          purpose: 'password_reset',
          token,
          session,
        });

        if (!consumed) {
          throw new AppError(
            400,
            'RESET_TOKEN_INVALID',
            'Link reset password tidak valid atau sudah kedaluwarsa',
          );
        }

        const user = await User.findById(consumed.userId).session(session);
        if (!user) {
          throw new AppError(
            400,
            'RESET_TOKEN_INVALID',
            'Link reset password tidak valid atau sudah kedaluwarsa',
          );
        }

        const updateFields: { passwordHash: string; emailVerifiedAt?: Date } = {
          passwordHash,
        };
        if (!user.emailVerifiedAt) {
          updateFields.emailVerifiedAt = new Date();
        }

        await User.updateOne(
          { _id: user._id },
          { $set: updateFields, $inc: { credentialVersion: 1 } },
          { session },
        );

        // Cabut seluruh sesi aktif di semua perangkat.
        await Session.deleteMany({ userId: user._id }, { session });

        // Hapus token reset & verifikasi tersisa.
        await invalidateUserTokens(
          user._id,
          ['password_reset', 'email_verification'],
          session,
        );
      });

      req.log.info(
        { event: 'auth.password_reset', ip: req.ip },
        'Password berhasil direset melalui token email',
      );

      clearAuthCookies(res, env);

      res.json({
        message: 'Password berhasil diperbarui. Silakan masuk dengan password baru.',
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

  // UPDATE PROFILE (NAME)
  router.patch(
    '/me',
    authenticate(sessions),
    validate({ body: updateProfileBody }),
    async (req, res) => {
      const { name } = req.validated?.body as UpdateProfileBody;

      const user = await User.findByIdAndUpdate(
        req.user!.id,
        { $set: { name } },
        { returnDocument: 'after' },
      );

      if (!user) {
        throw new AppError(404, 'NOT_FOUND', 'Akun tidak ditemukan');
      }

      res.json({
        user: toPublicUser(user as UserDocument),
      });
    },
  );

  // UPDATE THEME (Pro-gated di server)
  router.patch(
    '/theme',
    authenticate(sessions),
    validate({ body: updateThemeBody }),
    async (req, res) => {
      const { theme } = req.validated?.body as UpdateThemeBody;

      const existing = await User.findById(req.user!.id);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Akun tidak ditemukan');
      }

      const effectivePlan = resolveEffectivePlan(existing);
      const allowedThemes = PLAN_LIMITS[effectivePlan].allowedThemes;

      if (!allowedThemes.includes(theme)) {
        throw createPlanLimitError({
          feature: 'theme_customization',
          current: 0,
          limit: 0,
          message:
            'Paket Free hanya mendukung tema Default. Upgrade ke Pro untuk membuka Dark Mode dan Tema Pro Studio.',
        });
      }

      const updated = await User.findByIdAndUpdate(
        existing._id,
        { $set: { theme } },
        { returnDocument: 'after' },
      );

      if (!updated) {
        throw new AppError(404, 'NOT_FOUND', 'Akun tidak ditemukan');
      }

      res.json({
        user: toPublicUser(updated as UserDocument),
      });
    },
  );

  // CHANGE PASSWORD (verifikasi password lama + rate limit + cabut sesi & token reset)
  router.post(
    '/change-password',
    changePasswordIpLimiter,
    authenticate(sessions),
    changePasswordUserLimiter,
    validate({ body: changePasswordBody }),
    async (req, res) => {
      const { currentPassword, newPassword } =
        req.validated?.body as ChangePasswordBody;

      const user = await User.findById(req.user!.id).select('+passwordHash');

      const passwordValid = await verifyPassword(
        user?.passwordHash,
        currentPassword,
      );

      if (!passwordValid || !user) {
        req.log.warn(
          { event: 'auth.change_password_failed', ip: req.ip, userId: req.user!.id },
          'Gagal mengubah password: password saat ini salah',
        );
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Password saat ini salah',
        );
      }

      const passwordHash = await hashPassword(newPassword);

      await mongoose.connection.transaction(async (session) => {
        await User.updateOne(
          { _id: user._id },
          { $set: { passwordHash }, $inc: { credentialVersion: 1 } },
          { session },
        );

        // Cabut seluruh sesi lama (termasuk perangkat lain) dan seluruh token reset aktif.
        await Session.deleteMany({ userId: user._id }, { session });
        await invalidateUserTokens(
          user._id,
          ['password_reset', 'email_verification'],
          session,
        );
      });

      req.log.info(
        { event: 'auth.password_changed', ip: req.ip, userId: user._id.toString() },
        'Password pengguna berhasil diubah',
      );

      try {
        await mailer.send(
          buildPasswordChangedMessage({
            to: user.email,
            name: user.name,
            appPublicUrl: env.APP_PUBLIC_URL,
          }),
        );
      } catch (error: unknown) {
        req.log.error(
          { err: error, userId: user._id.toString() },
          'Gagal mengirim email notifikasi perubahan password',
        );
      }

      const freshSession = await sessions.create(user._id);
      setAuthCookies(res, env, freshSession);

      res.json({
        message: 'Password berhasil diperbarui. Semua perangkat lain telah dikeluarkan.',
      });
    },
  );

  // LOGOUT ALL DEVICES
  router.post(
    '/logout-all',
    authenticate(sessions),
    async (req, res) => {
      await Session.deleteMany({ userId: req.user!.id });
      req.log.info(
        { event: 'auth.logout_all', ip: req.ip, userId: req.user!.id },
        'Seluruh sesi perangkat dicabut oleh pengguna',
      );
      clearAuthCookies(res, env);
      res.status(204).end();
    },
  );

  return router;
}
