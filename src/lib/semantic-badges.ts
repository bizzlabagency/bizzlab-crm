import type { UserTheme } from '@/features/auth/schemas';
import type { PaymentStatus } from '@/features/payments/api';

export type SemanticTone =
  | 'info'
  | 'primary'
  | 'violet'
  | 'warning'
  | 'teal'
  | 'success'
  | 'danger'
  | 'neutral';

export interface ToneClasses {
  bar: string;
  dot: string;
  pill: string;
}

export const TONE_CLASSES: Record<SemanticTone, ToneClasses> = {
  info: {
    bar: 'bg-info',
    dot: 'bg-info',
    pill: 'border-info-border bg-info-soft text-info',
  },
  primary: {
    bar: 'bg-primary',
    dot: 'bg-primary',
    pill: 'border-primary/25 bg-primary-soft text-primary',
  },
  violet: {
    bar: 'bg-violet',
    dot: 'bg-violet',
    pill: 'border-violet-border bg-violet-soft text-violet',
  },
  warning: {
    bar: 'bg-warning',
    dot: 'bg-warning',
    pill: 'border-warning-border bg-warning-soft text-warning',
  },
  teal: {
    bar: 'bg-teal',
    dot: 'bg-teal',
    pill: 'border-teal-border bg-teal-soft text-teal',
  },
  success: {
    bar: 'bg-success',
    dot: 'bg-success',
    pill: 'border-success-border bg-success-soft text-success',
  },
  danger: {
    bar: 'bg-danger',
    dot: 'bg-danger',
    pill: 'border-danger-border bg-danger-soft text-danger',
  },
  neutral: {
    bar: 'bg-muted/60',
    dot: 'bg-muted/60',
    pill: 'border-border bg-surface-alt text-muted',
  },
};

const OPEN_STAGE_TONES: readonly SemanticTone[] = [
  'info',
  'primary',
  'violet',
  'warning',
  'teal',
];

const ACTIVE_STATUS_TONES: readonly SemanticTone[] = [
  'info',
  'primary',
  'violet',
  'teal',
];

const CATEGORY_TONES: readonly SemanticTone[] = [
  'info',
  'primary',
  'violet',
  'teal',
  'warning',
];

export function isEnhancedTheme(theme: UserTheme | null | undefined): boolean {
  return theme === 'dark' || theme === 'pro';
}

function stableHash(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function resolveStageTone(
  targetId: string,
  stages: ReadonlyArray<{ id?: string; stageId?: string; type: 'open' | 'won' | 'lost' }>,
): SemanticTone {
  let openIndex = 0;
  for (const stage of stages) {
    const id = stage.id ?? stage.stageId ?? '';
    if (id === targetId) {
      if (stage.type === 'won') return 'success';
      if (stage.type === 'lost') return 'neutral';
      return OPEN_STAGE_TONES[openIndex % OPEN_STAGE_TONES.length] ?? 'primary';
    }
    if (stage.type === 'open') {
      openIndex += 1;
    }
  }
  return 'neutral';
}

export function resolveProjectStatusTone(
  targetId: string,
  statuses: ReadonlyArray<{
    id?: string;
    statusId?: string;
    type: 'active' | 'completed' | 'cancelled';
  }>,
): SemanticTone {
  let activeIndex = 0;
  for (const status of statuses) {
    const id = status.id ?? status.statusId ?? '';
    if (id === targetId) {
      if (status.type === 'completed') return 'success';
      if (status.type === 'cancelled') return 'neutral';
      return ACTIVE_STATUS_TONES[activeIndex % ACTIVE_STATUS_TONES.length] ?? 'primary';
    }
    if (status.type === 'active') {
      activeIndex += 1;
    }
  }
  return 'neutral';
}

export function resolveCategoryTone(
  category:
    | { id?: string; categoryId?: string; name?: string }
    | null
    | undefined,
): SemanticTone {
  if (!category) return 'neutral';
  const normalizedName = category.name?.trim().toLowerCase() ?? '';
  if (normalizedName === '' || normalizedName === 'general') {
    return 'neutral';
  }
  const key = category.id ?? category.categoryId ?? normalizedName;
  return CATEGORY_TONES[stableHash(key) % CATEGORY_TONES.length] ?? 'info';
}

export function resolvePaymentStatusTone(status: PaymentStatus): SemanticTone {
  switch (status) {
    case 'paid':
      return 'success';
    case 'partial':
      return 'warning';
    case 'unpaid':
      return 'danger';
    case 'n_a':
      return 'neutral';
  }
}

export function resolveContractTone(
  contractType: 'regular' | 'pro_bono',
): SemanticTone {
  return contractType === 'pro_bono' ? 'violet' : 'neutral';
}
