import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { getErrorMessage } from '@/features/auth/error-message';
import { categoriesQuery } from '@/features/categories/api';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  projectPaymentsQuery,
} from '@/features/payments/api';
import {
  PROJECT_CATEGORY_LABEL,
  projectQuery,
  projectStatusesQuery,
} from '@/features/projects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { membersQuery } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';
import { ApiError } from '@/lib/api';

export function ProjectBillingPrintPage() {
  const { active } = useWorkspace();
  const { projectId = '' } = useParams();
  return <BillingDocument key={`${active.id}:${projectId}`} projectId={projectId} />;
}

function BillingDocument({ projectId }: { projectId: string }) {
  const { active } = useWorkspace();
  const [printedAt] = useState(() => new Date().toISOString());
  const project = useQuery(projectQuery(active.id, projectId));
  const payments = useQuery(projectPaymentsQuery(active.id, projectId));
  const statuses = useQuery(projectStatusesQuery(active.id));
  const categories = useQuery(categoriesQuery(active.id, 'project'));
  const members = useQuery(membersQuery(active.id));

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
        <h1 className="mt-4 text-2xl font-semibold">Proyek tidak ditemukan</h1>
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
        <p className="mt-4 text-sm text-muted">Memuat ringkasan tagihan…</p>
      </>
    );
  }

  const p = project.data;
  const { summary, payments: rows } = payments.data;
  const docNumber = `INV-${p.id.slice(-8).toUpperCase()}`;
  const statusName = statuses.data?.find((s) => s.id === p.statusId)?.name ?? '—';
  const categoryName =
    (p.categoryId && categories.data?.find((c) => c.id === p.categoryId)?.name) || '—';
  const ownerName = p.ownerId
    ? (members.data?.find((m) => m.userId === p.ownerId)?.name ?? 'Bukan anggota lagi')
    : 'Belum ditentukan';

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {backLink}
        <Button onClick={() => window.print()}>Cetak / Simpan PDF</Button>
      </div>

      <article className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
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
              Ringkasan Tagihan Proyek
            </h1>
          </div>
          <div className="text-sm sm:text-right">
            <p className="font-mono font-semibold">{docNumber}</p>
            <p className="mt-1 text-xs text-muted">
              Dicetak {formatDateTime(printedAt)}
            </p>
          </div>
        </header>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Nama proyek</dt>
            <dd className="font-medium">{p.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Perusahaan / Klien</dt>
            <dd className="font-medium">{p.company || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Kategori &amp; tipe kontrak</dt>
            <dd>
              {categoryName} · {PROJECT_CATEGORY_LABEL[p.category]}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Status &amp; penanggung jawab</dt>
            <dd>
              {statusName} · {ownerName}
            </dd>
          </div>
        </dl>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-lg border border-border bg-canvas/50 p-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted">Status pembayaran</p>
            <p className="mt-1 font-semibold">{PAYMENT_STATUS_LABEL[summary.paymentStatus]}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Nilai proyek</p>
            <p className="mt-1 font-semibold tabular-nums">
              {formatRupiah(summary.projectValue)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Total dibayar</p>
            <p className="mt-1 font-semibold tabular-nums">
              {formatRupiah(summary.totalPaid)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Sisa tagihan</p>
            <p className="mt-1 font-semibold tabular-nums">
              {formatRupiah(summary.outstandingBalance)}
            </p>
          </div>
        </div>

        <section className="mt-6">
          <h2 className="text-sm font-semibold">Rincian Pembayaran</h2>
          {summary.category === 'pro_bono' ? (
            <p className="mt-2 text-sm text-muted">
              Proyek ini berstatus Pro Bono (nilai Rp0, status pembayaran N/A, tidak ada kewajiban pembayaran kontrak).
            </p>
          ) : rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Belum ada transaksi pembayaran tercatat.</p>
          ) : (
            <table className="mt-3 w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="py-2 pr-3 font-medium">No</th>
                  <th className="py-2 pr-3 font-medium">Termin</th>
                  <th className="py-2 pr-3 font-medium">Tanggal</th>
                  <th className="py-2 pr-3 font-medium">Metode</th>
                  <th className="py-2 text-right font-medium">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-3 tabular-nums">{idx + 1}</td>
                    <td className="py-2 pr-3">
                      <span className="block font-medium">{item.label}</span>
                      {item.notes && (
                        <span className="block text-xs text-muted">{item.notes}</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {formatDateTime(item.paidAt)}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {PAYMENT_METHOD_LABEL[item.method]}
                    </td>
                    <td className="py-2 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatRupiah(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border font-semibold">
                  <td colSpan={4} className="py-2.5 pr-3 text-right">
                    Total dibayar
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {formatRupiah(summary.totalPaid)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={4} className="py-1 pr-3 text-right text-muted">
                    Sisa tagihan
                  </td>
                  <td className="py-1 text-right font-semibold tabular-nums">
                    {formatRupiah(summary.outstandingBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </section>

        <footer className="mt-8 border-t border-border pt-4 text-xs text-muted">
          Dokumen ini dihasilkan secara otomatis oleh BizzLab CRM untuk workspace {active.name}.
        </footer>
      </article>
    </>
  );
}
