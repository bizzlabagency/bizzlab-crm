import mongoose, { type Types } from 'mongoose';

export const PAYMENT_METHODS = [
  'bank_transfer',
  'cash',
  'e_wallet',
  'qris',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['n_a', 'unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// Setiap penulisan WAJIB berada dalam transaksi yang memanggil
// lockWorkspace(), supaya tidak bentrok dengan perubahan nilai proyek atau overpayment.
export interface PaymentFields {
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  label: string;
  // Rupiah utuh (integer >= 1), tanpa desimal.
  amount: number;
  currency: 'IDR';
  paidAt: Date;
  method: PaymentMethod;
  notes: string;
  version: number;
  createdBy: Types.ObjectId;
  deletedAt: Date | null;
}

const ObjectId = mongoose.Schema.Types.ObjectId;

const paymentSchema = new mongoose.Schema<PaymentFields>(
  {
    workspaceId: { type: ObjectId, ref: 'Workspace', required: true },
    projectId: { type: ObjectId, ref: 'Project', required: true },
    label: { type: String, required: true, trim: true, maxlength: 100 },
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    currency: { type: String, enum: ['IDR'], default: 'IDR' },
    paidAt: { type: Date, required: true },
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'bank_transfer',
      required: true,
    },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    version: { type: Number, default: 0 },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

paymentSchema.index({ workspaceId: 1, projectId: 1, deletedAt: 1, paidAt: -1 });
paymentSchema.index({ workspaceId: 1, deletedAt: 1, paidAt: -1 });

export const Payment = mongoose.model<PaymentFields>('Payment', paymentSchema);