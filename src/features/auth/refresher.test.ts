import { describe, expect, it, vi } from 'vitest';

import { createRefresher } from '@/features/auth/refresher';
import { ApiError } from '@/lib/api/errors';

const withLock = <T>(task: () => Promise<T>) => task();

function setup(valid = false) {
  const hasSession = vi.fn(async () => valid);
  const refresh = vi.fn(async () => {});
  const run = createRefresher({ hasSession, refresh, withLock });
  return { refresh, run };
}

describe('refresher', () => {
  it('hanya refresh sekali untuk panggilan bersamaan', async () => {
    const { refresh, run } = setup();

    await expect(Promise.all([run(), run()])).resolves.toEqual([true, true]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('tidak refresh jika tab lain sudah memperbarui sesi', async () => {
    const { refresh, run } = setup(true);

    await expect(run()).resolves.toBe(true);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('membedakan sesi habis dari gangguan server', async () => {
    const { refresh, run } = setup();
    refresh
      .mockRejectedValueOnce(
        new ApiError({ kind: 'unauthorized', message: 'x' }),
      )
      .mockRejectedValueOnce(
        new ApiError({ kind: 'rate_limit', message: 'x' }),
      );

    await expect(run()).resolves.toBe(false);
    await expect(run()).rejects.toMatchObject({ kind: 'rate_limit' });
  });
});