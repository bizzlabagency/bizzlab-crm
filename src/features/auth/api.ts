import { z } from 'zod';

import { withAuthLock } from '@/features/auth/lock';
import {
  userSchema,
  type LoginValues,
  type RegisterValues,
} from '@/features/auth/schemas';
import { api, ApiError } from '@/lib/api';

const userResponse = z.object({ user: userSchema });
const messageResponse = z.object({ message: z.string() });

export const authApi = {
  register({ name, email, password }: RegisterValues) {
    // confirmPassword sengaja tidak dikirim: backend menolak field asing.
    return api.request('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      schema: messageResponse,
      skipAuthRefresh: true,
    });
  },

  login(values: LoginValues) {
    return withAuthLock(async () => {
      const { user } = await api.request('/auth/login', {
        method: 'POST',
        body: values,
        schema: userResponse,
        skipAuthRefresh: true,
      });
      return user;
    });
  },

  logout() {
    return withAuthLock(() =>
      api.request('/auth/logout', { method: 'POST', skipAuthRefresh: true }),
    );
  },

  refresh() {
    return api.request('/auth/refresh', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  },

  async me(signal?: AbortSignal, skipAuthRefresh = false) {
    const { user } = await api.request('/auth/me', {
      schema: userResponse,
      signal,
      skipAuthRefresh,
    });
    return user;
  },

  async hasSession() {
    try {
      await authApi.me(undefined, true);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'unauthorized') {
        return false;
      }
      throw error;
    }
  },
};