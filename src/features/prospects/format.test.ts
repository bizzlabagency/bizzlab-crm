import { describe, expect, it } from 'vitest';

import { formatRupiah } from '@/features/prospects/format';

describe('formatRupiah', () => {
  it('memformat Rupiah tanpa spasi antara Rp dan nominal', () => {
    expect(formatRupiah(0)).toBe('Rp0');
    expect(formatRupiah(50_000)).toBe('Rp50.000');
    expect(formatRupiah(15_000_000)).toBe('Rp15.000.000');
    expect(formatRupiah(-25_000)).toBe('-Rp25.000');
  });
});
