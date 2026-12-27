import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { createApiClient } from '@/lib/api/client';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

const failure = (status: number, code: string) =>
  json(status, { error: { code, message: 'x', requestId: 'r1' } });

function setup(onUnauthorized?: () => Promise<boolean>) {
  const fetchFn = vi.fn<typeof fetch>();
  const client = createApiClient({ baseUrl: '/api', fetchFn, onUnauthorized });
  return { fetchFn, client };
}

const csrfOf = (init?: RequestInit) =>
  new Headers(init?.headers).get('X-CSRF-Protection');

describe('api client', () => {
  it('mengirim header CSRF hanya untuk request yang mengubah data', async () => {
    const { fetchFn, client } = setup();
    fetchFn.mockImplementation(async () => new Response(null, { status: 204 }));

    await client.request('/a');
    await client.request('/b', { method: 'POST' });

    expect(csrfOf(fetchFn.mock.calls[0]?.[1])).toBeNull();
    expect(csrfOf(fetchFn.mock.calls[1]?.[1])).toBe('1');
  });

  it('memetakan format error backend', async () => {
    const { fetchFn, client } = setup();
    fetchFn.mockResolvedValue(failure(429, 'RATE_LIMITED'));

    await expect(client.request('/a')).rejects.toMatchObject({
      kind: 'rate_limit',
      code: 'RATE_LIMITED',
      requestId: 'r1',
    });
  });

  it('mengulang sekali setelah sesi diperbarui', async () => {
    const refresh = vi.fn(async () => true);
    const { fetchFn, client } = setup(refresh);
    fetchFn
      .mockResolvedValueOnce(failure(401, 'UNAUTHENTICATED'))
      .mockResolvedValueOnce(json(200, { ok: true }));

    const result = await client.request('/a', {
      schema: z.object({ ok: z.boolean() }),
    });

    expect(result).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('tidak refresh saat password salah', async () => {
    const refresh = vi.fn(async () => true);
    const { fetchFn, client } = setup(refresh);
    fetchFn.mockResolvedValue(failure(401, 'INVALID_CREDENTIALS'));

    await expect(client.request('/a', { method: 'POST' })).rejects.toMatchObject(
      { code: 'INVALID_CREDENTIALS' },
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it('menandai response di luar kontrak dan gangguan jaringan', async () => {
    const { fetchFn, client } = setup();
    fetchFn
      .mockResolvedValueOnce(json(200, { salah: 1 }))
      .mockRejectedValueOnce(new TypeError('offline'));
    const schema = z.object({ ok: z.boolean() });

    await expect(client.request('/a', { schema })).rejects.toMatchObject({
      kind: 'invalid_response',
    });
    await expect(client.request('/a')).rejects.toMatchObject({
      kind: 'network',
    });
  });
});