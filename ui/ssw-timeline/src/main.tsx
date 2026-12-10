import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type {
  GetDeadlineTimelineInput,
  GetDeadlineTimelineOutput,
  SupportedLanguage,
  UILanguage,
} from "@ssw/shared-types";
import {
  applyHostThemeAndStyles,
  canCallServerTools,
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
import { type ExtendedTimelineOutput, render } from "./render.js";
import { renderSkeleton } from "./skeleton.js";

const root = getElement("root", HTMLDivElement);

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let currentResult: ExtendedTimelineOutput | null = null;
let visaCategory: GetDeadlineTimelineInput["visaCategory"] = "tokutei_ginou_1";
let eventContext: GetDeadlineTimelineInput["eventContext"] = "general";
let referenceYearMonth = "";

setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, SSW_INTERACTIVE_APP_CAPABILITIES);

async function recalculateTimeline(
  nextEventContext: GetDeadlineTimelineInput["eventContext"],
  nextRefYearMonth: string,
): Promise<void> {
  eventContext = nextEventContext;
  referenceYearMonth = nextRefYearMonth;
  if (!canCallServerTools(app)) {
    rerender();
    return;
  }
  const args: Record<string, unknown> = {
    visaCategory,
    eventContext: nextEventContext,
    language: currentLang,
  };
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(nextRefYearMonth)) {
    args["referenceYearMonth"] = nextRefYearMonth;
  }
  try {
    const res = await app.callServerTool({
      name: "get_deadline_timeline",
      arguments: args,
    });
    if (!res.isError && res.structuredContent !== undefined) {
      currentResult = res.structuredContent as ExtendedTimelineOutput;
      rerender();
    }
  } catch {
    // Keep existing timeline rendered if recalculation fails.
  }
}

function rerender(): void {
  if (currentResult === null) return;
  const result = currentResult;
  runWithViewTransition(() => {
    render(result, currentLang, root, {
      app,
      hostCapabilities: app.getHostCapabilities(),
      eventContext,
      referenceYearMonth,
      canRecalculate: canCallServerTools(app),
      onRecalculate: (nextContext, nextMonth) => {
        void recalculateTimeline(nextContext, nextMonth);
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
    if (typeof args["visaCategory"] === "string") {
      visaCategory = args["visaCategory"] as GetDeadlineTimelineInput["visaCategory"];
    }
    if (typeof args["eventContext"] === "string") {
      eventContext = args["eventContext"] as GetDeadlineTimelineInput["eventContext"];
    }
    if (typeof args["referenceYearMonth"] === "string") {
      referenceYearMonth = args["referenceYearMonth"];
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
        if (canCallServerTools(app)) {
          void recalculateTimeline(eventContext, referenceYearMonth);
        } else if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry get_deadline_timeline." }],
          });
        }
      },
    });
    return;
  }
  currentResult = structured as GetDeadlineTimelineOutput & ExtendedTimelineOutput;
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
