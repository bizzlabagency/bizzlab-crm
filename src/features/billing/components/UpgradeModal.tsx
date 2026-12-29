import { useQuery } from '@tanstack/react-query';
import { Check, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast-store';
import { currentUserQuery } from '@/features/auth/queries';
import { buildManualUpgradeLinks } from '@/features/billing/api';

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
}

const PRO_HIGHLIGHTS = [
  'Workspace tak terbatas milik sendiri (otomatis Workspace Pro)',
  'Undang & kelola Admin serta Member untuk kolaborasi tim',
  'Pipeline, status proyek, dan kategori kustom penuh tanpa batas Free',
  'Pilihan tema tampilan Dark Mode, Pro, dan tema eksklusif mendatang',
] as const;

export function UpgradeModal({ open, onClose, reason }: UpgradeModalProps) {
  const { data: user } = useQuery(currentUserQuery);

  if (!open || !user) return null;

  const { message, whatsappUrl, mailtoUrl } = buildManualUpgradeLinks(user, reason);

  const copyDetails = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success('Detail permintaan upgrade disalin');
    } catch {
      toast.error('Gagal menyalin pesan upgrade');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      className="fixed inset-0 z-50 grid place-items-center bg-text/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Sparkles size={18} aria-hidden />
            </span>
            <div>
              <h2 id="upgrade-modal-title" className="text-lg font-semibold">
                Upgrade ke BizzLab Pro
              </h2>
              <p className="text-xs text-muted">Rp149.000 / bulan per akun</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog upgrade"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-text"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        {reason && (
          <p className="mt-4 rounded-lg border border-warning/30 bg-warning/5 px-3.5 py-2.5 text-sm text-warning">
            {reason}
          </p>
        )}

        <ul className="mt-4 space-y-2.5 text-sm text-text">
          {PRO_HIGHLIGHTS.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <Check size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-xs text-muted">
          Aktivasi Pro saat ini diproses langsung oleh tim BizzLab melalui konfirmasi
          manual. Begitu aktif, seluruh workspace milik Anda otomatis menjadi Workspace
          Pro.
        </p>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              Konfirmasi via WhatsApp
            </a>
          ) : (
            <a
              href={mailtoUrl}
              className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              Konfirmasi via Email
            </a>
          )}
          <Button variant="secondary" onClick={() => void copyDetails()}>
            Salin detail
          </Button>
          <Link
            to="/billing"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-text hover:bg-canvas"
          >
            Lihat detail paket
          </Link>
        </div>
      </div>
    </div>
  );
}
