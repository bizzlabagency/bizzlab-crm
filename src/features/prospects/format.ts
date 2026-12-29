const numberId = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export const formatRupiah = (value: number) =>
  value < 0 ? `-Rp${numberId.format(Math.abs(value))}` : `Rp${numberId.format(value)}`;
export const formatDateTime = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : '—');

// <input type="datetime-local"> memakai waktu lokal tanpa zona.
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
