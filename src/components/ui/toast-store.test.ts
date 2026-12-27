import { describe, expect, it, vi } from 'vitest';

import { dismissToast, getToasts, toast } from '@/components/ui/toast-store';

describe('toast store', () => {
  it('menutup toast sukses otomatis', () => {
    vi.useFakeTimers();
    toast.success('ok');
    vi.advanceTimersByTime(5000);
    expect(getToasts()).toHaveLength(0);
    vi.useRealTimers();
  });

  it('menahan toast error sampai ditutup', () => {
    toast.error('gagal');
    const [item] = getToasts();
    expect(item?.message).toBe('gagal');
    if (item) dismissToast(item.id);
    expect(getToasts()).toHaveLength(0);
  });
});