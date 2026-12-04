import { escapeAttr } from "./escape.js";

export interface ProgressBarOptions {
  value: number;
  max?: number;
  label: string;
  id?: string;
  className?: string;
}

/**
 * strict SHA-256 `style-src` CSP 準拠のため `el.style.width` を使わず
 * ネイティブ `<progress>` 要素を描画する。
 */
export function renderProgressBar(options: ProgressBarOptions): string {
  const max = options.max ?? 100;
  const clamped = Math.max(0, Math.min(max, Math.round(options.value)));
  const classes = ["ssw-progress", options.className].filter(Boolean).join(" ");
  const idAttr = options.id !== undefined ? ` id="${escapeAttr(options.id)}"` : "";
  return `<progress${idAttr} class="${escapeAttr(classes)}" value="${clamped}" max="${max}" aria-label="${escapeAttr(options.label)}">${clamped}%</progress>`;
}
