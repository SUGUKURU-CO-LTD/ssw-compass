import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const SKELETON_ARIA_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "公式情報源を確認中",
  en: "Checking official sources",
  id: "Memeriksa sumber resmi",
};

export function renderSkeleton(lang: UILanguage): string {
  return renderSkeletonBlock(lang, 10, SKELETON_ARIA_LABEL_BY_LANG[lang]);
}
