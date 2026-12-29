import mongoose, { type Types } from 'mongoose';

export const CATEGORY_SCOPES = ['prospect', 'project'] as const;
export type CategoryScope = (typeof CATEGORY_SCOPES)[number];

export interface CategoryFields {
  workspaceId: Types.ObjectId;
  scope: CategoryScope;
  name: string;
  // Nama ternormalisasi untuk mencegah duplikat beda huruf besar/kecil dalam scope yang sama.
  nameKey: string;
  position: number;
  isDefault?: boolean;
}

const categorySchema = new mongoose.Schema<CategoryFields>(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    scope: { type: String, enum: CATEGORY_SCOPES, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, required: true },
    position: { type: Number, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

categorySchema.index({ workspaceId: 1, scope: 1, nameKey: 1 }, { unique: true });
categorySchema.index({ workspaceId: 1, scope: 1, position: 1 }, { unique: true });

export const Category = mongoose.model<CategoryFields>('Category', categorySchema);
