import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type {
  ClassifyProcedureOutput,
  ListVisaDocumentsOutput,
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
import { type ClassifierState, isApplicant, isIndustry, isOrganization, render } from "./render.js";
import { renderSkeleton } from "./skeleton.js";

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let currentResult: ClassifyProcedureOutput | null = null;
let inlineDocs: ListVisaDocumentsOutput | null = null;
let targetStatusArg = "tokutei_ginou_1";
let currentState: ClassifierState = {
  procedure: "change",
  receivingOrganizationProfile: "corporation",
  applicantProfile: "no_exemption",
  industry: "agriculture",
  showSources: false,
};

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
  if (args) {
    if (typeof args["targetStatus"] === "string") {
      targetStatusArg = args["targetStatus"];
    }
    const ind = typeof args["industry"] === "string" ? args["industry"] : null;
    const org =
      typeof args["receivingOrganizationProfile"] === "string"
        ? args["receivingOrganizationProfile"]
        : null;
    const appProf = typeof args["applicantProfile"] === "string" ? args["applicantProfile"] : null;
    currentState = {
      ...currentState,
      ...(isIndustry(ind) ? { industry: ind } : {}),
      ...(isOrganization(org) ? { receivingOrganizationProfile: org } : {}),
      ...(isApplicant(appProf) ? { applicantProfile: appProf } : {}),
    };
  }
  setInnerHTML(root, renderSkeleton(currentLang));
};

async function fetchDocumentsInline(): Promise<void> {
  if (!canCallServerTools(app)) return;
  const visaCategory =
    targetStatusArg === "tokutei_ginou_2" ? "tokutei_ginou_2" : "tokutei_ginou_1";
  try {
    const res = await app.callServerTool({
      name: "list_visa_documents",
      arguments: {
        visaCategory,
        procedure: currentState.procedure,
        industry: currentState.industry,
        receiving_organization_profile: currentState.receivingOrganizationProfile,
        applicant_profile: currentState.applicantProfile,
        include_omission_conditions: true,
        language: currentLang,
      },
    });
    if (!res.isError && res.structuredContent !== undefined) {
      inlineDocs = res.structuredContent as ListVisaDocumentsOutput;
      rerender();
    }
  } catch {
    // Keep classifier visible if tool call fails.
  }
}

function rerender(): void {
  if (currentResult === null) return;
  const result = currentResult;
  const canSendChat = canSendChatPrompt(app);
  const canCtx = canUpdateContext(app);

  runWithViewTransition(() => {
    render(result, currentLang, root, currentState, {
      app,
      inlineDocs,
      canFetchDocs: canCallServerTools(app),
      canSendOrUpdate: canSendChat || canCtx,
      onProcedureChange: (procedure) => {
        inlineDocs = null;
        currentState = {
          ...currentState,
          procedure,
          receivingOrganizationProfile:
            procedure === "renewal" ? "not_applicable" : currentState.receivingOrganizationProfile,
        };
        rerender();
      },
      onOrganizationChange: (receivingOrganizationProfile) => {
        inlineDocs = null;
        currentState = { ...currentState, receivingOrganizationProfile };
        rerender();
      },
      onApplicantChange: (applicantProfile) => {
        inlineDocs = null;
        currentState = { ...currentState, applicantProfile };
        rerender();
      },
      onIndustryChange: (industry) => {
        inlineDocs = null;
        currentState = { ...currentState, industry };
        rerender();
      },
      onToggleSources: () => {
        currentState = { ...currentState, showSources: !currentState.showSources };
        rerender();
      },
      onSimulatorToggle: (open) => {
        currentState = { ...currentState, simulatorOpen: open };
      },
      onLangChange: (lang) => {
        langOverridden = true;
        currentLang = lang;
        rerender();
      },
      onFetchDocuments: () => {
        void fetchDocumentsInline();
      },
      onCommit: () => {
        const promptText =
          "SSW Compass classifier selection — please list required documents for: " +
          JSON.stringify({
            procedure: currentState.procedure,
            receivingOrganizationProfile: currentState.receivingOrganizationProfile,
            applicantProfile: currentState.applicantProfile,
            industry: currentState.industry,
          });
        if (canSendChat) {
          void app.sendMessage({ role: "user", content: [{ type: "text", text: promptText }] });
        } else if (canCtx) {
          void app.updateModelContext({ content: [{ type: "text", text: promptText }] });
        }
      },
    });
  });
}

app.ontoolresult = (params) => {
  const structured = params.structuredContent;
  if (structured === undefined) {
    renderLocalizedErrorNotice({
      rootEl: root,
      language: currentErrorLang,
      kind: "error.communication_failed",
      detail: extractToolResultText(params),
      onRetry: () => {
        if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry classify_procedure with the same arguments." }],
          });
        }
      },
    });
    return;
  }
  currentResult = structured as ClassifyProcedureOutput;
  inlineDocs = null;
  const formBundle = currentResult.formBundle;
  if (formBundle !== undefined) {
    currentState = {
      procedure: formBundle.procedure,
      receivingOrganizationProfile: formBundle.receivingOrganizationProfile,
      applicantProfile: formBundle.applicantProfile,
      industry: formBundle.industry,
      showSources: false,
      simulatorOpen: false,
    };
  } else {
    const inferredProcedure: ClassifierState["procedure"] =
      currentResult.procedureType === "ninte_shoumeisho_koufu"
        ? "coe"
        : currentResult.procedureType === "zairyu_kikan_koshin"
          ? "renewal"
          : "change";
    currentState = {
      ...currentState,
      procedure: inferredProcedure,
      receivingOrganizationProfile:
        inferredProcedure === "renewal"
          ? "not_applicable"
          : currentState.receivingOrganizationProfile,
      showSources: false,
    };
  }
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
