// Reset password untuk development lokal. Jangan dipakai di production.
// Pemakaian: npm run dev:reset-password -- email@contoh.com
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { Session } from '../dist/models/session.js';
import { User } from '../dist/models/user.js';
import { registerBody } from '../dist/schemas/auth.js';
import { hashPassword } from '../dist/services/password.js';
import { createLogger } from '../dist/utils/logger.js';

const env = loadEnv();

function fail(message) {
  console.error(message);
  process.exit(1);
}

// Dua pengaman: mode development dan database di mesin sendiri.
if (env.NODE_ENV !== 'development') fail('Hanya untuk NODE_ENV=development.');
if (!/^mongodb:\/\/([^@/]*@)?(127\.0\.0\.1|localhost)(:\d+)?(\/|\?|$)/.test(env.MONGODB_URI)) {
  fail('Hanya untuk MongoDB lokal (localhost atau 127.0.0.1).');
}

const email = process.argv[2]?.trim().toLowerCase();
if (!email) fail('Pemakaian: npm run dev:reset-password -- email@contoh.com');

// Input disembunyikan agar password tidak tampil atau masuk riwayat shell.
let muted = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });
const answer = rl.question('Password baru (minimal 12 karakter): ');
muted = true;
const password = await answer;
rl.close();
process.stdout.write('\n');

const parsed = registerBody.shape.password.safeParse(password);
if (!parsed.success) fail(parsed.error.issues[0].message);

await connectDatabase(env, createLogger(env));

try {
  const user = await User.findOneAndUpdate(
    { email },
    { passwordHash: await hashPassword(parsed.data) },
  );

  if (!user) {
    console.error('User tidak ditemukan.');
    process.exitCode = 1;
  } else {
    // Sesi lama dicabut supaya harus login ulang.
    await Session.deleteMany({ userId: user._id });
    console.log('Password diganti. Semua sesi user ini dicabut.');
  }
} finally {
  await disconnectDatabase();
}
