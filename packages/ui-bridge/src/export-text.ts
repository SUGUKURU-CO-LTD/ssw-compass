/**
 * ツール結果の持ち帰り用テキスト整形ヘルパー (CSV セルエスケープ / CSV 組み立て)。
 * Export helpers for taking tool results away (CSV cell escaping / assembly).
 * Pembantu ekspor untuk membawa hasil alat (escape sel CSV / penyusunan CSV).
 *
 * Markdown の組み立てはウィジェットごとにドメイン固有の形になるため、ここでは
 * 共通化しやすい CSV 部分のみを提供する。コピー自体は clipboard.ts の
 * attachCopyButton / copyTextToClipboard を再利用し、CSP 上の新規許可は不要
 * (ネットワーク fetch を伴わない)。
 * Markdown assembly is domain-specific per widget, so only the commonly
 * shareable CSV piece lives here. Copying itself reuses clipboard.ts's
 * attachCopyButton / copyTextToClipboard; no new CSP allowance is needed
 * since this never performs a network fetch.
 */

/**
 * CSV セル値をエスケープする (RFC 4180準拠: カンマ・改行・二重引用符を含む場合は引用)。
 * Escapes a CSV cell value per RFC 4180 (quotes when it contains a comma,
 * newline, or double quote).
 * Meng-escape nilai sel CSV sesuai RFC 4180.
 */
export function escapeCsvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * ヘッダー行とデータ行から CSV 文字列を組み立てる (CRLF 区切り)。
 * Builds a CSV string from a header row and data rows (CRLF-separated).
 * Membangun string CSV dari baris header dan baris data (dipisah CRLF).
 */
export function toCsv(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}
