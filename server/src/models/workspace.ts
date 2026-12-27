import mongoose, { type Types } from 'mongoose';

export interface WorkspaceFields {
  name: string;
  slug: string;
  createdBy: Types.ObjectId;
  memberRevision?: number;
}

const workspaceSchema = new mongoose.Schema<WorkspaceFields>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Dinaikkan setiap perubahan anggota agar transaksi berurutan.
    memberRevision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Workspace = mongoose.model<WorkspaceFields>(
  'Workspace',
  workspaceSchema,
);
