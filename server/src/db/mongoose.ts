
import mongoose from 'mongoose';
import type { AppEnv } from '../config/env.js';
import type { Logger } from 'pino';

// Field di luar schema pada filter query akan menghasilkan error,
// bukan dibuang diam-diam. Ini mencegah filter kosong yang berpotensi
// mengembalikan data tenant lain.
mongoose.set('strictQuery', 'throw');

// Cegah operator injection, misalnya:
// { email: { $ne: null } }
//
// Operator yang memang sengaja digunakan harus dibungkus
// dengan mongoose.trusted().
mongoose.set('sanitizeFilter', true);

export async function connectDatabase(
  { MONGODB_URI, NODE_ENV }: Pick<AppEnv, 'MONGODB_URI' | 'NODE_ENV'>,
  logger: Logger
): Promise<void> {
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB terputus');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB tersambung kembali');
  });

  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,

    // Di production, buat index melalui proses deploy/migrasi,
    // bukan saat startup.
    autoIndex: NODE_ENV !== 'production',
  });

  // Hanya nama database. URI tidak dicatat karena bisa berisi kredensial.
  const database = mongoose.connection.name;
  logger.info({ database }, `MongoDB tersambung (database: ${database})`);
}

export const disconnectDatabase = (): Promise<void> => {
  return mongoose.disconnect();
};

export async function isDatabaseReady(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1) {
    return false;
  }

  // Periksa keberadaan database sebelum menjalankan ping.
  // Mongoose mendefinisikan connection.db sebagai possibly undefined.
  const db = mongoose.connection.db;

  if (!db) {
    return false;
  }

  try {
    await db.admin().command(
      { ping: 1 },
      { timeoutMS: 2000 }
    );

    return true;
  } catch {
    return false;
  }
}
