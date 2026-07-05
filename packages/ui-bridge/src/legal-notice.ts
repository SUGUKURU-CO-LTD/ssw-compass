import type { UILanguage } from "@ssw/shared-types";
import { escapeAttr } from "./escape.js";

export const L1_NOTICE_BY_LANG: Record<UILanguage, string> = {
  ja: "\u{1F4CD} 一般情報の羅針盤 — 個別案件は行政書士へ",
  en: "\u{1F4CD} Compass for general info — individual cases: gyoseishoshi",
  id: "\u{1F4CD} Kompas informasi umum — kasus individu: gyoseishoshi",
};

export function renderL1Notice(lang: UILanguage): string {
  return `<small class="notice-l1" role="note" aria-label="service scope notice">${escapeAttr(L1_NOTICE_BY_LANG[lang])}</small>`;
}

export function renderDisclaimerNote(disclaimer: string): string {
  return `<p role="note" class="disclaimer">${escapeAttr(disclaimer)}</p>`;
}
