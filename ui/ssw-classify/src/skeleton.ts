import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const SKELETON_ARIA_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "申請種別を判定中",
  en: "Classifying procedure",
  id: "Mengklasifikasikan prosedur",
};

export function renderSkeleton(lang: UILanguage): string {
  return renderSkeletonBlock(lang, 8, SKELETON_ARIA_LABEL_BY_LANG[lang]);
}
