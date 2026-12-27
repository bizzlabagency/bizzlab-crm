import type { RequestHandler } from 'express';

import { Membership, type Role } from '../models/membership.js';
import { AppError } from '../utils/app-error.js';

declare global {
  namespace Express {
    interface Request {
      workspace?: { id: string; role: Role };
    }
  }
}

// Workspace tidak ada dan bukan anggota dibalas sama (404),
// supaya keberadaan workspace orang lain tidak bocor.
const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

// Dipasang setelah authenticate().
export const requireWorkspace: RequestHandler = async (req, _res, next) => {
  const { workspaceId } = req.params;

  if (typeof workspaceId !== 'string' || !/^[a-f0-9]{24}$/i.test(workspaceId)) {
    throw notFound();
  }

  const membership = await Membership.findOne({
    workspaceId,
    userId: req.user!.id,
  });

  if (!membership) throw notFound();

  req.workspace = { id: workspaceId, role: membership.role };
  next();
};

// Dipasang setelah requireWorkspace.
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.workspace || !roles.includes(req.workspace.role)) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
    }

    next();
  };
