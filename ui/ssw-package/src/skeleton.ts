import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const LOADING_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "書類パッケージ状態を取得中…",
  en: "Checking document package status…",
  id: "Memeriksa status paket dokumen…",
};

export function renderSkeleton(lang: UILanguage): string {
  return `<div class="skeleton-stack">${renderSkeletonBlock(lang, 3, LOADING_LABEL_BY_LANG[lang])}</div>`;
}
