/**
 * ツール結果の持ち帰り用テキスト整形ヘルパー (CSV / TSV / Markdown テーブル)。
 * Export helpers for taking tool results away (CSV / TSV / Markdown tables).
 */

/**
 * CSV セル値をエスケープする (RFC 4180準拠: カンマ・改行・二重引用符を含む場合は引用)。
 */
export function escapeCsvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * ヘッダー行とデータ行から CSV 文字列を組み立てる (CRLF 区切り)。
 */
export function toCsv(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

/**
 * TSV セル値を正規化する (タブ・CR/LF を単一スペースへ置換し、表計算ソフト貼り付け時の列崩れを防止)。
 */
export function escapeTsvCell(value: string): string {
  return value.replace(/[\t\r\n]+/g, " ").trim();
}

/**
 * ヘッダー行とデータ行から TSV 文字列を組み立てる (Excel / Google Sheets 貼り付け用)。
 */
export function toTsv(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  return [headers, ...rows].map((row) => row.map(escapeTsvCell).join("\t")).join("\n");
}

/**
 * Markdown テーブルセル値をエスケープする。
 */
export function escapeMarkdownCell(value: string): string {
  return value
    .replace(/\|/g, "\\|")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

/**
 * ヘッダー行とデータ行から Markdown テーブルを組み立てる。
 */
export function toMarkdownTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const headerLine = `| ${headers.map(escapeMarkdownCell).join(" | ")} |`;
  const dividerLine = `| ${headers.map(() => "---").join(" | ")} |`;
  const bodyLines = rows.map((row) => `| ${row.map(escapeMarkdownCell).join(" | ")} |`);
  return [headerLine, dividerLine, ...bodyLines].join("\n");
}
