import { App, applyDocumentTheme, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type { SupportedLanguage, UILanguage } from "@ssw/shared-types";
import { pickSupportedLanguage, renderLocalizedErrorNotice } from "./error-i18n.js";
import { pickUiLanguage } from "./language.js";
import { extractToolResultText } from "./notice.js";
import { setInnerHTML } from "./trusted-html.js";

type HostContextChangedParams = {
  theme?: Parameters<typeof applyDocumentTheme>[0];
  locale?: string;
};

export interface WidgetBootstrapOptions<TStructured> {
  appName: string;
  appVersion: string;
  toolName: string;
  rootEl: HTMLElement;
  initialLanguage?: UILanguage;
  renderSkeleton: (lang: UILanguage) => string;
  renderResult: (result: TStructured, lang: UILanguage) => void;
  onLanguageChanged?: (lang: UILanguage) => void;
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

  const app = new App({ name: options.appName, version: options.appVersion }, {});

  app.onhostcontextchanged = (params: HostContextChangedParams) => {
    if (params.theme !== undefined) {
      applyDocumentTheme(params.theme);
    }
    if (!langOverridden) {
      currentLang = pickUiLanguage(params.locale);
      options.onLanguageChanged?.(currentLang);
    }
    currentErrorLang = pickSupportedLanguage(params.locale, navigator.language);
  };

  app.ontoolinput = () => {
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
