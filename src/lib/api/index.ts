import { createApiClient } from '@/lib/api/client';
import { env } from '@/lib/env';

type UnauthorizedHandler = () => Promise<boolean>;

let handler: UnauthorizedHandler = async () => false;

export const api = createApiClient({
  baseUrl: env.apiBaseUrl,
  onUnauthorized: () => handler(),
});

export function setUnauthorizedHandler(next: UnauthorizedHandler) {
  handler = next;
}

export { ApiError } from '@/lib/api/errors';