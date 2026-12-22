export type CsvValue = string | number | boolean | null | undefined;

/** RFC 4180-style escaping for a single CSV cell. */
export function csvEscape(value: CsvValue): string {
  const raw = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/** Builds CSV rows joined with CRLF. Does not add a BOM. */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  return [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\r\n");
}

/**
 * UTF-8 BOM is added ONLY for CSV exports (client-side download) so Excel
 * detects UTF-8 correctly. Never use this prefix for JSON/API responses.
 */
export const CSV_UTF8_BOM = "\uFEFF";

export function toCsvWithBom(headers: string[], rows: CsvValue[][]): string {
  return CSV_UTF8_BOM + toCsv(headers, rows);
}
