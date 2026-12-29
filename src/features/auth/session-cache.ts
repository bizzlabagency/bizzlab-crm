import type { Query, QueryClient } from '@tanstack/react-query';

import { currentUserQuery } from '@/features/auth/queries';
import type { User } from '@/features/auth/schemas';
import { applyDocumentTheme, clearStoredTheme } from '@/lib/theme';

type AuthEvent = 'signed-in' | 'signed-out';

const channel =
  typeof BroadcastChannel === 'undefined'
    ? null
    : new BroadcastChannel('bizzlab-auth');

const isPrivate = (query: Query) => query.queryKey[0] !== 'auth';

export const announce = (event: AuthEvent) => channel?.postMessage(event);

export async function applySignedIn(client: QueryClient, user: User) {
  await client.cancelQueries();
  client.removeQueries({ predicate: isPrivate });
  client.setQueryData(currentUserQuery.queryKey, user);
  applyDocumentTheme(user.theme);
}

export async function applySignedOut(client: QueryClient) {
  await client.cancelQueries();
  client.setQueryData(currentUserQuery.queryKey, null);
  client.removeQueries({ predicate: isPrivate });
  clearStoredTheme();
}

export function applyExpired(client: QueryClient) {
  if (!client.getQueryData(currentUserQuery.queryKey)) return;
  client.setQueryData(currentUserQuery.queryKey, null);
  client.removeQueries({ predicate: isPrivate });
  clearStoredTheme();
}

export function listenToOtherTabs(client: QueryClient) {
  channel?.addEventListener('message', (event: MessageEvent<AuthEvent>) => {
    if (event.data === 'signed-out') {
      void applySignedOut(client);
      return;
    }
    client.removeQueries({ predicate: isPrivate });
    void client.resetQueries({ queryKey: currentUserQuery.queryKey });
  });
}