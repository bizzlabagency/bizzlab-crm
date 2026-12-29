import mongoose, { type Types } from 'mongoose';

export const PROJECT_STATUS_TYPES = ['active', 'completed', 'cancelled'] as const;
export type ProjectStatusType = (typeof PROJECT_STATUS_TYPES)[number];

export interface ProjectStatusFields {
  workspaceId: Types.ObjectId;
  name: string;
  // Nama ternormalisasi untuk mencegah duplikat beda huruf besar/kecil.
  nameKey: string;
  type: ProjectStatusType;
  position: number;
  isDefault?: boolean;
}

const projectStatusSchema = new mongoose.Schema<ProjectStatusFields>(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    nameKey: { type: String, required: true },
    type: { type: String, enum: PROJECT_STATUS_TYPES, required: true },
    position: { type: Number, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

projectStatusSchema.index({ workspaceId: 1, nameKey: 1 }, { unique: true });
projectStatusSchema.index({ workspaceId: 1, position: 1 }, { unique: true });

export const ProjectStatus = mongoose.model<ProjectStatusFields>(
  'ProjectStatus',
  projectStatusSchema,
);