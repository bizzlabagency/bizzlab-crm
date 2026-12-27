import mongoose, { type Types } from 'mongoose';

export const ROLES = ['owner', 'admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

export interface MembershipFields {
  workspaceId: Types.ObjectId;
  userId: Types.ObjectId;
  role: Role;
}

const membershipSchema = new mongoose.Schema<MembershipFields>(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: { type: String, enum: ROLES, required: true },
  },
  { timestamps: true },
);

// Satu user hanya punya satu membership per workspace.
membershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export const Membership = mongoose.model<MembershipFields>(
  'Membership',
  membershipSchema,
);
