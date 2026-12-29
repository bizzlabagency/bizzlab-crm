import { describe, expect, it } from 'vitest';

import { isValidTheme, THEME_OPTIONS } from '@/lib/theme';

describe('theme utilities', () => {
  it('memvalidasi ID tema yang diizinkan', () => {
    expect(isValidTheme('default')).toBe(true);
    expect(isValidTheme('dark')).toBe(true);
    expect(isValidTheme('pro')).toBe(true);
    expect(isValidTheme('invalid')).toBe(false);
    expect(isValidTheme(null)).toBe(false);
  });

  it('menandai hanya Default Light sebagai gratis dan Dark/Pro sebagai khusus Pro', () => {
    const byId = new Map(THEME_OPTIONS.map((item) => [item.id, item]));
    expect(byId.get('default')?.proOnly).toBe(false);
    expect(byId.get('dark')?.proOnly).toBe(true);
    expect(byId.get('pro')?.proOnly).toBe(true);
  });
});
