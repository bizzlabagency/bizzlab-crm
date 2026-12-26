import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { Session } from '../dist/models/session.js';
import { User } from '../dist/models/user.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  for (const model of [User, Session]) {
    await model.createIndexes();
  }

  logger.info('Index selesai dibuat');
} finally {
  await disconnectDatabase();
}
