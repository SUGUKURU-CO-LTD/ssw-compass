import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const SKELETON_ARIA_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "制度変動情報を確認中",
  en: "Checking law updates",
  id: "Memeriksa pembaruan peraturan",
};

export function renderSkeleton(lang: UILanguage): string {
  return renderSkeletonBlock(lang, 9, SKELETON_ARIA_LABEL_BY_LANG[lang]);
}
