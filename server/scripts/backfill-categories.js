import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Category } from '../dist/models/category.js';
import { Project } from '../dist/models/project.js';
import { Prospect } from '../dist/models/prospect.js';
import { backfillCategories } from '../dist/services/backfill-categories.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  for (const model of [Category, AuditLog, Prospect, Project]) {
    await model.createIndexes();
  }

  const result = await backfillCategories(logger);
  logger.info(result, 'Backfill kategori selesai');

  if (result.failed > 0) process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
