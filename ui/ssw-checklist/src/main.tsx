import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type {
  ListVisaDocumentsOutput,
  ReceivingOrganizationProfileType,
  SupportedLanguage,
  UILanguage,
} from "@ssw/shared-types";
import {
  type ActorFilter,
  applyHostThemeAndStyles,
  type ChecklistViewLens,
  canCallServerTools,
  canSendChatPrompt,
  canUpdateContext,
  classifyDocumentMeta,
  extractToolResultText,
  getElement,
  groupEnrichedDocuments,
  type HostContextLike,
  pickSupportedLanguage,
  pickUiLanguage,
  renderLocalizedErrorNotice,
  runWithViewTransition,
  SSW_INTERACTIVE_APP_CAPABILITIES,
  setInnerHTML,
} from "@ssw/ui-bridge";
import { type EmploymentMode, render, updateNotesDomInPlace } from "./render.js";
import { renderSkeleton } from "./skeleton.js";
import {
  buildCommitSummary,
  type ChecklistState,
  EMPTY_STATE,
  fromPersistedChecklistState,
  setNotes,
  toggleDocId,
  toPersistedChecklistState,
} from "./state.js";

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let current: ChecklistState = EMPTY_STATE;
let lastCommitted: ChecklistState | null = null;
let committedOnce = false;
let currentDocs: ListVisaDocumentsOutput | null = null;
let includeOmissionConditions = true;
let receivingOrgProfile: ReceivingOrganizationProfileType | "" = "";
let employmentMode: EmploymentMode = "direct";
let lastToolArgs: Record<string, unknown> = { visaCategory: "tokutei_ginou_1" };

// Progressive disclosure view state
let currentLens: ChecklistViewLens = "stage";
let currentActorFilter: ActorFilter = "all";
let onlyUnchecked = false;
let openGroupKeys = new Set<string>();
const openDocIds = new Set<string>();
let controlsOpen = false;
let notesOpen = false;

const root = getElement("root", HTMLDivElement);
setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, SSW_INTERACTIVE_APP_CAPABILITIES);

type WidgetStateApi = {
  getWidgetState?: () => unknown;
  setWidgetState?: (state: unknown) => void;
};

function widgetStateApi(): WidgetStateApi {
  return app as unknown as WidgetStateApi;
}

function persistWidgetState(): void {
  widgetStateApi().setWidgetState?.(
    toPersistedChecklistState(current, committedOnce, currentLang, {
      lens: currentLens,
      actorFilter: currentActorFilter,
      onlyUnchecked,
    }),
  );
}

function restoreWidgetState(): boolean {
  const persisted = fromPersistedChecklistState(widgetStateApi().getWidgetState?.());
  if (persisted === null) return false;
  current = {
    checkedDocIds: new Set(persisted.checkedDocIds),
    notes: persisted.notes,
  };
  currentLang = persisted.lang;
  langOverridden = true;
  committedOnce = persisted.committedOnce;
  if (persisted.lens !== undefined) currentLens = persisted.lens;
  if (persisted.actorFilter !== undefined) currentActorFilter = persisted.actorFilter;
  if (persisted.onlyUnchecked !== undefined) onlyUnchecked = persisted.onlyUnchecked;
  return true;
}

function resetDefaultOpenGroups(): void {
  if (currentDocs === null) {
    openGroupKeys = new Set<string>();
    return;
  }
  const enriched = currentDocs.documents.map(classifyDocumentMeta);
  const sections = groupEnrichedDocuments(
    enriched,
    currentLens,
    currentActorFilter,
    current.checkedDocIds,
    onlyUnchecked,
  );
  const firstKey = sections[0]?.key;
  openGroupKeys = firstKey !== undefined ? new Set<string>([firstKey]) : new Set<string>();
}

function sendPromptToHost(text: string): void {
  if (canSendChatPrompt(app)) {
    void app.sendMessage({ role: "user", content: [{ type: "text", text }] });
  } else if (canUpdateContext(app)) {
    void app.updateModelContext({ content: [{ type: "text", text }] });
  }
}

async function refreshDocumentsFromServer(): Promise<void> {
  if (!canCallServerTools(app)) return;
  const args: Record<string, unknown> = {
    visaCategory:
      typeof lastToolArgs["visaCategory"] === "string"
        ? lastToolArgs["visaCategory"]
        : "tokutei_ginou_1",
    employment_arrangement: employmentMode,
    include_omission_conditions: includeOmissionConditions,
    language: currentLang,
  };
  for (const key of [
    "industry",
    "procedure",
    "applicant_profile",
    "support_type",
  ] as const) {
    if (typeof lastToolArgs[key] === "string") args[key] = lastToolArgs[key];
  }
  for (const key of ["is_same_subcategory", "documents_confirmed"] as const) {
    if (typeof lastToolArgs[key] === "boolean") args[key] = lastToolArgs[key];
  }
  if (receivingOrgProfile !== "") {
    args["receiving_organization_profile"] = receivingOrgProfile;
  }
  try {
    const res = await app.callServerTool({
      name: "list_visa_documents",
      arguments: args,
    });
    if (!res.isError && res.structuredContent !== undefined) {
      currentDocs = res.structuredContent as ListVisaDocumentsOutput;
      resetDefaultOpenGroups();
      rerender();
    }
  } catch {
    // Keep current checklist rendered if server tool refresh fails.
  }
}

