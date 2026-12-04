import {
  type App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

export type HostTheme = Parameters<typeof applyDocumentTheme>[0];
export type HostStyleVariables = Parameters<typeof applyHostStyleVariables>[0];
export type HostContextLike = {
  theme?: HostTheme | undefined;
  locale?: string | undefined;
  styles?: { variables?: HostStyleVariables | undefined } | undefined;
};
export type HostCapabilitiesLike = ReturnType<App["getHostCapabilities"]>;

export interface CapabilityAppLike {
  getHostCapabilities?: () => HostCapabilitiesLike;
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
  }
  if (ctx.styles?.variables !== undefined) {
    applyHostStyleVariables(ctx.styles.variables, targetEl);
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
 * View Transitions API (`document.startViewTransition`) を利用して DOM 更新を実行する。
 * `prefers-reduced-motion: reduce` または未対応環境では即時更新へフォールバックする。
 */
export function runWithViewTransition(updateDom: () => void, afterFinish?: () => void): void {
  if (typeof document === "undefined") {
    updateDom();
    afterFinish?.();
    return;
  }
  const docWithVt = document as Document & {
    startViewTransition?: (cb: () => void) => { finished?: Promise<unknown> };
  };
  if (typeof docWithVt.startViewTransition === "function" && !isReducedMotionPreferred()) {
    try {
      const transition = docWithVt.startViewTransition(() => {
        updateDom();
      });
      if (transition?.finished && typeof transition.finished.finally === "function") {
        void transition.finished.finally(() => {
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
