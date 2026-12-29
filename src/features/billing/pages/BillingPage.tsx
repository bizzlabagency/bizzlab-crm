import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Mail, MessageCircle, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import {
  billingSummaryQuery,
  buildManualUpgradeLinks,
} from '@/features/billing/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { roleLabel } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';

const COMPARISON_ROWS = [
  {
    feature: 'Workspace milik sendiri',
    free: 'Maks. 1 Workspace Free',
    pro: 'Tak terbatas (otomatis Workspace Pro)',
  },
  {
    feature: 'Undang Admin & Member di workspace sendiri',
    free: 'Tidak tersedia (solo)',
    pro: 'Tersedia penuh',
  },
  {
    feature: 'Gabung workspace orang lain via undangan',
    free: 'Tersedia',
    pro: 'Tersedia',
  },
  {
    feature: 'Pipeline, status proyek & kategori',
    free: 'Rename bebas, maks. +5 kustom per jenis',
    pro: 'Penuh (hingga batas sistem)',
  },
  {
    feature: 'Jumlah prospek, proyek & pembayaran',
    free: 'Tidak dibatasi',
    pro: 'Tidak dibatasi',
  },
  {
    feature: 'Dashboard BI, Export CSV & Print Kuitansi',
    free: 'Tersedia penuh',
    pro: 'Tersedia penuh',
  },
  {
    feature: 'Tema tampilan',
    free: 'Default (Light) saja',
    pro: 'Default, Dark, Pro & tema eksklusif mendatang',
  },
] as const;

