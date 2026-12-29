import mongoose, { type Types } from 'mongoose';

export const STAGE_TYPES = ['open', 'won', 'lost'] as const;
export type StageType = (typeof STAGE_TYPES)[number];

export interface StageFields {
  workspaceId: Types.ObjectId;
  name: string;
  // Nama ternormalisasi untuk mencegah duplikat beda huruf besar/kecil.
  nameKey: string;
  type: StageType;
  position: number;
  isDefault?: boolean;
}

const stageSchema = new mongoose.Schema<StageFields>(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    nameKey: { type: String, required: true },
    type: { type: String, enum: STAGE_TYPES, required: true },
    position: { type: Number, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

stageSchema.index({ workspaceId: 1, nameKey: 1 }, { unique: true });
stageSchema.index({ workspaceId: 1, position: 1 }, { unique: true });

export const Stage = mongoose.model<StageFields>('Stage', stageSchema);
