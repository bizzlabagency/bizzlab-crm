import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    accessHash: { type: String, required: true, unique: true },
    accessExpiresAt: { type: Date, required: true },
    refreshHash: { type: String, required: true, unique: true },
    // Hash refresh token yang sudah dirotasi, untuk mendeteksi pemakaian ulang.
    usedRefreshHashes: { type: [String], default: [], index: true },
    // Batas umur absolut sesi. Index TTL menghapus dokumen setelah waktu ini.
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

export const Session = mongoose.model('Session', sessionSchema);
