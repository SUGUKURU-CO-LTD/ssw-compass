import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type { SupportedLanguage, UILanguage } from "@ssw/shared-types";
import { pickSupportedLanguage, renderLocalizedErrorNotice } from "./error-i18n.js";
import {
  applyHostThemeAndStyles,
  type HostContextLike,
  SSW_INTERACTIVE_APP_CAPABILITIES,
} from "./host-context.js";
import { pickUiLanguage } from "./language.js";
import { extractToolResultText } from "./notice.js";
import { setInnerHTML } from "./trusted-html.js";

export interface WidgetBootstrapOptions<TStructured> {
  appName: string;
  appVersion: string;
  toolName: string;
  rootEl: HTMLElement;
  initialLanguage?: UILanguage;
  renderSkeleton: (lang: UILanguage) => string;
  renderResult: (result: TStructured, lang: UILanguage) => void;
  onLanguageChanged?: (lang: UILanguage) => void;
  onToolInput?: (args: Record<string, unknown> | undefined) => void;
  onHostContextChanged?: (ctx: HostContextLike) => void;
}

export interface WidgetBootstrapController {
  app: App;
  getLanguage: () => UILanguage;
  setLanguage: (lang: UILanguage) => void;
}

export async function bootstrapWidget<TStructured>(
  options: WidgetBootstrapOptions<TStructured>,
): Promise<WidgetBootstrapController> {
  let currentLang = options.initialLanguage ?? "ja";
  let currentErrorLang: SupportedLanguage = "ja";
  let langOverridden = false;

  setInnerHTML(options.rootEl, options.renderSkeleton(currentLang));

  const app = new App(
    { name: options.appName, version: options.appVersion },
    SSW_INTERACTIVE_APP_CAPABILITIES,
  );

  app.onhostcontextchanged = (params: HostContextLike) => {
    applyHostThemeAndStyles(params);
    if (!langOverridden && params.locale !== undefined) {
      currentLang = pickUiLanguage(params.locale);
      options.onLanguageChanged?.(currentLang);
    }
    if (params.locale !== undefined) {
      currentErrorLang = pickSupportedLanguage(params.locale, navigator.language);
    }
    options.onHostContextChanged?.(params);
  };

  app.ontoolinput = (params) => {
    options.onToolInput?.(params.arguments);
    setInnerHTML(options.rootEl, options.renderSkeleton(currentLang));
  };

  app.ontoolresult = (params) => {
    const structured = params.structuredContent;
    if (structured === undefined) {
      renderLocalizedErrorNotice({
        rootEl: options.rootEl,
        language: currentErrorLang,
        kind: "error.communication_failed",
        detail: extractToolResultText(params),
        onRetry: () => {
          (app as unknown as { updateModelContext?: (ctx: unknown) => void }).updateModelContext?.({
            error_kind: "communication_failed",
            tool: options.toolName,
            retriable: true,
          });
        },
      });
      return;
    }
    options.renderResult(structured as TStructured, currentLang);
  };

  await app.connect(new PostMessageTransport(window.parent, window.parent));
  const initialCtx = app.getHostContext();
  applyHostThemeAndStyles(initialCtx);
  if (!langOverridden && initialCtx?.locale !== undefined) {
    currentLang = pickUiLanguage(initialCtx.locale);
  }
  currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);

  return {
    app,
    getLanguage: () => currentLang,
    setLanguage: (lang: UILanguage) => {
      langOverridden = true;
      currentLang = lang;
      options.onLanguageChanged?.(lang);
    },
  };
}
