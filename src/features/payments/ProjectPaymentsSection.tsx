import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  paymentApi,
  paymentsKey,
  projectPaymentsQuery,
  type Payment,
  type PaymentInput,
} from '@/features/payments/api';
import { PaymentForm } from '@/features/payments/PaymentForm';
import { projectsKey } from '@/features/projects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { useWorkspace } from '@/features/workspace/context';

type Editing = Payment | 'new' | null;

export function ProjectPaymentsSection({ projectId }: { projectId: string }) {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const query = useQuery(projectPaymentsQuery(active.id, projectId));
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<Payment | null>(null);
  const canManage = active.role !== 'member';
  const current = editing === 'new' ? null : editing;

  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: paymentsKey(active.id) }),
      client.invalidateQueries({ queryKey: projectsKey(active.id) }),
    ]);

  const save = useMutation({
    mutationFn: ({ target, input }: { target: Payment | null; input: PaymentInput }) =>
      target
        ? paymentApi.update(active.id, projectId, target.id, {
            ...input,
            version: target.version,
          })
        : paymentApi.create(active.id, projectId, input),
    onSuccess: async () => {
      setEditing(null);
      toast.success('Pembayaran disimpan');
      await refresh();
    },
    onError: refresh,
  });

  const remove = useMutation({
    mutationFn: (p: Payment) => paymentApi.remove(active.id, projectId, p.id),
    onSuccess: async () => {
      setRemoving(null);
      toast.success('Pembayaran dihapus');
      await refresh();
    },
    onError: (error) => {
      setRemoving(null);
      toast.error(getErrorMessage(error));
    },
  });

  const open = (next: Editing) => {
    save.reset();
    setEditing(next);
  };

  if (query.isPending) {
    return (
      <section className="mt-6 border-t border-border pt-4">
        <h2 className="font-semibold">Pembayaran</h2>
        <p className="mt-2 text-sm text-muted">Memuat…</p>
      </section>
    );
  }

  if (query.error || !query.data) {
    return (
      <section className="mt-6 border-t border-border pt-4">
        <h2 className="font-semibold">Pembayaran</h2>
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-danger">
          <p>{getErrorMessage(query.error)}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        </div>
      </section>
    );
  }

  const { summary, payments } = query.data;
  const isProBono = summary.category === 'pro_bono';
  const canAddPayment =
    canManage && !isProBono && summary.projectValue > 0 && summary.outstandingBalance > 0;
  const maxAmount = current
    ? summary.outstandingBalance + current.amount
    : summary.outstandingBalance;

  return (
    <section className="mt-6 border-t border-border pt-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Pembayaran</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/projects/${projectId}/billing`}
            className="text-sm font-medium text-primary underline"
          >
            Cetak tagihan
          </Link>
          {canAddPayment && (
            <Button onClick={() => open('new')}>Catat pembayaran</Button>
          )}
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card className="p-4 sm:p-4">
          <p className="text-xs text-muted">Status pembayaran</p>
          <p className="mt-1 text-lg font-semibold">
            {PAYMENT_STATUS_LABEL[summary.paymentStatus]}
          </p>
        </Card>
        <Card className="p-4 sm:p-4">
          <p className="text-xs text-muted">Nilai proyek</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatRupiah(summary.projectValue)}
          </p>
        </Card>
        <Card className="p-4 sm:p-4">
          <p className="text-xs text-muted">Total dibayar</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatRupiah(summary.totalPaid)}
          </p>
        </Card>
        <Card className="p-4 sm:p-4">
          <p className="text-xs text-muted">Sisa tagihan</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatRupiah(summary.outstandingBalance)}
          </p>
        </Card>
      </div>

      {isProBono ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          Proyek Pro Bono tidak memiliki kewajiban pembayaran (status N/A, sisa tagihan Rp0).
        </p>
      ) : summary.projectValue === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          Nilai proyek masih Rp0. Ubah nilai proyek terlebih dahulu untuk mencatat pembayaran.
        </p>
      ) : (
        <DataTable<Payment>
          caption="Riwayat pembayaran proyek"
          rows={payments}
          rowKey={(p) => p.id}
          empty={
            <EmptyState
              title="Belum ada pembayaran"
              description={
                canManage
                  ? 'Catat DP atau termin pembayaran pertama untuk proyek ini.'
                  : 'Belum ada pembayaran yang tercatat untuk proyek ini.'
              }
            />
          }
          columns={[
            {
              header: 'Termin',
              cell: (p) => (
                <div>
                  <span className="block font-medium">{p.label}</span>
                  {p.notes && <span className="block text-xs text-muted">{p.notes}</span>}
                </div>
              ),
            },
            { header: 'Tanggal', cell: (p) => formatDateTime(p.paidAt) },
            { header: 'Metode', cell: (p) => PAYMENT_METHOD_LABEL[p.method] },
            { header: 'Nominal', align: 'right', cell: (p) => formatRupiah(p.amount) },
            {
              header: 'Aksi',
              align: 'right' as const,
              cell: (p: Payment) => (
                <div className="flex items-center justify-end gap-2">
                  <Link
                    to={`/projects/${projectId}/payments/${p.id}/receipt`}
                    className="text-sm font-medium text-primary underline"
                  >
                    Kwitansi
                  </Link>
                  {canManage && (
                    <>
                      <Button
                        variant="secondary"
                        aria-label={`Ubah ${p.label}`}
                        onClick={() => open(p)}
                      >
                        Ubah
                      </Button>
                      <Button
                        variant="secondary"
                        aria-label={`Hapus ${p.label}`}
                        onClick={() => setRemoving(p)}
                      >
                        Hapus
                      </Button>
                    </>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      <Modal
        wide
        open={editing !== null}
        title={current ? 'Ubah pembayaran' : 'Catat pembayaran'}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <PaymentForm
            key={current?.id ?? 'new'}
            payment={current}
            maxAmount={maxAmount}
            isSaving={save.isPending}
            error={save.error ? getErrorMessage(save.error) : null}
            onSubmit={(input) => save.mutate({ target: current, input })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal
        open={removing !== null}
        title={`Hapus pembayaran ${removing?.label ?? ''}?`}
        onClose={() => setRemoving(null)}
      >
        <p className="mt-2 text-sm text-muted">
          Pembayaran akan dibatalkan dan sisa tagihan proyek akan dihitung ulang.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoving(null)}>
            Batal
          </Button>
          <Button
            variant="danger"
            isLoading={remove.isPending}
            onClick={() => removing && remove.mutate(removing)}
          >
            Hapus
          </Button>
        </div>
      </Modal>
    </section>
  );
}