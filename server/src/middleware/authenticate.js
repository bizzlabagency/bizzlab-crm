
import { toPublicUser } from '../models/user.js';
import { AppError } from '../utils/app-error.js';

export function authenticate(sessions) {
  return async (req, _res, next) => {
    try {
      const token = req.cookies?.bl_access;

      if (!token) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak valid');
      }

      const session = await sessions.findByAccessToken(token);

      if (!session || !session.userId) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak valid');
      }

      req.user = toPublicUser(session.userId);
      req.session = session;

      next();
    } catch (error) {
      next(error);
    }
  };
}
