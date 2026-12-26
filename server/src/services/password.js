import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';

// Parameter minimum yang direkomendasikan OWASP untuk Argon2id.
const OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password) => argon2.hash(password, OPTIONS);

// Dipakai saat user tidak ditemukan agar waktu respons login tetap mirip.
const dummyHash = await hashPassword(randomBytes(32).toString('hex'));

export async function verifyPassword(hash, password) {
  const matches = await argon2.verify(hash ?? dummyHash, password);
  return Boolean(hash) && matches;
}
