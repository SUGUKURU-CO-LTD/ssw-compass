import type { UILanguage } from "@ssw/shared-types";
import { escapeAttr } from "./escape.js";

export const DEFAULT_LOADING_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "公式情報を確認中…",
  en: "Checking official sources…",
  id: "Memeriksa sumber resmi…",
};

export function renderSkeletonBlock(
  lang: UILanguage,
  rows: number,
  label = DEFAULT_LOADING_LABEL_BY_LANG[lang],
): string {
  const lineRows = Array.from({ length: rows }, (_, index) => {
    const widthClass =
      index % 3 === 0 ? "skel-line--long" : index % 3 === 1 ? "skel-line--mid" : "";
    return `<span class="skel-line ${widthClass}" aria-hidden="true"></span>`;
  }).join("");
  return `<div class="skeleton" role="status" aria-live="polite" aria-label="${escapeAttr(label)}">${lineRows}</div>`;
}
