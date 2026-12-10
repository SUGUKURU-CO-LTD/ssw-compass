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
import {
  type ApprovalCapturedInput,
  type ApprovalOutput,
  render,
  type SupportedApprovalMethod,
  type UpgradeNoticePayload,
} from "./render.js";
import { renderSkeleton } from "./skeleton.js";

const root = getElement("root", HTMLDivElement);

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let currentOutput: ApprovalOutput | null = null;
let currentUpgradeNotice: UpgradeNoticePayload | undefined;
let confirmed = false;
let editNote = "";

let capturedInput: ApprovalCapturedInput = {
  case_id: "",
  draft_document_id: "",
  draft_content_hash: "",
  approval_method: "checkbox_only",
  approver_gyoseishoshi_number: "",
};

setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, SSW_INTERACTIVE_APP_CAPABILITIES);

async function submitDecision(decision: "approve" | "edit" | "reject"): Promise<void> {
  if (!canCallServerTools(app) || currentOutput === null || !("case_id" in currentOutput)) return;
  const reqState = "requestState" in currentOutput ? currentOutput.requestState : undefined;
  const args: Record<string, unknown> = {
    case_id: currentOutput.case_id || capturedInput.case_id,
    draft_document_id: currentOutput.draft_document_id || capturedInput.draft_document_id,
    draft_content_hash: capturedInput.draft_content_hash,
    approval_method: capturedInput.approval_method,
    approver_gyoseishoshi_number:
      currentOutput.approver_gyoseishoshi_number ?? capturedInput.approver_gyoseishoshi_number,
    inputResponses: {
      approval: decision,
      ...(editNote.trim().length > 0 ? { edit_note: editNote.trim() } : {}),
    },
    language: currentLang,
  };
  if (
    capturedInput.approval_method === "checkbox_with_seal" &&
    capturedInput.seal_image_base64 !== undefined
  ) {
    args["seal_image_base64"] = capturedInput.seal_image_base64;
  }
  if (capturedInput.notes !== undefined && capturedInput.notes.length > 0) {
    args["notes"] = capturedInput.notes;
  }
  if (reqState !== undefined) {
    args["requestState"] = reqState;
  }

  try {
    const res = await app.callServerTool({
      name: "submit_gyoseishoshi_approval",
      arguments: args,
    });
    const meta = (res as { _meta?: Record<string, unknown> })._meta;
    currentUpgradeNotice = meta?.["compass/upgrade_notice"] as UpgradeNoticePayload | undefined;
    if (res.structuredContent !== undefined) {
      currentOutput = res.structuredContent as ApprovalOutput;
      rerender();
    }
  } catch {
    // Keep studio visible if submission fails.
  }
}

function rerender(): void {
  if (currentOutput === null) return;
  const output = currentOutput;
  runWithViewTransition(() => {
    render(output, currentLang, root, {
      app,
      hostCapabilities: app.getHostCapabilities(),
      capturedInput,
      confirmed,
      editNote,
      upgradeNotice: currentUpgradeNotice,
      canCallTool: canCallServerTools(app),
      onInputFieldChange: (patch) => {
        capturedInput = { ...capturedInput, ...patch };
      },
      onConfirmChange: (checked) => {
        confirmed = checked;
      },
      onEditNoteChange: (note) => {
        editNote = note;
      },
      onDecision: (decision) => {
        void submitDecision(decision);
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
    const rawMethod = args["approval_method"];
    const method: SupportedApprovalMethod =
      rawMethod === "checkbox_with_seal" ? "checkbox_with_seal" : "checkbox_only";
    capturedInput = {
      case_id: typeof args["case_id"] === "string" ? args["case_id"] : capturedInput.case_id,
      draft_document_id:
        typeof args["draft_document_id"] === "string"
          ? args["draft_document_id"]
          : capturedInput.draft_document_id,
      draft_content_hash:
        typeof args["draft_content_hash"] === "string"
          ? args["draft_content_hash"]
          : capturedInput.draft_content_hash,
      approval_method: method,
      seal_image_base64:
        typeof args["seal_image_base64"] === "string" ? args["seal_image_base64"] : undefined,
      approver_gyoseishoshi_number:
        typeof args["approver_gyoseishoshi_number"] === "string"
          ? args["approver_gyoseishoshi_number"]
          : capturedInput.approver_gyoseishoshi_number,
      notes: typeof args["notes"] === "string" ? args["notes"] : undefined,
    };
  }
  setInnerHTML(root, renderSkeleton(currentLang));
};

app.ontoolresult = (params) => {
  const meta = (params as { _meta?: Record<string, unknown> })._meta;
  const structured = params.structuredContent as ApprovalOutput | undefined;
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
        if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry submit_gyoseishoshi_approval." }],
          });
        }
      },
    });
    return;
  }
  currentOutput = structured;
  confirmed = false;
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
