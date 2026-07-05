import type { UILanguage } from "@ssw/shared-types";
import { renderSkeletonBlock } from "@ssw/ui-bridge";

const SKELETON_ARIA_LABEL_BY_LANG: Record<UILanguage, string> = {
  ja: "期限タイムラインを確認中",
  en: "Checking deadline timeline",
  id: "Memeriksa linimasa tenggat waktu",
};

export function renderSkeleton(lang: UILanguage): string {
  return renderSkeletonBlock(lang, 9, SKELETON_ARIA_LABEL_BY_LANG[lang]);
}
