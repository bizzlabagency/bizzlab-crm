import { loadEnv } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/db/mongoose.js';
import { Session } from '../src/models/session.js';
import { User } from '../src/models/user.js';
import { createLogger } from '../src/utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);
try {
  for (const model of [User, Session]) await model.createIndexes();
  logger.info('Index selesai dibuat');
} finally {
  await disconnectDatabase();
}