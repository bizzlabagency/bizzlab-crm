import { describe, expect, it } from 'vitest';

import {
  isEnhancedTheme,
  resolveCategoryTone,
  resolvePaymentStatusTone,
  resolveProjectStatusTone,
  resolveStageTone,
} from '@/lib/semantic-badges';

describe('semantic badge resolvers', () => {
  it('mengaktifkan enhanced theme hanya untuk dark dan pro', () => {
    expect(isEnhancedTheme('default')).toBe(false);
    expect(isEnhancedTheme('dark')).toBe(true);
    expect(isEnhancedTheme('pro')).toBe(true);
    expect(isEnhancedTheme(undefined)).toBe(false);
  });

  it('memetakan warna tahap pipeline dan status proyek secara konsisten berdasarkan posisi', () => {
    const stages = [
      { id: 's1', type: 'open' as const },
      { id: 's2', type: 'open' as const },
      { id: 's3', type: 'won' as const },
      { id: 's4', type: 'lost' as const },
    ];
    expect(resolveStageTone('s1', stages)).toBe('info');
    expect(resolveStageTone('s2', stages)).toBe('primary');
    expect(resolveStageTone('s3', stages)).toBe('success');
    expect(resolveStageTone('s4', stages)).toBe('neutral');

    const statuses = [
      { id: 'p1', type: 'active' as const },
      { id: 'p2', type: 'active' as const },
      { id: 'p3', type: 'completed' as const },
      { id: 'p4', type: 'cancelled' as const },
    ];
    expect(resolveProjectStatusTone('p1', statuses)).toBe('info');
    expect(resolveProjectStatusTone('p2', statuses)).toBe('primary');
    expect(resolveProjectStatusTone('p3', statuses)).toBe('success');
    expect(resolveProjectStatusTone('p4', statuses)).toBe('neutral');
  });

  it('menghasilkan warna kategori yang deterministik lintas Dashboard dan tabel', () => {
    expect(resolveCategoryTone({ id: 'c0', name: 'General' })).toBe('neutral');
    const fromTable = resolveCategoryTone({ id: 'cat-web-1', name: 'Website Development' });
    const fromDashboard = resolveCategoryTone({
      categoryId: 'cat-web-1',
      name: 'Website Development',
    });
    expect(fromTable).toBe(fromDashboard);
    expect(fromTable).not.toBe('neutral');
  });

  it('memetakan status pembayaran sesuai semantik warna', () => {
    expect(resolvePaymentStatusTone('paid')).toBe('success');
    expect(resolvePaymentStatusTone('partial')).toBe('warning');
    expect(resolvePaymentStatusTone('unpaid')).toBe('danger');
    expect(resolvePaymentStatusTone('n_a')).toBe('neutral');
  });
});
