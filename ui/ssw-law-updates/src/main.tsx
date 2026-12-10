import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type {
  AffectingRoleType,
  LawUpdateCategoryType,
  ListLawUpdatesOutputType,
  SupportedLanguage,
  UILanguage,
} from "@ssw/shared-types";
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
import { render } from "./render.js";
import { renderSkeleton } from "./skeleton.js";

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let currentResult: ListLawUpdatesOutputType | null = null;
let activeCategory: LawUpdateCategoryType = "all";
let activeRole: AffectingRoleType = "all";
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
  const args = params.arguments;
  if (args && typeof args["category"] === "string") {
    activeCategory = args["category"] as LawUpdateCategoryType;
  }
  if (args && typeof args["affecting_role"] === "string") {
    activeRole = args["affecting_role"] as AffectingRoleType;
  }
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
        if (canCallServerTools(app)) {
          void app.callServerTool({
            name: "list_law_updates",
            arguments: {
              category: activeCategory,
              affecting_role: activeRole,
              language: currentLang,
            },
          });
        } else if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry list_law_updates." }],
          });
        }
      },
    });
    return;
  }
  currentResult = structured as ListLawUpdatesOutputType;
  rerender();
};

async function applyServerFilters(
  nextCategory: LawUpdateCategoryType,
  nextRole: AffectingRoleType,
): Promise<void> {
  activeCategory = nextCategory;
  activeRole = nextRole;
  rerender();
  if (canCallServerTools(app)) {
    try {
      const res = await app.callServerTool({
        name: "list_law_updates",
        arguments: {
          category: nextCategory,
          affecting_role: nextRole,
          language: currentLang,
        },
      });
      if (!res.isError && res.structuredContent !== undefined) {
        currentResult = res.structuredContent as ListLawUpdatesOutputType;
        rerender();
      }
    } catch {
      // Keep client-side filtered view if server tool refresh fails.
    }
  }
}

function rerender(): void {
  if (currentResult === null) return;
  const result = currentResult;
  const canSendChat = canSendChatPrompt(app);
  const canCtx = canUpdateContext(app);

  runWithViewTransition(() => {
    render(result, currentLang, root, {
      app,
      hostCapabilities: app.getHostCapabilities(),
      activeCategory,
      activeRole,
      canFollowup: canSendChat || canCtx,
      onCategoryChange: (cat) => {
        void applyServerFilters(cat, activeRole);
      },
      onRoleChange: (role) => {
        void applyServerFilters(activeCategory, role);
      },
      onFollowup: (label) => {
        if (canSendChat) {
          void app.sendMessage({ role: "user", content: [{ type: "text", text: label }] });
        } else if (canCtx) {
          void app.updateModelContext({ content: [{ type: "text", text: label }] });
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
