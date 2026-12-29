import { describe, expect, it } from 'vitest';

import { formatCompactRupiah, formatYearMonth } from '@/features/reports/api';

describe('formatYearMonth', () => {
  it('memformat YYYY-MM menjadi bulan dan tahun singkat Indonesia secara konsisten', () => {
    const formatted = formatYearMonth('2026-12');
    expect(formatted).toContain('26');
    expect(formatted.toLowerCase()).toContain('des');
  });

  it('mengembalikan input asli jika format tidak valid', () => {
    expect(formatYearMonth('invalid')).toBe('invalid');
  });
});

describe('formatCompactRupiah', () => {
  it('memformat nominal ringkas untuk label grafik tanpa spasi', () => {
    expect(formatCompactRupiah(0)).toBe('Rp0');
    expect(formatCompactRupiah(850_000)).toBe('Rp850rb');
    expect(formatCompactRupiah(4_500_000)).toBe('Rp4,5jt');
    expect(formatCompactRupiah(15_000_000)).toBe('Rp15jt');
    expect(formatCompactRupiah(1_200_000_000)).toBe('Rp1,2M');
  });
});
