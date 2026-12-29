import mongoose from 'mongoose';
import type { Logger } from 'pino';

import { Project } from '../models/project.js';
import { Prospect } from '../models/prospect.js';
import { Workspace } from '../models/workspace.js';
import {
  initializeDefaultCategories,
  resolveDefaultCategoryId,
} from './categories.js';
import { lockWorkspace } from './workspace-lock.js';

// Idempoten: mengisi kategori default untuk workspace lama sekaligus
// memasukkan prospect & project lama yang belum berkategori ke 'General'.
export async function backfillCategories(logger: Logger) {
  const result = {
    initialized: 0,
    skipped: 0,
    prospectsUpdated: 0,
    projectsUpdated: 0,
    failed: 0,
  };

  for await (const { _id } of Workspace.find().select('_id').cursor()) {
    try {
      let initialized = false;
      let prospectsCount = 0;
      let projectsCount = 0;

      await mongoose.connection.transaction(async (session) => {
        await lockWorkspace(_id, session);
        initialized = await initializeDefaultCategories({
          workspaceId: _id,
          actorId: null,
          source: 'backfill',
          session,
        });

        const generalProspectId = await resolveDefaultCategoryId(_id, 'prospect', session);
        const generalProjectId = await resolveDefaultCategoryId(_id, 'project', session);

        const prospectRes = await Prospect.updateMany(
          { workspaceId: _id, categoryId: null },
          { $set: { categoryId: generalProspectId } },
          { session },
        );
        const projectRes = await Project.updateMany(
          { workspaceId: _id, categoryId: null },
          { $set: { categoryId: generalProjectId } },
          { session },
        );

        prospectsCount = prospectRes.modifiedCount;
        projectsCount = projectRes.modifiedCount;
      });

      result[initialized ? 'initialized' : 'skipped'] += 1;
      result.prospectsUpdated += prospectsCount;
      result.projectsUpdated += projectsCount;
    } catch (error: unknown) {
      result.failed += 1;
      logger.error({ err: error, workspaceId: _id.toString() }, 'Backfill kategori gagal');
    }
  }

  return result;
}
