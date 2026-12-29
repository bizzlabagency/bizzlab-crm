import { toast } from '@/components/ui/toast-store';
import { authApi } from '@/features/auth/api';
import { getErrorMessage } from '@/features/auth/error-message';
import { ApiError } from '@/lib/api';
import { env } from '@/lib/env';

function parseFilename(header: string | null, fallback: string): string {
  const match = header ? /filename="([^"]+)"/i.exec(header) : null;
  return match?.[1] || fallback;
}

async function fetchCsv(url: string) {
  return fetch(url, {
    method: 'GET',
    headers: { Accept: 'text/csv, application/json' },
    credentials: 'same-origin',
  });
}

export async function downloadWorkspaceCsv(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const url = `${env.apiBaseUrl}${path}`;

  try {
    let response = await fetchCsv(url);

    if (response.status === 401) {
      try {
        await authApi.refresh();
        response = await fetchCsv(url);
      } catch {
        // Biarkan ditangani oleh pengecekan !response.ok di bawah.
      }
    }

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: string; message?: string; requestId?: string };
      } | null;
      throw new ApiError({
        kind: response.status >= 500 ? 'server' : 'http',
        status: response.status,
        code: body?.error?.code,
        message: body?.error?.message ?? 'Gagal mengunduh CSV',
        requestId: body?.error?.requestId,
      });
    }

    const blob = await response.blob();
    const filename = parseFilename(
      response.headers.get('content-disposition'),
      fallbackFilename,
    );
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    toast.error(getErrorMessage(error));
  }
}
