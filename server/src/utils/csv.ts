// Netralisasi CSV formula injection (Excel / Google Sheets / LibreOffice).
// Nilai yang diawali =, +, -, @, tab, atau CR (termasuk setelah spasi) diberi prefix '.
const FORMULA_PREFIX = /^[\s]*[=+\-@\t\r]/;

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';

  let text = value instanceof Date ? value.toISOString() : String(value);

  if (FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  // UTF-8 BOM agar Microsoft Excel di Windows membaca karakter UTF-8 dengan benar.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
