import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const SKELETON_ARIA_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "在留資格の適合性を確認中",
  en: "Checking residence-status compatibility",
  id: "Memeriksa kecocokan status izin tinggal",
};

export function renderSkeleton(lang: UILanguage): string {
  return renderSkeletonBlock(lang, 7, SKELETON_ARIA_LABEL_BY_LANG[lang]);
}
