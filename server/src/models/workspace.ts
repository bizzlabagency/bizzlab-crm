import mongoose, { type Types } from 'mongoose';

export interface WorkspaceFields {
  name: string;
  slug: string;
  createdBy: Types.ObjectId;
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
  },
  { timestamps: true },
);

export const Workspace = mongoose.model<WorkspaceFields>(
  'Workspace',
  workspaceSchema,
);
