import type { ReactNode } from 'react';

import { TONE_CLASSES, type SemanticTone } from '@/lib/semantic-badges';

interface BadgeProps {
  tone: SemanticTone;
  enhanced: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Pill ber-titik untuk status/tahap (Tahap Pipeline, Status Proyek, Status Pembayaran).
 * Pada tema Default tetap tampil bersih sebagai teks biasa; pada Dark & Pro tampil sebagai soft pill.
 */
export function StatusBadge({ tone, enhanced, children, className = '' }: BadgeProps) {
  if (!enhanced) {
    return <span className={className}>{children}</span>;
  }

  const classes = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${classes.pill} ${className}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${classes.dot}`} aria-hidden />
      <span>{children}</span>
    </span>
  );
}

/**
 * Tag kotak lembut untuk kategori bisnis & tipe kontrak.
 * Tanpa titik indikator agar langsung mudah dibedakan secara visual dari kolom status.
 */
export function CategoryBadge({ tone, enhanced, children, className = '' }: BadgeProps) {
  if (!enhanced) {
    return <span className={className}>{children}</span>;
  }

  const classes = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${classes.pill} ${className}`}
    >
      {children}
    </span>
  );
}
