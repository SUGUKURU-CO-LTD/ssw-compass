import {
  type App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

export type HostTheme = Parameters<typeof applyDocumentTheme>[0];
export type HostStyleVariables = Parameters<typeof applyHostStyleVariables>[0];
export type HostDisplayMode = Parameters<App["requestDisplayMode"]>[0]["mode"];
export type InteractiveAppCapabilities = NonNullable<ConstructorParameters<typeof App>[1]>;
export type HostContextLike = {
  theme?: HostTheme | undefined;
  locale?: string | undefined;
  displayMode?: HostDisplayMode | undefined;
  availableDisplayModes?: readonly HostDisplayMode[] | undefined;
  styles?: { variables?: HostStyleVariables | undefined } | undefined;
};
export type HostCapabilitiesLike = ReturnType<App["getHostCapabilities"]>;

/**
 * Claude 等の MCP Apps ホストに対してインライン表示と拡大表示 (サイドパネル/フルスクリーン) の
 * 双方をサポートすることを `ui/initialize` で宣言する共通 capability。
 */
export const SSW_INTERACTIVE_APP_CAPABILITIES: InteractiveAppCapabilities = {
  availableDisplayModes: ["inline", "fullscreen"],
};

export interface CapabilityAppLike {
  getHostCapabilities?: () => HostCapabilitiesLike;
}

export interface DisplayModeAppLike {
  getHostContext?: () => HostContextLike | undefined;
  requestDisplayMode?: (params: { mode: HostDisplayMode }) => Promise<{ mode: HostDisplayMode }>;
}

/**
 * SEP-1865 ホストテーマ・スタイル変数を適用する (初期 connect 後および onhostcontextchanged 用)。
 * Applies SEP-1865 theme (`data-theme`) and CSS host style variables (`--color-*`, `--font-*`).
 */
export function applyHostThemeAndStyles(
  ctx: HostContextLike | undefined,
  targetEl?: HTMLElement,
): void {
  if (!ctx) return;
  if (ctx.theme !== undefined) {
    applyDocumentTheme(ctx.theme);
    if (typeof document !== "undefined") {
      document.documentElement.dataset["theme"] = ctx.theme;
    }
  }
  if (ctx.styles?.variables !== undefined) {
    applyHostStyleVariables(ctx.styles.variables, targetEl);
  }
  if (ctx.displayMode !== undefined && typeof document !== "undefined") {
    document.documentElement.dataset["displayMode"] = ctx.displayMode;
  }
}

/**
 * ホストがチャットへのメッセージ送信 (`ui/message`) をサポートするか判定する。
 * Antigravity の `global` ビューでは false になるため、チャット誘導ボタンを非表示にできる。
 */
export function canSendChatPrompt(app: CapabilityAppLike | undefined): boolean {
  return app?.getHostCapabilities?.()?.message !== undefined;
}

/**
 * ホストがモデルコンテキスト更新 (`ui/update-model-context`) をサポートするか判定する。
 * Antigravity の `global` ビューでは false になる。
 */
export function canUpdateContext(app: CapabilityAppLike | undefined): boolean {
  return app?.getHostCapabilities?.()?.updateModelContext !== undefined;
}

/**
 * ホストがサーバーツール呼び出し (`tools/call` プロキシ) をサポートするか判定する。
 */
export function canCallServerTools(app: CapabilityAppLike | undefined): boolean {
  const caps = app?.getHostCapabilities?.();
  return caps === undefined || caps.serverTools !== undefined;
}

/**
 * ホストが外部リンクオープン (`ui/open-link`) をサポートするか判定する。
 */
export function canOpenLinks(app: CapabilityAppLike | undefined): boolean {
  return app?.getHostCapabilities?.()?.openLinks !== undefined;
}

/**
 * ホストがフルスクリーン / サイドパネル拡大表示への切り替えをサポートするか判定する。
 */
export function canToggleFullscreen(app: DisplayModeAppLike | undefined): boolean {
  if (!app || typeof app.requestDisplayMode !== "function") return false;
  const modes = app.getHostContext?.()?.availableDisplayModes;
  return Array.isArray(modes) && modes.includes("fullscreen");
}

/**
 * 現在のホスト表示モードが `"fullscreen"` かどうかを返す。
 */
export function isFullscreenDisplayMode(app: DisplayModeAppLike | undefined): boolean {
  return app?.getHostContext?.()?.displayMode === "fullscreen";
}

/**
 * インライン表示とフルスクリーン表示をトグル要求する。
 */
export async function toggleFullscreenDisplayMode(
  app: DisplayModeAppLike | undefined,
): Promise<HostDisplayMode | null> {
  if (!app || typeof app.requestDisplayMode !== "function") return null;
  const targetMode: HostDisplayMode = isFullscreenDisplayMode(app) ? "inline" : "fullscreen";
  try {
    const res = await app.requestDisplayMode({ mode: targetMode });
    if (typeof document !== "undefined") {
      document.documentElement.dataset["displayMode"] = res.mode;
    }
    return res.mode;
  } catch {
    return null;
  }
}

/**
 * `prefers-reduced-motion: reduce` を尊重するヘルパー。
 */
export function isReducedMotionPreferred(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

/**
 * クロスオリジン iframe 内で実行されているかを判定する。
 * Returns true when running inside an embedded iframe (e.g. Claude / ChatGPT MCP Apps host).
 */
export function isEmbeddedIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * View Transitions API (`document.startViewTransition`) を利用して DOM 更新を実行する。
 * クロスオリジン iframe 内（Claude 等の仮想化埋め込みでは `InvalidStateError` /
 * `AbortError` や OOPIF 合成崩れを引き起こすため）、非表示タブ、または
 * `prefers-reduced-motion: reduce` 環境では即時更新へフォールバックする。
 */
export function runWithViewTransition(updateDom: () => void, afterFinish?: () => void): void {
  if (typeof document === "undefined") {
    updateDom();
    afterFinish?.();
    return;
  }
  const docWithVt = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready?: Promise<unknown>;
      updateCallbackDone?: Promise<unknown>;
      finished?: Promise<unknown>;
    };
  };
  const canAnimate =
    typeof docWithVt.startViewTransition === "function" &&
    !isEmbeddedIframe() &&
    !isReducedMotionPreferred() &&
    document.visibilityState !== "hidden";
  if (canAnimate) {
    try {
      const transition = docWithVt.startViewTransition?.(() => {
        updateDom();
      });
      transition?.ready?.catch(() => {});
      transition?.updateCallbackDone?.catch(() => {});
      if (transition?.finished && typeof transition.finished.then === "function") {
        void transition.finished
          .catch(() => {})
          .finally(() => {
            afterFinish?.();
          });
      } else {
        afterFinish?.();
      }
      return;
    } catch {
      // Fall back to synchronous update if startViewTransition throws.
    }
  }
  updateDom();
  afterFinish?.();
}
