import mongoose, { type Types } from 'mongoose';

export const PROJECT_CATEGORIES = ['regular', 'pro_bono'] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

// Setiap penulisan WAJIB berada dalam transaksi yang memanggil
// lockWorkspace(), supaya tidak bentrok dengan perubahan status, kategori, atau konversi ganda.
export interface ProjectFields {
  workspaceId: Types.ObjectId;
  statusId: Types.ObjectId;
  categoryId: Types.ObjectId | null;
  prospectId: Types.ObjectId | null;
  name: string;
  company: string;
  description: string;
  category: ProjectCategory;
  // Rupiah utuh (integer), tanpa desimal. Wajib 0 jika category = 'pro_bono'.
  value: number;
  currency: 'IDR';
  // Penanggung jawab, bukan pembatas visibilitas.
  ownerId: Types.ObjectId | null;
  version: number;
  createdBy: Types.ObjectId;
  deletedAt: Date | null;
}

const ObjectId = mongoose.Schema.Types.ObjectId;
const text = (maxlength: number) => ({ type: String, default: '', trim: true, maxlength });

const projectSchema = new mongoose.Schema<ProjectFields>(
  {
    workspaceId: { type: ObjectId, ref: 'Workspace', required: true },
    statusId: { type: ObjectId, ref: 'ProjectStatus', required: true },
    categoryId: { type: ObjectId, ref: 'Category', default: null },
    prospectId: { type: ObjectId, ref: 'Prospect', default: null },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    company: text(150),
    description: text(2000),
    category: { type: String, enum: PROJECT_CATEGORIES, default: 'regular', required: true },
    value: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },
    currency: { type: String, enum: ['IDR'], default: 'IDR' },
    ownerId: { type: ObjectId, ref: 'User', default: null },
    version: { type: Number, default: 0 },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

projectSchema.pre('validate', function () {
  if (this.category === 'pro_bono' && this.value !== 0) {
    this.invalidate('value', 'Proyek Pro Bono harus memiliki nilai Rp0');
  }
});

projectSchema.index({ workspaceId: 1, deletedAt: 1, updatedAt: -1 });
projectSchema.index({ workspaceId: 1, statusId: 1 });
projectSchema.index({ workspaceId: 1, categoryId: 1 });
projectSchema.index({ workspaceId: 1, ownerId: 1 });
projectSchema.index({ workspaceId: 1, category: 1 });
// Satu prospek maksimal hanya bisa dikonversi menjadi satu proyek selamanya
// (termasuk proyek yang sudah di-soft-delete).
projectSchema.index(
  { workspaceId: 1, prospectId: 1 },
  {
    unique: true,
    partialFilterExpression: { prospectId: { $type: 'objectId' } },
  },
);

export const Project = mongoose.model<ProjectFields>(
  'Project',
  projectSchema,
);