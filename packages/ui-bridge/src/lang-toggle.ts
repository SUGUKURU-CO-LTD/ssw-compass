/**
 * ウィジェット内の言語切替 (ja/en/id) UI。
 * In-widget content language toggle (ja/en/id).
 * Pengalih bahasa konten di dalam widget (ja/en/id).
 *
 * 既定はホスト locale。利用者がホスト言語と異なる言語で読みたい場合に
 * ウィジェット側で上書きできるようにする (例: 日本語ホストの英語話者担当)。
 * The default follows the host locale; this lets a user override it locally
 * (e.g. an English speaker working inside a Japanese-locale host).
 *
 * UI コンテンツ辞書は現状 ja/en/id の 3 言語 (UI_LANGUAGES)。エラー通知は
 * 別途 10 言語対応 (renderLocalizedErrorNotice)。本トグルはコンテンツ言語用。
 */

import type { UILanguage } from "@ssw/shared-types";
import { escapeAttr } from "./escape.js";
import {
  canToggleFullscreen,
  type DisplayModeAppLike,
  type HostDisplayMode,
  isFullscreenDisplayMode,
  toggleFullscreenDisplayMode,
} from "./host-context.js";

const LANG_LABEL: Record<UILanguage, string> = {
  ja: "日本語",
  en: "English",
  id: "Bahasa",
};

const ARIA_LABEL: Record<UILanguage, string> = {
  ja: "表示言語",
  en: "Display language",
  id: "Bahasa tampilan",
};

const EXPAND_LABEL: Record<UILanguage, { expand: string; collapse: string }> = {
  ja: { expand: "⤢ 拡大", collapse: "⤡ 標準" },
  en: { expand: "⤢ Expand", collapse: "⤡ Inline" },
  id: { expand: "⤢ Perbesar", collapse: "⤡ Standar" },
};

const EXPAND_ARIA: Record<UILanguage, { expand: string; collapse: string }> = {
  ja: { expand: "拡大表示に切り替え", collapse: "インライン表示に戻す" },
  en: { expand: "Expand to fullscreen view", collapse: "Return to inline view" },
  id: { expand: "Perbesar ke tampilan penuh", collapse: "Kembali ke tampilan sebaris" },
};

/**
 * 言語切替セグメント（およびホスト対応時は拡大表示トグル）の HTML 文字列を返す。
 * Returns the language toggle markup (plus fullscreen toggle when supported by host).
 * Mengembalikan markup pengalih bahasa (serta tombol layar penuh bila didukung host).
 */
export function renderLanguageToggle(current: UILanguage, app?: DisplayModeAppLike): string {
  const buttons = (Object.keys(LANG_LABEL) as UILanguage[])
    .map((lang) => {
      const active = lang === current;
      return `<button type="button" class="ssw-lang-btn${active ? " ssw-lang-btn--active" : ""}" data-ssw-lang="${escapeAttr(lang)}" aria-pressed="${active ? "true" : "false"}">${escapeAttr(LANG_LABEL[lang])}</button>`;
    })
    .join("");
  const langGroup = `<div class="ssw-lang-toggle" role="group" aria-label="${escapeAttr(ARIA_LABEL[current])}">${buttons}</div>`;
  if (!canToggleFullscreen(app)) {
    return langGroup;
  }
  const fullscreen = isFullscreenDisplayMode(app);
  const text = fullscreen ? EXPAND_LABEL[current].collapse : EXPAND_LABEL[current].expand;
  const aria = fullscreen ? EXPAND_ARIA[current].collapse : EXPAND_ARIA[current].expand;
  const displayGroup = `<div class="ssw-lang-toggle"><button type="button" class="ssw-lang-btn${fullscreen ? " ssw-lang-btn--active" : ""}" data-ssw-display-toggle="true" aria-pressed="${fullscreen ? "true" : "false"}" aria-label="${escapeAttr(aria)}">${escapeAttr(text)}</button></div>`;
  return `${langGroup}${displayGroup}`;
}

/**
 * 言語切替ボタン（および拡大表示トグルボタン）に click ハンドラを取り付ける。render 後に毎回呼ぶ。
 * Wires click handlers onto the language and display-mode toggle buttons. Call after each render.
 * Memasang handler klik pada tombol bahasa dan mode tampilan. Panggil setelah render.
 */
export function wireLanguageToggle(
  rootEl: HTMLElement,
  onChange: (lang: UILanguage) => void,
  app?: DisplayModeAppLike,
  onDisplayModeChange?: (mode: HostDisplayMode) => void,
): void {
  for (const button of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-ssw-lang]"))) {
    button.addEventListener("click", () => {
      const value = button.getAttribute("data-ssw-lang");
      if (value === "ja" || value === "en" || value === "id") {
        onChange(value);
      }
    });
  }
  if (app !== undefined) {
    const activeLangBtn = rootEl.querySelector<HTMLButtonElement>(
      "[data-ssw-lang][aria-pressed='true']",
    );
    const rawLang = activeLangBtn?.getAttribute("data-ssw-lang");
    const activeLang: UILanguage = rawLang === "en" || rawLang === "id" ? rawLang : "ja";
    for (const btn of Array.from(
      rootEl.querySelectorAll<HTMLButtonElement>("[data-ssw-display-toggle]"),
    )) {
      btn.addEventListener("click", () => {
        void toggleFullscreenDisplayMode(app).then((mode) => {
          if (mode !== null) {
            const fullscreen = mode === "fullscreen";
            btn.classList.toggle("ssw-lang-btn--active", fullscreen);
            btn.setAttribute("aria-pressed", fullscreen ? "true" : "false");
            btn.setAttribute(
              "aria-label",
              fullscreen ? EXPAND_ARIA[activeLang].collapse : EXPAND_ARIA[activeLang].expand,
            );
            btn.textContent = fullscreen
              ? EXPAND_LABEL[activeLang].collapse
              : EXPAND_LABEL[activeLang].expand;
            onDisplayModeChange?.(mode);
          }
        });
      });
    }
  }
}
