import { queryOptions } from '@tanstack/react-query';

import { authApi } from '@/features/auth/api';
import type { User } from '@/features/auth/schemas';
import { ApiError } from '@/lib/api';

export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'me'],
  // null = anonim. Error lain (jaringan, 5xx) tetap dianggap error.
  queryFn: async ({ signal }): Promise<User | null> => {
    try {
      return await authApi.me(signal);
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'unauthorized') {
        return null;
      }
      throw error;
    }
  },
});