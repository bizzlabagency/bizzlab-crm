import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { getErrorMessage } from '@/features/auth/error-message';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  projectPaymentsQuery,
} from '@/features/payments/api';
import { projectQuery } from '@/features/projects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { useWorkspace } from '@/features/workspace/context';
import { ApiError } from '@/lib/api';

export function PaymentReceiptPrintPage() {
  const { active } = useWorkspace();
  const { projectId = '', paymentId = '' } = useParams();
  return (
    <ReceiptDocument
      key={`${active.id}:${projectId}:${paymentId}`}
      projectId={projectId}
      paymentId={paymentId}
    />
  );
}

function ReceiptDocument({
  projectId,
  paymentId,
}: {
  projectId: string;
  paymentId: string;
}) {
  const { active } = useWorkspace();
  const [printedAt] = useState(() => new Date().toISOString());
  const project = useQuery(projectQuery(active.id, projectId));
  const payments = useQuery(projectPaymentsQuery(active.id, projectId));

  const backLink = (
    <Link to={`/projects/${projectId}`} className="text-sm text-primary underline">
      Kembali ke proyek
    </Link>
  );

  const error = project.error ?? payments.error;
  const missing = error instanceof ApiError && error.status === 404;

  if (missing) {
    return (
      <>
        {backLink}
        <h1 className="mt-4 text-2xl font-semibold">Kwitansi tidak ditemukan</h1>
      </>
    );
  }

  if (error) {
    return (
      <>
        {backLink}
        <p role="alert" className="mt-4 text-sm text-danger">
          {getErrorMessage(error)}
        </p>
      </>
    );
  }

  if (!project.data || !payments.data) {
    return (
      <>
        {backLink}
        <p className="mt-4 text-sm text-muted">Memuat kwitansi…</p>
      </>
    );
  }

  const p = project.data;
  const { summary, payments: rows } = payments.data;
  const payment = rows.find((item) => item.id === paymentId);

  if (!payment) {
    return (
      <>
        {backLink}
        <h1 className="mt-4 text-2xl font-semibold">Kwitansi tidak ditemukan</h1>
        <p className="mt-2 text-sm text-muted">
          Transaksi pembayaran sudah dihapus atau tidak ditemukan pada proyek ini.
        </p>
      </>
    );
  }

  const receiptNo = `KW-${payment.id.slice(-8).toUpperCase()}`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {backLink}
        <Button onClick={() => window.print()}>Cetak / Simpan PDF</Button>
      </div>

      <article className="mx-auto max-w-2xl rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/brand/bizzlab-logo.png"
                alt="BizzLab CRM"
                width={26}
                height={26}
                className="h-6.5 w-6.5 shrink-0 object-contain"
              />
              <p className="text-lg font-semibold text-primary">{active.name}</p>
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">
              Kwitansi Pembayaran
            </h1>
          </div>
          <div className="text-sm sm:text-right">
            <p className="font-mono font-semibold">{receiptNo}</p>
            <p className="mt-1 text-xs text-muted">
              Tanggal bayar: {formatDateTime(payment.paidAt)}
            </p>
          </div>
        </header>

        <dl className="mt-6 grid gap-4 text-sm">
          <div className="grid gap-1 sm:grid-cols-3">
            <dt className="text-muted">Telah diterima dari</dt>
            <dd className="font-medium sm:col-span-2">{p.company || p.name}</dd>
          </div>
          <div className="grid gap-1 sm:grid-cols-3">
            <dt className="text-muted">Untuk pembayaran</dt>
            <dd className="font-medium sm:col-span-2">
              {p.name} — {payment.label}
            </dd>
          </div>
          <div className="grid gap-1 sm:grid-cols-3">
            <dt className="text-muted">Metode pembayaran</dt>
            <dd className="sm:col-span-2">{PAYMENT_METHOD_LABEL[payment.method]}</dd>
          </div>
          {payment.notes && (
            <div className="grid gap-1 sm:grid-cols-3">
              <dt className="text-muted">Catatan</dt>
              <dd className="whitespace-pre-wrap sm:col-span-2">{payment.notes}</dd>
            </div>
          )}
        </dl>

        <div className="mt-6 rounded-lg border border-border bg-canvas/60 p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Jumlah Diterima
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-text">
            {formatRupiah(payment.amount)}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-border pt-4 text-xs">
          <div>
            <p className="text-muted">Nilai proyek</p>
            <p className="mt-0.5 font-semibold tabular-nums">
              {formatRupiah(summary.projectValue)}
            </p>
          </div>
          <div>
            <p className="text-muted">Total dibayar</p>
            <p className="mt-0.5 font-semibold tabular-nums">
              {formatRupiah(summary.totalPaid)}
            </p>
          </div>
          <div>
            <p className="text-muted">Sisa tagihan ({PAYMENT_STATUS_LABEL[summary.paymentStatus]})</p>
            <p className="mt-0.5 font-semibold tabular-nums">
              {formatRupiah(summary.outstandingBalance)}
            </p>
          </div>
        </div>

        <footer className="mt-8 border-t border-border pt-4 text-xs text-muted">
          Dicetak pada {formatDateTime(printedAt)} melalui BizzLab CRM.
        </footer>
      </article>
    </>
  );
}
