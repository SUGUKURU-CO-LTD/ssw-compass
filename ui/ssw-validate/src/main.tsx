import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import {
  SSW_INDUSTRIES_ACTIVE,
  type SswIndustry,
  type SupportedLanguage,
  type UILanguage,
  type ValidateZairyuCompatibilityOutputType,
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
import { type EmploymentMode, render } from "./render.js";
import { renderSkeleton } from "./skeleton.js";

const root = getElement("root", HTMLDivElement);

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let currentResult: ValidateZairyuCompatibilityOutputType | null = null;
let employmentMode: EmploymentMode = "direct";
let renewalApplicationAccepted = false;
let intendedIndustry: SswIndustry = "agriculture";
let lastValidateArgs: Record<string, unknown> | undefined;

setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, SSW_INTERACTIVE_APP_CAPABILITIES);

async function recheckServer(): Promise<void> {
  if (!canCallServerTools(app) || lastValidateArgs === undefined) return;
  try {
    const res = await app.callServerTool({
      name: "validate_zairyu_compatibility",
      arguments: {
        ...lastValidateArgs,
        intended_industry: intendedIndustry,
        employment_type: employmentMode,
        renewal_application_accepted: renewalApplicationAccepted,
        language: currentLang,
      },
    });
    if (!res.isError && res.structuredContent !== undefined) {
      currentResult = res.structuredContent as ValidateZairyuCompatibilityOutputType;
      rerender();
    }
  } catch {
    // Keep current result if server recheck fails.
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
      employmentMode,
      renewalApplicationAccepted,
      intendedIndustry,
      canRecheck: canCallServerTools(app) && lastValidateArgs !== undefined,
      canFollowup: canSendChat || canCtx,
      onEmploymentModeChange: (mode) => {
        employmentMode = mode;
        rerender();
        void recheckServer();
      },
      onRenewalAcceptedToggle: (accepted) => {
        renewalApplicationAccepted = accepted;
        rerender();
        void recheckServer();
      },
      onIndustryChange: (ind) => {
        intendedIndustry = ind;
        rerender();
        void recheckServer();
      },
      onRecheck: () => {
        void recheckServer();
      },
      onFollowup: (msg) => {
        if (canSendChat) {
          void app.sendMessage({ role: "user", content: [{ type: "text", text: msg }] });
        } else if (canCtx) {
          void app.updateModelContext({ content: [{ type: "text", text: msg }] });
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
  if (args) {
    lastValidateArgs = args;
    const rawInd = args["intended_industry"];
    if (
      typeof rawInd === "string" &&
      (SSW_INDUSTRIES_ACTIVE as readonly string[]).includes(rawInd)
    ) {
      intendedIndustry = rawInd as SswIndustry;
    }
    if (args["employment_type"] === "direct" || args["employment_type"] === "dispatch") {
      employmentMode = args["employment_type"];
    }
    if (typeof args["renewal_application_accepted"] === "boolean") {
      renewalApplicationAccepted = args["renewal_application_accepted"];
    }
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
        if (canCallServerTools(app) && lastValidateArgs !== undefined) {
          void recheckServer();
        } else if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry validate_zairyu_compatibility." }],
          });
        }
      },
    });
    return;
  }
  currentResult = structured as ValidateZairyuCompatibilityOutputType;
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
