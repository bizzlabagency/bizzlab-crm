import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase, isDatabaseReady } from './db/mongoose.js';
import { createLogger } from './utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

try {
  await connectDatabase(env, logger);
} catch (err) {
  logger.fatal({ err }, 'Gagal tersambung ke MongoDB');
  process.exit(1);
}

const app = createApp({ env, logger, isReady: isDatabaseReady });
const server = app.listen(env.PORT, (err) => {
  if (err) {
    logger.fatal({ err }, 'Gagal menjalankan server');
    process.exit(1);
  }
  logger.info(`API berjalan di port ${env.PORT}`);
});

let shuttingDown = false;
function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutdown dimulai');
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(async () => {
    await disconnectDatabase();
    process.exit(exitCode);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => {
  logger.fatal({ err }, 'Unhandled rejection');
  shutdown('unhandledRejection', 1);
});
