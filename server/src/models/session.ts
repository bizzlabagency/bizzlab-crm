
import mongoose, {
  type HydratedDocument,
  type Types,
} from 'mongoose';

// Struktur data Session di database.
export interface SessionFields {
  userId: Types.ObjectId;
  accessHash: string;
  accessExpiresAt: Date;
  refreshHash: string;
  usedRefreshHashes: string[];
  expiresAt: Date;
}

// Dokumen Mongoose dengan timestamp otomatis.
export type SessionDocument = HydratedDocument<SessionFields> & {
  createdAt: Date;
  updatedAt: Date;
};

// Mongoose Session Schema.
const sessionSchema = new mongoose.Schema<SessionFields>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    accessHash: {
      type: String,
      required: true,
      unique: true,
    },

    accessExpiresAt: {
      type: Date,
      required: true,
    },

    refreshHash: {
      type: String,
      required: true,
      unique: true,
    },

    // Hash refresh token yang sudah dirotasi,
    // untuk mendeteksi pemakaian ulang.
    usedRefreshHashes: {
      type: [String],
      default: [],
      index: true,
    },

    // Batas umur absolut sesi.
    // Index TTL menghapus dokumen setelah waktu ini.
    expiresAt: {
      type: Date,
      required: true,
      expires: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Model Session.
export const Session = mongoose.model<SessionFields>(
  'Session',
  sessionSchema,
);
