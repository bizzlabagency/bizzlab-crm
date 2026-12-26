import mongoose from 'mongoose';

// Field di luar schema diabaikan pada filter query menjadi error, bukan dibuang diam-diam.
// (Dibuang diam-diam bisa membuat filter kosong dan mengembalikan data tenant lain.)
mongoose.set('strictQuery', 'throw');
// Cegah operator injection, mis. { email: { $ne: null } }.
// Operator yang memang sengaja dipakai harus dibungkus mongoose.trusted().
mongoose.set('sanitizeFilter', true);

export async function connectDatabase({ MONGODB_URI, NODE_ENV }, logger) {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB terputus'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB tersambung kembali'));

  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    // Di production, buat index lewat proses deploy/migrasi, bukan saat startup.
    autoIndex: NODE_ENV !== 'production',
  });
  logger.info('MongoDB tersambung');
}

export const disconnectDatabase = () => mongoose.disconnect();

export async function isDatabaseReady() {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    await mongoose.connection.db.admin().command({ ping: 1 }, { timeoutMS: 2000 });
    return true;
  } catch {
    return false;
  }
}
