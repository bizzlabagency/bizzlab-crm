import { describe, expect, it } from 'vitest';

import { extractHashToken } from '@/features/auth/hash-token';

describe('extractHashToken', () => {
  it('mengekstrak token valid dari URL fragment', () => {
    const token = 'abcdefghijklmnopqrstuvwxyz123456';
    expect(extractHashToken(`#token=${token}`)).toBe(token);
    expect(extractHashToken(`#foo=1&token=${token}&bar=2`)).toBe(token);
  });

  it('mengembalikan null untuk fragment kosong atau token terlalu pendek', () => {
    expect(extractHashToken('')).toBeNull();
    expect(extractHashToken('#')).toBeNull();
    expect(extractHashToken('#token=pendek')).toBeNull();
    expect(extractHashToken('#other=abcdefghijklmnopqrstuvwxyz')).toBeNull();
  });
});
