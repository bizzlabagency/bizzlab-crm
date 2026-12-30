import mongoose, { type Types } from 'mongoose';

export const INVITE_ROLES = ['admin', 'member'] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

export interface InvitationFields {
  workspaceId: Types.ObjectId;
  email: string;
  role: InviteRole;
  tokenHash: string;
  invitedBy: Types.ObjectId;
  expiresAt: Date;
  acceptedAt: Date | null;
}

const invitationSchema = new mongoose.Schema<InvitationFields>(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    email: { type: String, required: true, lowercase: true, maxlength: 254 },
    role: { type: String, enum: INVITE_ROLES, required: true },
    tokenHash: { type: String, required: true, unique: true },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

invitationSchema.index({ workspaceId: 1, email: 1 });
// Hapus otomatis undangan lama 30 hari setelah kedaluwarsa agar koleksi tetap rapi.
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 86_400 });

export const Invitation = mongoose.model<InvitationFields>(
  'Invitation',
  invitationSchema,
);
