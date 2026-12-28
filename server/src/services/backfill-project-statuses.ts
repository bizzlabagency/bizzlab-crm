import mongoose from 'mongoose';
import type { Logger } from 'pino';

import { Workspace } from '../models/workspace.js';
import { initializeDefaultProjectStatuses } from './project-statuses.js';
import { lockWorkspace } from './workspace-lock.js';

// Satu transaksi per workspace: kegagalan satu workspace tidak membatalkan
// yang lain, dan aman dijalankan ulang.
export async function backfillProjectStatuses(logger: Logger) {
  const result = { initialized: 0, skipped: 0, failed: 0 };

  for await (const { _id } of Workspace.find().select('_id').cursor()) {
    try {
      let initialized = false;

      await mongoose.connection.transaction(async (session) => {
        await lockWorkspace(_id, session);
        initialized = await initializeDefaultProjectStatuses({
          workspaceId: _id,
          actorId: null,
          source: 'backfill',
          session,
        });
      });

      result[initialized ? 'initialized' : 'skipped'] += 1;
    } catch (error: unknown) {
      result.failed += 1;
      logger.error({ err: error, workspaceId: _id.toString() }, 'Backfill status proyek gagal');
    }
  }

  return result;
}