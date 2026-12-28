import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { resyncAccess } from '@/features/workspace/access-sync';
import { ApiError } from '@/lib/api';

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => resyncAccess(queryClient, error, query.queryKey),
  }),
  mutationCache: new MutationCache({
    onError: (error) => resyncAccess(queryClient, error),
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) =>
        failureCount < 1 &&
        error instanceof ApiError &&
        (error.kind === 'network' || error.kind === 'server'),
    },
  },
});
