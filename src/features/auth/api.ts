import { z } from 'zod';

import { withAuthLock } from '@/features/auth/lock';
import {
  userSchema,
  type LoginValues,
  type RegisterValues,
  type UserTheme,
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

  verifyEmail(token: string) {
    return api.request('/auth/verify-email', {
      method: 'POST',
      body: { token },
      schema: messageResponse,
      skipAuthRefresh: true,
    });
  },

  resendVerification(email: string) {
    return api.request('/auth/resend-verification', {
      method: 'POST',
      body: { email },
      schema: messageResponse,
      skipAuthRefresh: true,
    });
  },

  forgotPassword(email: string) {
    return api.request('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      schema: messageResponse,
      skipAuthRefresh: true,
    });
  },

  resetPassword(input: { token: string; password: string }) {
    return api.request('/auth/reset-password', {
      method: 'POST',
      body: input,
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

  logoutAll() {
    return withAuthLock(() =>
      api.request('/auth/logout-all', { method: 'POST' }),
    );
  },

  async updateProfile(name: string) {
    const { user } = await api.request('/auth/me', {
      method: 'PATCH',
      body: { name },
      schema: userResponse,
    });
    return user;
  },

  async updateTheme(theme: UserTheme) {
    const { user } = await api.request('/auth/theme', {
      method: 'PATCH',
      body: { theme },
      schema: userResponse,
    });
    return user;
  },

  changePassword(input: { currentPassword: string; newPassword: string }) {
    return api.request('/auth/change-password', {
      method: 'POST',
      body: input,
      schema: messageResponse,
    });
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