import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const LOADING_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "行政書士承認スタジオを読み込み中…",
  en: "Loading gyoseishoshi approval studio…",
  id: "Memuat studio persetujuan gyoseishoshi…",
};

export function renderSkeleton(lang: UILanguage): string {
  return `<div class="skeleton-stack">${renderSkeletonBlock(lang, 4, LOADING_LABEL_BY_LANG[lang])}</div>`;
}