function rerender(): void {
  if (currentDocs === null) return;
  const docs = currentDocs;
  const canSendChat = canSendChatPrompt(app);
  const canCtx = canUpdateContext(app);
  const industry =
    typeof lastToolArgs["industry"] === "string" ? lastToolArgs["industry"] : undefined;

  runWithViewTransition(() => {
    render(
      {
        result: docs,
        state: current,
        lastCommitted,
        lang: currentLang,
        committedOnce,
        includeOmissionConditions,
        receivingOrgProfile,
        employmentMode,
        industry,
        lens: currentLens,
        actorFilter: currentActorFilter,
        onlyUnchecked,
        openGroupKeys,
        openDocIds,
        controlsOpen,
        notesOpen,
        canRefreshFromServer: canCallServerTools(app),
        canCommit: canSendChat || canCtx,
      },
      root,
      {
        app,
        hostCapabilities: app.getHostCapabilities(),
        onToggle: (id) => {
          current = toggleDocId(current, id);
          persistWidgetState();
          rerender();
        },
        onNotesChange: (v) => {
          // IME composition 終了後のみ呼ばれ、textarea のフォーカスを壊さずインプレース更新する。
          current = setNotes(current, v);
          persistWidgetState();
          updateNotesDomInPlace(root, current, lastCommitted, currentLang, committedOnce);
        },
        onOmissionToggle: (enabled) => {
          includeOmissionConditions = enabled;
          void refreshDocumentsFromServer();
        },
        onOrgProfileChange: (profile) => {
          receivingOrgProfile = profile;
          void refreshDocumentsFromServer();
        },
        onEmploymentModeChange: (mode) => {
          employmentMode = mode;
          rerender();
          void refreshDocumentsFromServer();
        },
        onLensChange: (lens) => {
          currentLens = lens;
          resetDefaultOpenGroups();
          persistWidgetState();
          rerender();
        },
        onActorFilterChange: (filter) => {
          currentActorFilter = filter;
          resetDefaultOpenGroups();
          persistWidgetState();
          rerender();
        },
        onOnlyUncheckedToggle: () => {
          onlyUnchecked = !onlyUnchecked;
          resetDefaultOpenGroups();
          persistWidgetState();
          rerender();
        },
        onToggleGroup: (groupKey, open) => {
          if (open) openGroupKeys.add(groupKey);
          else openGroupKeys.delete(groupKey);
        },
        onToggleDoc: (docId, open) => {
          if (open) openDocIds.add(docId);
          else openDocIds.delete(docId);
        },
        onExpandAllToggle: (expandAll, allGroupKeys) => {
          openGroupKeys = expandAll ? new Set<string>(allGroupKeys) : new Set<string>();
          rerender();
        },
        onControlsToggle: (open) => {
          controlsOpen = open;
        },
        onNotesToggle: (open) => {
          notesOpen = open;
        },
        onQuickFollowup: (prompt) => {
          sendPromptToHost(prompt);
        },
        onLangChange: (lang) => {
          langOverridden = true;
          currentLang = lang;
          persistWidgetState();
          rerender();
        },
        onCommit: () => {
          if (currentDocs === null) return;
          const summary = buildCommitSummary(current, currentDocs, currentLang);
          if (canCtx) {
            void app.updateModelContext({ content: [{ type: "text", text: summary }] });
          } else if (canSendChat) {
            void app.sendMessage({ role: "user", content: [{ type: "text", text: summary }] });
          }
          lastCommitted = current;
          committedOnce = true;
          persistWidgetState();
          rerender();
        },
      },
    );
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
  if (currentDocs !== null) rerender();
};

app.ontoolinput = (params) => {
  const args = params.arguments;
  if (args) {
    lastToolArgs = args;
    if (typeof args["include_omission_conditions"] === "boolean") {
      includeOmissionConditions = args["include_omission_conditions"];
    }
    if (typeof args["receiving_organization_profile"] === "string") {
      receivingOrgProfile = args[
        "receiving_organization_profile"
      ] as ReceivingOrganizationProfileType;
    }
    if (
      args["employment_arrangement"] === "direct" ||
      args["employment_arrangement"] === "dispatch"
    ) {
      employmentMode = args["employment_arrangement"];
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
          void refreshDocumentsFromServer();
        } else if (canUpdateContext(app)) {
          void app.updateModelContext({
            content: [{ type: "text", text: "Retry list_visa_documents with the same arguments." }],
          });
        }
      },
    });
    return;
  }
  currentDocs = structured as ListVisaDocumentsOutput;
  if (!restoreWidgetState()) {
    current = EMPTY_STATE;
    committedOnce = false;
  }
  lastCommitted = committedOnce ? current : null;
  resetDefaultOpenGroups();
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
const initialCtx = app.getHostContext();
applyHostThemeAndStyles(initialCtx);
if (!langOverridden && initialCtx?.locale !== undefined) {
  currentLang = pickUiLanguage(initialCtx.locale);
}
currentErrorLang = pickSupportedLanguage(initialCtx?.locale, navigator.language);
