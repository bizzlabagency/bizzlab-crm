import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { toPublicUser, User } from '../models/user.js';
import { loginBody, registerBody } from '../schemas/auth.js';
import { hashPassword, verifyPassword } from '../services/password.js';
import { createSessionService } from '../services/session.js';
import { AppError } from '../utils/app-error.js';
import { ACCESS_COOKIE, clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../utils/auth-cookies.js';

export function authRouter({ env }) {
  const router = Router();
  const sessions = createSessionService(env);

  const limiter = (limit, options = {}) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => { throw new AppError(429, 'RATE_LIMITED', 'Terlalu banyak request'); },
    ...options,
  });
  const registerLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, { identifier: 'register' });
  // Hanya login gagal yang dihitung.
  const loginLimiter = limiter(env.AUTH_RATE_LIMIT_MAX, { identifier: 'login', skipSuccessfulRequests: true });
  const refreshLimiter = limiter(env.AUTH_RATE_LIMIT_MAX * 6, { identifier: 'refresh' });

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/register', registerLimiter, validate({ body: registerBody }), async (req, res) => {
    const { name, email, password } = req.validated.body;
    // Selalu hash dulu agar waktu respons mirip, email baru maupun sudah terdaftar.
    const passwordHash = await hashPassword(password);
    try {
      await User.create({ name, email, passwordHash });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
    // Respons identik agar email terdaftar tidak bisa ditebak.
    res.status(202).json({ message: 'Permintaan registrasi diterima. Silakan login.' });
  });

  router.post('/login', loginLimiter, validate({ body: loginBody }), async (req, res) => {
    const { email, password } = req.validated.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!(await verifyPassword(user?.passwordHash, password))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
    }
    // Sesi lama di browser ini diganti.
    await sessions.revoke({ refreshToken: req.cookies[REFRESH_COOKIE] });
    setAuthCookies(res, env, await sessions.create(user._id));
    res.json({ user: toPublicUser(user) });
  });

  router.post('/refresh', refreshLimiter, async (req, res) => {
    const token = req.cookies[REFRESH_COOKIE];
    const result = typeof token === 'string' ? await sessions.rotate(token) : null;
    if (!result || result.reused) {
      if (result?.reused) req.log.warn({ userId: result.userId }, 'Refresh token dipakai ulang, sesi dicabut');
      clearAuthCookies(res, env);
      throw new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak valid, silakan login kembali');
    }
    setAuthCookies(res, env, result);
    res.status(204).end();
  });

  // Idempoten: selalu 204, walau sesi sudah tidak ada.
  router.post('/logout', async (req, res) => {
    await sessions.revoke({
      accessToken: req.cookies[ACCESS_COOKIE],
      refreshToken: req.cookies[REFRESH_COOKIE],
    });
    clearAuthCookies(res, env);
    res.status(204).end();
  });

  router.get('/me', authenticate(sessions), (req, res) => res.json({ user: req.user }));

  return router;
}