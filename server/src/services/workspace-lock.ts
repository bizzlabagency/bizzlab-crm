import type { ClientSession, Types } from 'mongoose';

import { Workspace } from '../models/workspace.js';

// Membuat perubahan bersamaan pada satu workspace berurutan: transaksi yang
// bentrok diulang dengan data terbaru. Sama dengan kunci kelola anggota.
export async function lockWorkspace(
  workspaceId: string | Types.ObjectId,
  session: ClientSession,
): Promise<void> {
  await Workspace.updateOne(
    { _id: workspaceId },
    { $inc: { memberRevision: 1 } },
    { session },
  );
}
