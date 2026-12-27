import { z } from 'zod';

import { ROLES } from '../models/membership.js';

export const workspaceBody = z.strictObject({
  name: z.string().trim().min(2).max(100),
});

export type WorkspaceBody = z.infer<typeof workspaceBody>;

export const memberRoleBody = z.strictObject({
  role: z.enum(ROLES),
});

export type MemberRoleBody = z.infer<typeof memberRoleBody>;
