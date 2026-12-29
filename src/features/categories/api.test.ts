import { describe, expect, it } from 'vitest';

import { defaultCategoryId, type Category } from '@/features/categories/api';

describe('defaultCategoryId', () => {
  it('memilih General secara case-insensitive sebagai kategori default', () => {
    const list: Category[] = [
      { id: '1', scope: 'prospect', name: 'SaaS Service', position: 0 },
      { id: '2', scope: 'prospect', name: 'General', position: 1 },
    ];
    expect(defaultCategoryId(list)).toBe('2');
  });

  it('fallback ke kategori pertama jika General tidak ada', () => {
    const list: Category[] = [
      { id: '1', scope: 'project', name: 'Website Development', position: 0 },
    ];
    expect(defaultCategoryId(list)).toBe('1');
  });

  it('mengembalikan string kosong jika daftar kosong', () => {
    expect(defaultCategoryId([])).toBe('');
  });
});
