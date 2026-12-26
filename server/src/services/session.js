import { createHmac, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { Session } from '../models/session.js';

const MAX_USED_HASHES = 500;

export function createSessionService(env) {
  // Database hanya menyimpan HMAC token, bukan token asli.
  const hash = (token) => createHmac('sha256', env.SESSION_SECRET).update(token).digest('hex');
  const newToken = () => randomBytes(32).toString('base64url');
  const after = (ms) => new Date(Date.now() + ms);
  const now = () => mongoose.trusted({ $gt: new Date() });

  function issueTokens() {
    const accessToken = newToken();
    const refreshToken = newToken();
    return {
      tokens: { accessToken, refreshToken },
      fields: {
        accessHash: hash(accessToken),
        accessExpiresAt: after(env.ACCESS_TOKEN_TTL_MINUTES * 60_000),
        refreshHash: hash(refreshToken),
      },
    };
  }

  return {
    async create(userId) {
      const { tokens, fields } = issueTokens();
      const expiresAt = after(env.SESSION_TTL_DAYS * 86_400_000);
      await Session.create({ userId, expiresAt, ...fields });
      return { ...tokens, expiresAt };
    },

findByAccessToken(token) {
  return Session.findOne({
    accessHash: hash(token),
    accessExpiresAt: now(),
    expiresAt: now(),
  }).populate('userId');
},

    // Rotasi atomik: satu refresh token hanya bisa dipakai satu kali.
    async rotate(refreshToken) {
      const oldHash = hash(refreshToken);
      const { tokens, fields } = issueTokens();
      const session = await Session.findOneAndUpdate(
        { refreshHash: oldHash, expiresAt: now() },
        { $set: fields, $push: { usedRefreshHashes: { $each: [oldHash], $slice: -MAX_USED_HASHES } } },
        { returnDocument: 'after' },
      );
      if (session) return { ...tokens, expiresAt: session.expiresAt };

      // Token lama dipakai lagi: anggap dicuri, hapus seluruh sesinya.
      const reused = await Session.findOneAndDelete({ usedRefreshHashes: oldHash });
      return reused ? { reused: true, userId: reused.userId } : null;
    },

    async revoke({ accessToken, refreshToken }) {
      const filters = [];
      if (accessToken) filters.push({ accessHash: hash(accessToken) });
      if (refreshToken) {
        const h = hash(refreshToken);
        filters.push({ refreshHash: h }, { usedRefreshHashes: h });
      }
      for (const filter of filters) await Session.deleteOne(filter);
    },
  };
}
