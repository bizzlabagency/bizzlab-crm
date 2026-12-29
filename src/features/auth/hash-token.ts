/**
 * Mengekstrak nilai `token` dari URL fragment (mis. `#token=abc123`).
 * Token diletakkan di fragment agar tidak terkirim ke server atau bocor di Referer.
 */
export function extractHashToken(hash: string): string | null {
  if (!hash) return null;
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(raw);
  const token = params.get('token')?.trim();
  return token && token.length >= 16 ? token : null;
}
