import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import {
  PAYMENT_METHOD_LABEL,
  type Payment,
  type PaymentInput,
  type PaymentMethod,
} from '@/features/payments/api';
import { formatDateTime, formatRupiah, toLocalInput } from '@/features/prospects/format';

const selectClass = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm';

interface Props {
  payment: Payment | null;
  maxAmount: number;
  isSaving: boolean;
  error: string | null;
  onSubmit: (input: PaymentInput) => void;
  onCancel: () => void;
}

export function PaymentForm({
  payment,
  maxAmount,
  isSaving,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const [method, setMethod] = useState<PaymentMethod>(payment?.method ?? 'bank_transfer');
  const [defaultPaidAt] = useState(() =>
    toLocalInput(payment?.paidAt ?? new Date().toISOString()),
  );

  return (
    <form
      className="mt-4 grid gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = (key: string) => String(data.get(key) ?? '').trim();

        onSubmit({
          label: text('label'),
          amount: Number(text('amount')),
          paidAt: new Date(text('paidAt')).toISOString(),
          method,
          notes: text('notes'),
        });
      }}
    >
      <TextField
        label="Label / Termin"
        name="label"
        required
        maxLength={100}
        placeholder="Mis. DP, Termin 1, Pelunasan"
        defaultValue={payment?.label}
      />

      <TextField
        label="Nominal (Rp)"
        name="amount"
        type="number"
        required
        min={1}
        max={maxAmount > 0 ? maxAmount : undefined}
        step={1}
        inputMode="numeric"
        defaultValue={payment?.amount ?? ''}
        hint={`Maksimal ${formatRupiah(maxAmount)}`}
      />

      <TextField
        label="Tanggal pembayaran"
        name="paidAt"
        type="datetime-local"
        required
        defaultValue={defaultPaidAt}
      />

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Metode pembayaran</span>
        <select
          className={selectClass}
          value={method}
          onChange={(e) => setMethod(e.target.value as PaymentMethod)}
        >
          {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-medium sm:col-span-2">
        <span className="mb-1.5 block">Catatan</span>
        <textarea
          name="notes"
          maxLength={1000}
          rows={3}
          defaultValue={payment?.notes ?? ''}
          placeholder="Opsional, mis. nomor referensi transfer"
          className="w-full rounded-lg border border-border bg-surface p-3 text-sm focus:border-primary focus:outline-2 focus:outline-primary-soft"
        />
      </label>

      {payment && (
        <p className="text-xs text-muted sm:col-span-2">
          Dicatat {formatDateTime(payment.createdAt)}. Diubah {formatDateTime(payment.updatedAt)}.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" isLoading={isSaving}>
          Simpan
        </Button>
      </div>
    </form>
  );
}