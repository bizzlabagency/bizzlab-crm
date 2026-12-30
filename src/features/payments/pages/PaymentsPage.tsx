import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FolderKanban, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { CategoryBadge, StatusBadge } from '@/components/ui/SemanticBadge';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { downloadWorkspaceCsv } from '@/features/exports/download';
import {
  PAYMENT_STATUS_LABEL,
  workspacePaymentsQuery,
  type WorkspacePaymentItem,
} from '@/features/payments/api';
import { PROJECT_CATEGORY_LABEL } from '@/features/projects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { useWorkspace } from '@/features/workspace/context';
import {
  isEnhancedTheme,
  resolveContractTone,
  resolvePaymentStatusTone,
} from '@/lib/semantic-badges';

export function PaymentsPage() {
  const { active } = useWorkspace();
  // key: filter tidak terbawa ke workspace lain.
  return <Payments key={active.id} />;
}

function Payments() {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const enhanced = isEnhancedTheme(user?.theme);
  const [params, setParams] = useSearchParams();
  const filters = {
    q: params.get('q') ?? '',
    paymentStatus: params.get('paymentStatus') ?? '',
    category: params.get('category') ?? '',
    sort: params.get('sort') ?? 'updated',
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
  };

  const setFilters = (change: (f: typeof filters) => typeof filters) => {
    const next = change(filters);
    setParams(
      Object.entries(next)
        .filter(
          ([key, value]) =>
            value !== '' &&
            !(key === 'page' && value === 1) &&
            !(key === 'sort' && value === 'updated'),
        )
        .map(([key, value]): [string, string] => [key, String(value)]),
      { replace: true },
    );
  };

  const list = useQuery(workspacePaymentsQuery(active.id, filters));
  const [exporting, setExporting] = useState(false);
  const summary = list.data?.summary;
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.limit ?? 20)));
  const filtered =
    filters.q !== '' || filters.paymentStatus !== '' || filters.category !== '';

  const exportCsv = async () => {
    setExporting(true);
    const q = new URLSearchParams({ sort: filters.sort });
    if (filters.q) q.set('q', filters.q);
    if (filters.paymentStatus) q.set('paymentStatus', filters.paymentStatus);
    if (filters.category) q.set('category', filters.category);
    await downloadWorkspaceCsv(
      `/workspaces/${active.id}/exports/payments?${q}`,
      'bizzlab-payments.csv',
    );
    setExporting(false);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Pembayaran</h1>
        <div className="flex items-center gap-3">
          <Link to="/projects" className="text-sm font-medium text-primary underline">
            Buka proyek
          </Link>
          {active.role !== 'member' && (
            <Button variant="secondary" isLoading={exporting} onClick={() => void exportCsv()}>
              Export CSV
            </Button>
          )}
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-muted">Total nilai proyek</p>
            {enhanced && (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <FolderKanban size={16} aria-hidden />
              </span>
            )}
          </div>
          <p className="bizzlab-kpi-value mt-2 text-2xl font-bold tabular-nums">
            {summary ? formatRupiah(summary.totalProjectValue) : '—'}
          </p>
          {summary && (
            <p className="mt-1.5 text-xs text-muted">
              {summary.counts.unpaid} belum dibayar · {summary.counts.partial} sebagian ·{' '}
              {summary.counts.paid} lunas · {summary.counts.n_a} N/A
            </p>
          )}
        </Card>
        <Card className="p-5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-muted">Total dibayar</p>
            {enhanced && (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-success-soft text-success">
                <CheckCircle2 size={16} aria-hidden />
              </span>
            )}
          </div>
          <p className="bizzlab-kpi-value mt-2 text-2xl font-bold tabular-nums">
            {summary ? formatRupiah(summary.totalPaid) : '—'}
          </p>
          <p className="mt-1.5 text-xs text-muted">Akumulasi pembayaran proyek aktif</p>
        </Card>
        <Card className="p-5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-muted">Total sisa tagihan</p>
            {enhanced && (
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  (summary?.totalOutstanding ?? 0) > 0
                    ? 'bg-warning-soft text-warning'
                    : 'bg-success-soft text-success'
                }`}
              >
                <Wallet size={16} aria-hidden />
              </span>
            )}
          </div>
          <p className="bizzlab-kpi-value mt-2 text-2xl font-bold tabular-nums">
            {summary ? formatRupiah(summary.totalOutstanding) : '—'}
          </p>
          <p className="mt-1.5 text-xs text-muted">Tidak termasuk proyek Pro Bono</p>
        </Card>
      </div>

      <form
        role="search"
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
          setFilters((f) => ({ ...f, q, page: 1 }));
        }}
      >
        <input
          name="q"
          type="search"
          key={filters.q}
          defaultValue={filters.q}
          aria-label="Cari proyek"
          placeholder="Cari nama proyek atau perusahaan"
          maxLength={100}
          className="h-11 min-w-52 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"
        />
        <select
          aria-label="Filter status pembayaran"
          value={filters.paymentStatus}
          onChange={(e) =>
            setFilters((f) => ({ ...f, paymentStatus: e.target.value, page: 1 }))
          }
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Semua status pembayaran</option>
          {Object.entries(PAYMENT_STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter kategori"
          value={filters.category}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="">Semua kategori</option>
          {Object.entries(PROJECT_CATEGORY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Urutkan"
          value={filters.sort}
          onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value, page: 1 }))}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
        >
          <option value="updated">Terakhir diubah</option>
          <option value="outstanding">Sisa tagihan tertinggi</option>
          <option value="paid">Dibayar tertinggi</option>
          <option value="value">Nilai tertinggi</option>
          <option value="name">Nama A–Z</option>
        </select>
        <Button type="submit" variant="secondary">
          Cari
        </Button>
      </form>

      {list.error && (
        <p role="alert" className="mb-4 text-danger">
          {getErrorMessage(list.error)}
        </p>
      )}

      <DataTable<WorkspacePaymentItem>
        caption={`Ringkasan pembayaran ${active.name}`}
        rows={list.data?.items ?? []}
        rowKey={(item) => item.projectId}
        empty={
          <EmptyState
            title={
              list.isPending
                ? 'Memuat…'
                : list.error
                  ? 'Gagal memuat'
                  : filtered
                    ? 'Tidak ada hasil'
                    : 'Belum ada proyek'
            }
            description={
              list.isPending || list.error || filtered
                ? ''
                : 'Tambahkan proyek terlebih dahulu untuk melacak pembayaran dan cicilan.'
            }
          />
        }
        columns={[
          {
            header: 'Proyek',
            cell: (item) => (
              <Link to={`/projects/${item.projectId}`} className="block">
                <span className="block font-medium text-primary">{item.projectName}</span>
                <span className="block text-muted">
                  {item.company || PROJECT_CATEGORY_LABEL[item.category]}
                </span>
              </Link>
            ),
          },
          {
            header: 'Status',
            cell: (item) => (
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    tone={resolvePaymentStatusTone(item.paymentStatus)}
                    enhanced={enhanced}
                    className={enhanced ? '' : 'font-medium'}
                  >
                    {PAYMENT_STATUS_LABEL[item.paymentStatus]}
                  </StatusBadge>
                  {enhanced && item.category === 'pro_bono' && (
                    <CategoryBadge
                      tone={resolveContractTone(item.category)}
                      enhanced={enhanced}
                    >
                      Pro Bono
                    </CategoryBadge>
                  )}
                </div>
                <span className="block text-xs text-muted">
                  {item.category === 'pro_bono'
                    ? 'Pro Bono'
                    : item.paymentCount > 0
                      ? `${item.paymentCount} pembayaran · ${formatDateTime(item.lastPaidAt)}`
                      : 'Belum ada transaksi'}
                </span>
              </div>
            ),
          },
          { header: 'Nilai', align: 'right', cell: (item) => formatRupiah(item.value) },
          { header: 'Dibayar', align: 'right', cell: (item) => formatRupiah(item.totalPaid) },
          {
            header: 'Sisa',
            align: 'right',
            cell: (item) => formatRupiah(item.outstandingBalance),
          },
          {
            header: 'Aksi',
            align: 'right',
            cell: (item) => (
              <Link
                to={`/projects/${item.projectId}`}
                className="text-sm font-medium text-primary underline"
              >
                Kelola
              </Link>
            ),
          },
        ]}
      />

      <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {list.data?.total ?? 0} proyek. Halaman {filters.page} dari {pages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={filters.page <= 1}
            onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
          >
            Sebelumnya
          </Button>
          <Button
            variant="secondary"
            disabled={filters.page >= pages}
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </>
  );
}