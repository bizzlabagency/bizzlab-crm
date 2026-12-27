import { z } from 'zod';

export const workspaceBody = z.strictObject({
  name: z.string().trim().min(2).max(100),
});

export type WorkspaceBody = z.infer<typeof workspaceBody>;
