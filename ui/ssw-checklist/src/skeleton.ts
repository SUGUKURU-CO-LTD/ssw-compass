import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const SKELETON_ARIA_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "必要書類を確認中",
  en: "Loading document checklist",
  id: "Memuat daftar dokumen",
};

export function renderSkeleton(lang: UILanguage): string {
  return renderSkeletonBlock(lang, 12, SKELETON_ARIA_LABEL_BY_LANG[lang]);
}
