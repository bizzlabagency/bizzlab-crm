import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { authApi } from '@/features/auth/api';
import { withAuthLock } from '@/features/auth/lock';
import { createRefresher } from '@/features/auth/refresher';
import { setUnauthorizedHandler } from '@/lib/api';

// Backend khusus test, bukan backend development.
const ORIGIN = 'http://127.0.0.1:4100';

const jar = new Map<string, { value: string; path: string }>();
const calls: string[] = [];
const realFetch = globalThis.fetch;

async function cookieFetch(input: RequestInfo | URL, init?: RequestInit) {
  const path = String(input);
  calls.push(path);

  const headers = new Headers(init?.headers);
  const cookie = [...jar]
    .filter(([, item]) => path.startsWith(item.path))
    .map(([name, item]) => `${name}=${item.value}`)
    .join('; ');
  if (cookie) headers.set('Cookie', cookie);

  const response = await realFetch(`${ORIGIN}${path}`, { ...init, headers });

  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0] ?? '';
    const separator = pair.indexOf('=');
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);

    if (value) {
      jar.set(name, { value, path: /Path=([^;]+)/i.exec(line)?.[1] ?? '/' });
    } else {
      jar.delete(name);
    }
  }

  return response;
}

const account = {
  name: 'Integration Test',
  email: `e2e-${Date.now()}@example.com`,
  password: 'kata-sandi-panjang-1',
  confirmPassword: 'kata-sandi-panjang-1',
};
const credentials = { email: account.email, password: account.password };

const refreshCalls = () =>
  calls.filter((path) => path.endsWith('/auth/refresh')).length;

describe('auth terhadap backend asli', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', cookieFetch);
    setUnauthorizedHandler(
      createRefresher({
        hasSession: authApi.hasSession,
        refresh: authApi.refresh,
        withLock: withAuthLock,
      }),
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('register tidak membuat sesi', async () => {
    const first = await authApi.register(account);
    const second = await authApi.register(account);

    expect(second).toEqual(first);
    expect(jar.size).toBe(0);
  });

  it('menolak password salah tanpa refresh', async () => {
    calls.length = 0;

    await expect(
      authApi.login({ ...credentials, password: 'salah' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(refreshCalls()).toBe(0);
  });

  it('login lalu mengambil current user', async () => {
    const user = await authApi.login(credentials);

    expect(user.email).toBe(account.email);
    await expect(authApi.me()).resolves.toEqual(user);
  });

  it('request bersamaan hanya memicu satu refresh', async () => {
    jar.delete('bl_access'); // meniru access token kedaluwarsa
    calls.length = 0;

    const users = await Promise.all([authApi.me(), authApi.me(), authApi.me()]);

    expect(users).toHaveLength(3);
    expect(refreshCalls()).toBe(1);
  });

  it('logout mencabut sesi di server', async () => {
    const stolen = new Map(jar);

    await authApi.logout();
    expect(jar.size).toBe(0);

    stolen.forEach((item, name) => jar.set(name, item));
    await expect(authApi.me()).rejects.toMatchObject({ kind: 'unauthorized' });
  });
});