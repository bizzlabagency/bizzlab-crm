
import type { Server } from 'node:http';

import { createApp } from './app.js';
import { loadEnv } from './config/env.js';

import {
  connectDatabase,
  disconnectDatabase,
  isDatabaseReady,
} from './db/mongoose.js';

import { createLogger } from './utils/logger.js';

const env = loadEnv();
const logger = createLogger(env);

// Connect database before starting the HTTP server.
try {
  await connectDatabase(env, logger);
} catch (error: unknown) {
  logger.fatal(
    { err: error },
    'Gagal tersambung ke MongoDB',
  );

  process.exit(1);
}

const app = createApp({
  env,
  logger,
  isReady: isDatabaseReady,
});

const server: Server = app.listen(
  env.PORT,
  (error?: Error) => {
    if (error) {
      logger.fatal(
        { err: error },
        'Gagal menjalankan server',
      );

      process.exit(1);
    }

    logger.info(`API berjalan di port ${env.PORT}`);
  },
);

// Graceful shutdown.
let shuttingDown = false;

function shutdown(
  signal: string,
  exitCode = 0,
): void {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  logger.info(
    { signal },
    'Shutdown dimulai',
  );

  const forceExit = setTimeout(() => {
    process.exit(1);
  }, 10_000);

  forceExit.unref();

  server.close(async () => {
    try {
      await disconnectDatabase();
      process.exit(exitCode);
    } catch (error: unknown) {
      logger.fatal(
        { err: error },
        'Gagal memutus koneksi database',
      );

      process.exit(1);
    }
  });
}

// Process signals.
process.on('SIGINT', () => {
  shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});

// Handle unhandled promise rejections.
process.on('unhandledRejection', (error: unknown) => {
  logger.fatal(
    { err: error },
    'Unhandled rejection',
  );

  shutdown('unhandledRejection', 1);
});
