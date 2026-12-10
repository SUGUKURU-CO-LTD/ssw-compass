import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type { SearchVisaOutput, SupportedLanguage, UILanguage } from "@ssw/shared-types";
import {
  applyHostThemeAndStyles,
  canCallServerTools,
  canSendChatPrompt,
  canUpdateContext,
  extractToolResultText,
  getElement,
  type HostContextLike,
  pickSupportedLanguage,
  pickUiLanguage,
  renderLocalizedErrorNotice,
  runWithViewTransition,
  SSW_INTERACTIVE_APP_CAPABILITIES,
  setInnerHTML,
} from "@ssw/ui-bridge";
import { type MinistryFilter, render } from "./render.js";
import { renderSkeleton } from "./skeleton.js";

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let currentResult: SearchVisaOutput | null = null;
let showSources = true;
let activeMinistry: MinistryFilter = "all";
let lastSearchArgs: Record<string, unknown> | undefined;
let langOverridden = false;

const root = getElement("root", HTMLDivElement);
setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, SSW_INTERACTIVE_APP_CAPABILITIES);

app.onhostcontextchanged = (params: HostContextLike) => {
  applyHostThemeAndStyles(params);
  if (!langOverridden && params.locale !== undefined) {
    currentLang = pickUiLanguage(params.locale);
  }
  if (params.locale !== undefined) {
    currentErrorLang = pickSupportedLanguage(params.locale, navigator.language);
  }
  if (currentResult !== null) rerender();
};

app.ontoolinput = (params) => {
  lastSearchArgs = params.arguments;
  setInnerHTML(root, renderSkeleton(currentLang));
};

app.ontoolresult = (params) => {
  const structured = params.structuredContent;
  if (structured === undefined) {
    renderLocalizedErrorNotice({
      rootEl: root,
      language: currentErrorLang,
      kind: "error.communication_failed",
      detail: extractToolResultText(params),
      onRetry: () => {
        if (canCallServerTools(app) && lastSearchArgs !== undefined) {
          void app.callServerTool({ name: "search_visa", arguments: lastSearchArgs });
        } else if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry search_visa with the same arguments." }],
          });
        }
      },
    });
    return;
  }
  currentResult = structured as SearchVisaOutput;
  activeMinistry = "all";
  showSources = true;
  rerender();
};

function rerender(): void {
  if (currentResult === null) return;
  const result = currentResult;
  const caps = app.getHostCapabilities();
  const canSendChat = canSendChatPrompt(app);
  const canCtx = canUpdateContext(app);

  runWithViewTransition(() => {
    render(result, currentLang, root, showSources, activeMinistry, {
      app,
      hostCapabilities: caps,
      canFollowup: canSendChat || canCtx,
      canRefresh: canCallServerTools(app) && lastSearchArgs !== undefined,
      onToggleSources: () => {
        showSources = !showSources;
        rerender();
      },
      onMinistryFilter: (ministry) => {
        activeMinistry = ministry;
        rerender();
      },
      onRefresh: async () => {
        if (!canCallServerTools(app) || lastSearchArgs === undefined) return;
        const res = await app.callServerTool({
          name: "search_visa",
          arguments: { ...lastSearchArgs, language: currentLang },
        });
        if (!res.isError && res.structuredContent !== undefined) {
          currentResult = res.structuredContent as SearchVisaOutput;
          rerender();
        }
      },
      onFollowup: (label) => {
        if (canSendChat) {
          void app.sendMessage({
            role: "user",
            content: [{ type: "text", text: label }],
          });
        } else if (canCtx) {
          void app.updateModelContext({
            content: [{ type: "text", text: label }],
          });
        }
      },
      onLangChange: (lang) => {
        langOverridden = true;
        currentLang = lang;
        rerender();
      },
    });
  });
}

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
