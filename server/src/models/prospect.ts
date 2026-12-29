import mongoose, { type Types } from 'mongoose';

// Setiap penulisan WAJIB berada dalam transaksi yang memanggil
// lockWorkspace(), supaya tidak bentrok dengan penghapusan stage atau kategori.
export interface ProspectFields {
  workspaceId: Types.ObjectId;
  stageId: Types.ObjectId;
  categoryId: Types.ObjectId | null;
  name: string;
  company: string;
  email: string;
  phone: string;
  // Rupiah utuh (integer), tanpa desimal.
  value: number;
  currency: 'IDR';
  // Penanggung jawab, bukan pembatas visibilitas.
  ownerId: Types.ObjectId | null;
  nextFollowUpAt: Date | null;
  version: number;
  createdBy: Types.ObjectId;
  deletedAt: Date | null;
}

const ObjectId = mongoose.Schema.Types.ObjectId;
const text = (maxlength: number) => ({ type: String, default: '', trim: true, maxlength });

const prospectSchema = new mongoose.Schema<ProspectFields>(
  {
    workspaceId: { type: ObjectId, ref: 'Workspace', required: true },
    stageId: { type: ObjectId, ref: 'Stage', required: true },
    categoryId: { type: ObjectId, ref: 'Category', default: null },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    company: text(150),
    email: text(254),
    phone: text(30),
    value: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },
    currency: { type: String, enum: ['IDR'], default: 'IDR' },
    ownerId: { type: ObjectId, ref: 'User', default: null },
    nextFollowUpAt: { type: Date, default: null },
    version: { type: Number, default: 0 },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

prospectSchema.index({ workspaceId: 1, deletedAt: 1, updatedAt: -1 });
prospectSchema.index({ workspaceId: 1, stageId: 1 });
prospectSchema.index({ workspaceId: 1, categoryId: 1 });
prospectSchema.index({ workspaceId: 1, ownerId: 1 });

export const Prospect = mongoose.model<ProspectFields>(
  'Prospect',
  prospectSchema,
);
