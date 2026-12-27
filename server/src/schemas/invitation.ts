import { z } from 'zod';

import { INVITE_ROLES } from '../models/invitation.js';

export const inviteBody = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  role: z.enum(INVITE_ROLES),
});

export const acceptBody = z.strictObject({
  token: z.string().min(20).max(100),
});

export type InviteBody = z.infer<typeof inviteBody>;
export type AcceptBody = z.infer<typeof acceptBody>;
