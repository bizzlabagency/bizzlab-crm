import { z } from 'zod';

import { ApiError, type ApiErrorKind } from '@/lib/api/errors';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
}

interface ClientConfig {
  baseUrl: string;
  fetchFn?: typeof fetch;
  /** Mengembalikan true jika sesi berhasil diperbarui. Diisi di 4.4. */
  onUnauthorized?: () => Promise<boolean>;
}

const errorEnvelope = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
});

function kindOf(status: number, code?: string): ApiErrorKind {
  if (code === 'VALIDATION_ERROR') return 'validation';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 429) return 'rate_limit';
  if (status >= 500) return 'server';
  return 'http';
}

async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = errorEnvelope.safeParse(body);
  const error = parsed.success ? parsed.data.error : undefined;

  return new ApiError({
    kind: kindOf(response.status, error?.code),
    status: response.status,
    message: error?.message ?? 'Request gagal',
    code: error?.code,
    details: error?.details,
    requestId: error?.requestId,
  });
}

export function createApiClient({
  baseUrl,
  fetchFn = (input, init) => fetch(input, init),
  onUnauthorized,
}: ClientConfig) {
  async function send(path: string, options: RequestOptions) {
    const { method = 'GET', body, signal } = options;
    const headers = new Headers({ Accept: 'application/json' });

    if (method !== 'GET') headers.set('X-CSRF-Protection', '1');
    if (body !== undefined) headers.set('Content-Type', 'application/json');

    try {
      return await fetchFn(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'same-origin',
        signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;

      throw new ApiError({
        kind: 'network',
        message: 'Tidak dapat terhubung ke server',
      });
    }
  }

  function request<T>(
    path: string,
    options: RequestOptions & { schema: z.ZodType<T> },
  ): Promise<T>;
  function request(path: string, options?: RequestOptions): Promise<void>;
  async function request(
    path: string,
    options: RequestOptions & { schema?: z.ZodType } = {},
  ): Promise<unknown> {
    let response = await send(path, options);

    if (!response.ok) {
      let error = await toApiError(response);

      const canRefresh =
        error.status === 401 &&
        error.code === 'UNAUTHENTICATED' &&
        !options.skipAuthRefresh;

      // Aman diulang: backend menolak 401 sebelum memproses request.
      if (!canRefresh || !(await onUnauthorized?.())) throw error;

      response = await send(path, options);

      if (!response.ok) {
        error = await toApiError(response);
        throw error;
      }
    }

    if (!options.schema) return undefined;

    const data: unknown = await response.json().catch(() => undefined);
    const parsed = options.schema.safeParse(data);

    if (!parsed.success) {
      throw new ApiError({
        kind: 'invalid_response',
        status: response.status,
        message: 'Response server tidak sesuai kontrak',
      });
    }

    return parsed.data;
  }

  return { request };
}