export function BillingPage() {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const summary = useQuery(billingSummaryQuery);

  if (summary.isPending) {
    return <p className="text-sm text-muted">Memuat informasi paket akun…</p>;
  }

  if (summary.isError) {
    return (
      <p role="alert" className="text-sm text-danger">
        {getErrorMessage(summary.error)}
      </p>
    );
  }

  const data = summary.data;
  const isPro = data.plan === 'pro';
  const activeWs = data.workspaces.find((w) => w.id === active.id);
  const upgrade = user ? buildManualUpgradeLinks(user) : null;

  const copyRequest = async () => {
    if (!upgrade) return;
    try {
      await navigator.clipboard.writeText(upgrade.message);
      toast.success('Detail permintaan upgrade disalin');
    } catch {
      toast.error('Gagal menyalin pesan upgrade');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Paket &amp; Tagihan</h1>
        <p className="mt-1 text-sm text-muted">
          Paket melekat pada akun Anda. Workspace yang Anda miliki otomatis mengikuti
          paket akun Anda.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Paket aktif saat ini
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <h2 className="text-2xl font-semibold">
                  BizzLab {data.limits.label}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isPro
                      ? 'bg-primary-soft text-primary'
                      : 'border border-border bg-canvas text-muted'
                  }`}
                >
                  {isPro ? 'Aktif' : 'Gratis'}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {isPro
                  ? data.planExpiresAt
                    ? `Berlaku hingga ${formatDateTime(data.planExpiresAt)}`
                    : 'Aktif tanpa tanggal kedaluwarsa'
                  : 'Rp0 / selamanya'}
              </p>
            </div>
            <p className="text-lg font-semibold tabular-nums text-primary">
              {formatRupiah(data.limits.monthlyPriceIdr)}
              <span className="text-xs font-normal text-muted"> / bln</span>
            </p>
          </div>

          <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Workspace milik sendiri</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {data.usage.ownedWorkspaces} /{' '}
                {data.limits.unlimitedWorkspacesLabel
                  ? 'Tak terbatas'
                  : data.limits.maxOwnedWorkspaces}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Kolaborasi tim (workspace sendiri)</dt>
              <dd className="mt-0.5 font-semibold">
                {data.limits.canInviteMembers ? 'Aktif (Admin & Member)' : 'Terkunci (Solo)'}
              </dd>
            </div>
          </dl>

          {activeWs && (
            <div className="mt-4 rounded-lg border border-border bg-canvas/70 p-3.5 text-xs">
              <p className="font-semibold text-text">
                Workspace aktif: {activeWs.name} ({activeWs.plan === 'pro' ? 'Pro' : 'Free'})
              </p>
              <p className="mt-1 text-muted">
                Role Anda: {roleLabel[activeWs.role]}
                {!activeWs.isBillingOwner && ' · Paket mengikuti pemilik workspace ini'}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-muted">
                <span>
                  Pipeline kustom:{' '}
                  <strong className="text-text tabular-nums">
                    {activeWs.customCounts.stages}
                    {activeWs.plan === 'free' ? ' / 5' : ''}
                  </strong>
                </span>
                <span>
                  Status proyek kustom:{' '}
                  <strong className="text-text tabular-nums">
                    {activeWs.customCounts.projectStatuses}
                    {activeWs.plan === 'free' ? ' / 5' : ''}
                  </strong>
                </span>
                <span>
                  Kategori prospek kustom:{' '}
                  <strong className="text-text tabular-nums">
                    {activeWs.customCounts.prospectCategories}
                    {activeWs.plan === 'free' ? ' / 5' : ''}
                  </strong>
                </span>
                <span>
                  Kategori proyek kustom:{' '}
                  <strong className="text-text tabular-nums">
                    {activeWs.customCounts.projectCategories}
                    {activeWs.plan === 'free' ? ' / 5' : ''}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card className="border-primary/25 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <Sparkles size={16} aria-hidden />
            </span>
            <div>
              <h2 className="text-base font-semibold">
                {isPro ? 'Perpanjang atau Kelola Pro' : 'Upgrade ke BizzLab Pro'}
              </h2>
              <p className="text-xs text-muted">
                {formatRupiah(data.catalog.pro.monthlyPriceIdr)} / bulan per akun
              </p>
            </div>
          </div>

          <p className="mt-3 text-sm text-muted">
            Saat ini aktivasi dan perpanjangan Pro diproses cepat melalui konfirmasi
            langsung dengan tim BizzLab (transfer bank / QRIS manual). Setelah aktif,
            seluruh workspace milik Anda otomatis mendapat fitur Pro.
          </p>

          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <Check size={15} className="shrink-0 text-primary" aria-hidden />
              <span>Multi-workspace tak terbatas tanpa biaya per kursi</span>
            </li>
            <li className="flex items-center gap-2">
              <Check size={15} className="shrink-0 text-primary" aria-hidden />
              <span>Undang Admin &amp; Member dengan kontrol RBAC penuh</span>
            </li>
            <li className="flex items-center gap-2">
              <Check size={15} className="shrink-0 text-primary" aria-hidden />
              <span>Kustomisasi pipeline, status, kategori &amp; tema Dark/Pro</span>
            </li>
          </ul>

          {upgrade && (
            <div className="mt-5 flex flex-wrap gap-2.5">
              {upgrade.whatsappUrl && (
                <a
                  href={upgrade.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <MessageCircle size={16} aria-hidden />
                  <span>Konfirmasi via WhatsApp</span>
                </a>
              )}
              <a
                href={upgrade.mailtoUrl}
                className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors ${
                  upgrade.whatsappUrl
                    ? 'border border-border bg-surface text-text hover:bg-canvas'
                    : 'bg-primary text-on-primary hover:bg-primary-hover'
                }`}
              >
                <Mail size={16} aria-hidden />
                <span>Konfirmasi via Email</span>
              </a>
              <Button
                variant="secondary"
                onClick={() => void copyRequest()}
                className="inline-flex items-center gap-1.5"
              >
                <Copy size={15} aria-hidden />
                <span>Salin detail akun</span>
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-base font-semibold">Perbandingan Free vs Pro</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-canvas/70 text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3 font-medium sm:px-6">Fitur</th>
                <th className="px-5 py-3 font-medium sm:px-6">Free (Rp0)</th>
                <th className="px-5 py-3 font-medium text-primary sm:px-6">
                  Pro (Rp149.000/bln)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="px-5 py-3 font-medium sm:px-6">{row.feature}</td>
                  <td className="px-5 py-3 text-muted sm:px-6">{row.free}</td>
                  <td className="px-5 py-3 font-medium sm:px-6">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {data.recentEvents.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Riwayat Perubahan Paket</h2>
          <ul className="mt-3 divide-y divide-border text-sm">
            {data.recentEvents.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <span className="font-medium uppercase">{event.previousPlan}</span>
                  {' → '}
                  <span className="font-semibold uppercase text-primary">
                    {event.nextPlan}
                  </span>
                  {event.note && (
                    <span className="ml-2 text-xs text-muted">· {event.note}</span>
                  )}
                </div>
                <span className="text-xs text-muted">
                  {formatDateTime(event.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
