import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Project } from '../dist/models/project.js';
import { ProjectStatus } from '../dist/models/project-status.js';
import { backfillProjectStatuses } from '../dist/services/backfill-project-statuses.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  // Index (dan collection) harus ada sebelum data ditulis.
  for (const model of [ProjectStatus, AuditLog, Project]) {
    await model.createIndexes();
  }

  const result = await backfillProjectStatuses(logger);
  logger.info(result, 'Backfill status proyek selesai');

  if (result.failed > 0) process.exitCode = 1;
} finally {
  await disconnectDatabase();
}