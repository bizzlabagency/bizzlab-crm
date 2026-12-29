
import mongoose, { type HydratedDocument } from 'mongoose';

// Struktur data User di database.
export interface UserFields {
  name: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
}

// Struktur data User yang boleh dikirim ke client.
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

// Dokumen Mongoose, termasuk timestamp otomatis.
export type UserDocument = HydratedDocument<UserFields> & {
  createdAt: Date;
  updatedAt: Date;
};

// Mongoose User Schema.
const userSchema = new mongoose.Schema<UserFields>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    // Password hash tidak diambil secara default.
    // Harus diminta secara eksplisit ketika diperlukan.
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    emailVerifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Model User.
export const User = mongoose.model<UserFields>('User', userSchema);

// Allowlist field yang boleh keluar ke client.
// passwordHash tidak pernah disertakan.
export const toPublicUser = (user: UserDocument): PublicUser => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  emailVerifiedAt: user.emailVerifiedAt ?? null,
  createdAt: user.createdAt,
});
