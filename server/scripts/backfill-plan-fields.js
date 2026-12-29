import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { backfillPlanFields } from '../dist/services/backfill-plan-fields.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  const stats = await backfillPlanFields();
  logger.info(stats, 'Backfill plan fields selesai');
} finally {
  await disconnectDatabase();
}
