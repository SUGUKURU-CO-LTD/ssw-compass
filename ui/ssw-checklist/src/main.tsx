import { App, applyDocumentTheme, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import type { ListVisaDocumentsOutput, SupportedLanguage, UILanguage } from "@ssw/shared-types";
import {
  extractToolResultText,
  getElement,
  pickSupportedLanguage,
  pickUiLanguage,
  renderLocalizedErrorNotice,
  setInnerHTML,
} from "@ssw/ui-bridge";
import { render } from "./render.js";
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

type HostContextChangedParams = {
  theme?: Parameters<typeof applyDocumentTheme>[0];
  locale?: string;
};

let currentLang: UILanguage = "ja";
let currentErrorLang: SupportedLanguage = "ja";
let langOverridden = false;
let current: ChecklistState = EMPTY_STATE;
let lastCommitted: ChecklistState | null = null;
let committedOnce = false;
let currentDocs: ListVisaDocumentsOutput | null = null;

const root = getElement("root", HTMLDivElement);

setInnerHTML(root, renderSkeleton(currentLang));

const app = new App({ name: "SSW", version: "1.0.0" }, {});

type WidgetStateApi = {
  getWidgetState?: () => unknown;
  setWidgetState?: (state: unknown) => void;
};

function widgetStateApi(): WidgetStateApi {
  return app as unknown as WidgetStateApi;
}

function persistWidgetState(): void {
  widgetStateApi().setWidgetState?.(toPersistedChecklistState(current, committedOnce, currentLang));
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
  return true;
}

function rerender(): void {
  if (currentDocs === null) return;
  render(
    { result: currentDocs, state: current, lastCommitted, lang: currentLang, committedOnce },
    root,
    {
      onToggle: (id) => {
        current = toggleDocId(current, id);
        persistWidgetState();
        rerender();
      },
      onNotesChange: (v) => {
        current = setNotes(current, v);
        persistWidgetState();
        rerender();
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
        void app.updateModelContext({
          content: [{ type: "text", text: summary }],
        });
        lastCommitted = current;
        committedOnce = true;
        persistWidgetState();
        rerender();
      },
    },
  );
}

app.onhostcontextchanged = (params: HostContextChangedParams) => {
  if (params.theme !== undefined) applyDocumentTheme(params.theme);
  if (!langOverridden) {
    currentLang = pickUiLanguage(params.locale);
  }
  currentErrorLang = pickSupportedLanguage(params.locale, navigator.language);
  if (currentDocs !== null) rerender();
};

app.ontoolinput = () => {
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
        void app.updateModelContext({
          content: [{ type: "text", text: "Retry list_visa_documents with the same arguments." }],
        });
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
  rerender();
};

await app.connect(new PostMessageTransport(window.parent, window.parent));
