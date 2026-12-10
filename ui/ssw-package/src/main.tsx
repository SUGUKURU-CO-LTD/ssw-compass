import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type { SupportedLanguage, UILanguage } from "@ssw/shared-types";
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
import { type PackageOutput, render, type UpgradeNoticePayload } from "./render.js";
import { renderSkeleton } from "./skeleton.js";

const root = getElement("root", HTMLDivElement);

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let currentOutput: PackageOutput | null = null;
let currentUpgradeNotice: UpgradeNoticePayload | undefined;
let idempotencyKey = "";
let caseHandle: string | undefined;

setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, SSW_INTERACTIVE_APP_CAPABILITIES);

async function refreshPackageStatus(key: string): Promise<void> {
  idempotencyKey = key;
  if (!canCallServerTools(app)) return;
  try {
    const res = await app.callServerTool({
      name: "get_package_status",
      arguments: {
        idempotency_key: key,
        language: currentLang,
      },
    });
    const meta = (res as { _meta?: Record<string, unknown> })._meta;
    currentUpgradeNotice = meta?.["compass/upgrade_notice"] as UpgradeNoticePayload | undefined;
    if (res.structuredContent !== undefined) {
      currentOutput = res.structuredContent as PackageOutput;
      rerender();
    }
  } catch {
    // Keep current view if status refresh fails.
  }
}

function rerender(): void {
  if (currentOutput === null) return;
  const output = currentOutput;
  runWithViewTransition(() => {
    render(output, currentLang, root, {
      app,
      hostCapabilities: app.getHostCapabilities(),
      idempotencyKey,
      caseHandle,
      upgradeNotice: currentUpgradeNotice,
      canRefresh: canCallServerTools(app),
      onRefresh: (key) => {
        void refreshPackageStatus(key);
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
  if (currentOutput !== null) rerender();
};

app.ontoolinput = (params) => {
  const args = params.arguments;
  if (args) {
    if (typeof args["idempotency_key"] === "string") {
      idempotencyKey = args["idempotency_key"];
    }
    if (typeof args["case_handle"] === "string") {
      caseHandle = args["case_handle"];
    }
  }
  setInnerHTML(root, renderSkeleton(currentLang));
};

app.ontoolresult = (params) => {
  const meta = (params as { _meta?: Record<string, unknown> })._meta;
  const structured = params.structuredContent as PackageOutput | undefined;
  const noticeFromMeta = meta?.["compass/upgrade_notice"] as UpgradeNoticePayload | undefined;
  const noticeFromBody =
    structured !== undefined && "upgrade_notice" in structured
      ? structured.upgrade_notice
      : undefined;
  currentUpgradeNotice = noticeFromMeta ?? noticeFromBody;

  if (structured === undefined) {
    renderLocalizedErrorNotice({
      rootEl: root,
      language: currentErrorLang,
      kind: "error.communication_failed",
      detail: extractToolResultText(params),
      onRetry: () => {
        if (canCallServerTools(app) && idempotencyKey.length >= 8) {
          void refreshPackageStatus(idempotencyKey);
        } else if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [
              { type: "text", text: "Retry prepare_document_package / get_package_status." },
            ],
          });
        }
      },
    });
    return;
  }
  currentOutput = structured;
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
