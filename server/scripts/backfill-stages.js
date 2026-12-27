import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { AuditLog } from '../dist/models/audit-log.js';
import { Prospect } from '../dist/models/prospect.js';
import { Stage } from '../dist/models/stage.js';
import { backfillStages } from '../dist/services/backfill-stages.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  // Index (dan collection) harus ada sebelum data ditulis.
  for (const model of [Stage, AuditLog, Prospect]) {
    await model.createIndexes();
  }

  const result = await backfillStages(logger);
  logger.info(result, 'Backfill stage selesai');

  if (result.failed > 0) process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
