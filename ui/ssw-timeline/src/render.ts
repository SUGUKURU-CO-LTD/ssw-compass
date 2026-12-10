import {
  type DeadlineEntry,
  type GetDeadlineTimelineInput,
  type GetDeadlineTimelineOutput,
  TIMELINE_EVENT_CONTEXT,
  type UILanguage,
} from "@ssw/shared-types";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  attachCopyButton,
  type ClipboardHostCapabilities,
  DOMPURIFY_URI_SAFE_ATTR,
  escapeAttr,
  escapeHtml,
  type OpenLinkAppLike,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  safePrimaryHref,
  setInnerHTML,
  wireExternalGovLinks,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

export interface TimelineCaseCard {
  case_id: string;
  expiry_date?: string;
  application_type?: string;
  days_remaining?: number;
  renewal_earliest_date?: string;
  due_by?: string;
  status?: "expired" | "urgent" | "window_open" | "upcoming" | string;
  urgency?: string;
  triggered_thresholds?: readonly number[];
  alerts?: readonly string[];
}

export type ExtendedTimelineOutput = GetDeadlineTimelineOutput & {
  cases?: readonly TimelineCaseCard[];
  computed_cases?: readonly TimelineCaseCard[];
};

const I18N = {
  ja: {
    timelineHeading: "期限タイムライン",
    casesHeading: "対象ケース一覧",
    expiryLabel: "在留期限",
    daysRemaining: (d: number) => `残 ${d} 日`,
    refMonthLabel: "基準年月 (YYYY-MM)",
    eventContextLabel: "対象事由",
    recalculate: "再計算",
    asOf: "情報基準日",
    dueByPrefix: "期限 (目安)",
    relatedForms: "関連様式",
    referencesHeading: "根拠・一次資料",
    copyUrl: "URLをコピー",
    copyTimeline: "Markdownでコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
    trustLevel: {
      primary_source: "一次情報",
      secondary: "二次情報",
      community: "コミュニティ情報",
    },
    eventContexts: {
      general: "一般ルール",
      contract_start: "雇用契約開始",
      contract_end: "雇用契約終了",
      employment_contract_change: "雇用契約変更",
      support_plan_change: "支援計画変更",
      organization_change: "受入機関変更",
      regular_report: "定期届出",
      status_renewal: "在留期間更新",
      first_entry: "新規入国",
      bridge_transition: "特定活動(移行準備)",
    },
  },
  en: {
    timelineHeading: "Deadline timeline",
    casesHeading: "Monitored cases",
    expiryLabel: "Expiry date",
    daysRemaining: (d: number) => `${d} day(s) left`,
    refMonthLabel: "Reference month (YYYY-MM)",
    eventContextLabel: "Event context",
    recalculate: "Recalculate",
    asOf: "As of",
    dueByPrefix: "Due (approx.)",
    relatedForms: "Related forms",
    referencesHeading: "Primary references",
    copyUrl: "Copy URL",
    copyTimeline: "Copy Markdown",
    copied: "Copied",
    copyFailed: "Copy failed",
    trustLevel: {
      primary_source: "Primary source",
      secondary: "Secondary",
      community: "Community",
    },
    eventContexts: {
      general: "General rules",
      contract_start: "Contract start",
      contract_end: "Contract end",
      employment_contract_change: "Contract change",
      support_plan_change: "Support plan change",
      organization_change: "Organization change",
      regular_report: "Annual report",
      status_renewal: "Status renewal",
      first_entry: "First entry",
      bridge_transition: "Bridge preparation",
    },
  },
  id: {
    timelineHeading: "Linimasa tenggat waktu",
    casesHeading: "Daftar kasus",
    expiryLabel: "Tanggal berakhir",
    daysRemaining: (d: number) => `Sisa ${d} hari`,
    refMonthLabel: "Bulan referensi (YYYY-MM)",
    eventContextLabel: "Konteks kejadian",
    recalculate: "Hitung ulang",
    asOf: "Per tanggal",
    dueByPrefix: "Tenggat (kira-kira)",
    relatedForms: "Formulir terkait",
    referencesHeading: "Referensi utama",
    copyUrl: "Salin URL",
    copyTimeline: "Salin Markdown",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
    trustLevel: {
      primary_source: "Sumber utama",
      secondary: "Sekunder",
      community: "Komunitas",
    },
    eventContexts: {
      general: "Aturan umum",
      contract_start: "Mulai kontrak",
      contract_end: "Akhir kontrak",
      employment_contract_change: "Perubahan kontrak",
      support_plan_change: "Perubahan rencana dukungan",
      organization_change: "Perubahan organisasi",
      regular_report: "Laporan tahunan",
      status_renewal: "Perpanjangan status",
      first_entry: "Masuk pertama",
      bridge_transition: "Transisi persiapan",
    },
  },
} as const;

export interface TimelineCallbacks {
  app?: OpenLinkAppLike | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  eventContext: GetDeadlineTimelineInput["eventContext"];
  referenceYearMonth: string;
  canRecalculate: boolean;
  onRecalculate: (
    eventContext: GetDeadlineTimelineInput["eventContext"],
    referenceYearMonth: string,
  ) => void;
  onLangChange: (lang: UILanguage) => void;
}

export function render(
  result: ExtendedTimelineOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: TimelineCallbacks,
): void {
  const t = I18N[lang];

  const controlsSummaryLabel = `${cb.referenceYearMonth || "YYYY-MM"} · ${t.eventContexts[cb.eventContext]}`;
  const controlsHtml = cb.canRecalculate
    ? `<details class="compact-drawer">
        <summary>${escapeAttr(t.recalculate)}: ${escapeAttr(controlsSummaryLabel)}</summary>
        <section class="controls-panel" aria-label="${escapeAttr(t.timelineHeading)}">
          <div class="control-field">
            <label for="ssw-ref-month">${escapeHtml(t.refMonthLabel)}</label>
            <input id="ssw-ref-month" class="control-input" type="month" value="${escapeAttr(cb.referenceYearMonth)}" />
          </div>
          <div class="control-field">
            <label for="ssw-event-context">${escapeHtml(t.eventContextLabel)}</label>
            <select id="ssw-event-context" class="control-select">
              ${TIMELINE_EVENT_CONTEXT.map((ctx) => {
                const selected = ctx === cb.eventContext ? " selected" : "";
                return `<option value="${escapeAttr(ctx)}"${selected}>${escapeHtml(t.eventContexts[ctx])}</option>`;
              }).join("")}
            </select>
          </div>
          <button type="button" id="ssw-recalc-timeline" class="apply-btn">${escapeHtml(t.recalculate)}</button>
        </section>
      </details>`
    : "";

  const caseList = result.computed_cases ?? result.cases ?? [];
  const casesHtml =
    caseList.length > 0
      ? `<section class="cases-section" aria-label="${escapeAttr(t.casesHeading)}">
          <h3>${escapeHtml(t.casesHeading)} (${caseList.length})</h3>
          <div class="cases-grid">
            ${caseList
              .map((c) => {
                const days = c.days_remaining;
                const statusStr = c.status ?? c.urgency;
                const urgent =
                  (days !== undefined && days <= 30) ||
                  statusStr === "expired" ||
                  statusStr === "urgent" ||
                  statusStr === "critical";
                const soon =
                  !urgent &&
                  ((days !== undefined && days <= 90) ||
                    statusStr === "window_open" ||
                    statusStr === "warning");
                const cardMod = urgent ? " case-card--urgent" : soon ? " case-card--soon" : "";
                const badgeMod = urgent ? " case-badge--urgent" : soon ? " case-badge--soon" : "";
                const badgeText = days !== undefined ? t.daysRemaining(days) : (statusStr ?? "OK");
                const earliest = c.renewal_earliest_date ?? c.due_by;
                return `<article class="case-card${cardMod}">
                  <div class="case-header">
                    <span class="case-id">${escapeHtml(c.case_id)}</span>
                    <span class="case-badge${badgeMod}">${escapeHtml(badgeText)}</span>
                  </div>
                  ${c.application_type ? `<p class="case-meta">${escapeHtml(c.application_type)}</p>` : ""}
                  ${c.expiry_date ? `<p class="case-meta">${escapeHtml(t.expiryLabel)}: ${escapeHtml(c.expiry_date)}</p>` : ""}
                  ${earliest ? `<p class="case-meta">${escapeHtml(t.dueByPrefix)}: ${escapeHtml(earliest)}</p>` : ""}
                </article>`;
              })
              .join("")}
          </div>
        </section>`
      : "";

  const deadlineHtml = result.deadlines
    .map((d) => {
      const labelText = d.label[lang];
      const relativeText = d.relativeLabel[lang];
      const trustText = t.trustLevel[d.trustLevel];
      const dueByHtml =
        d.dueBy !== undefined
          ? `<span class="due-by">${escapeAttr(t.dueByPrefix)}: ${escapeAttr(d.dueBy)}</span>`
          : "";
      const formsHtml =
        d.relatedForms !== undefined && d.relatedForms.length > 0
          ? `<div class="related-forms"><strong>${escapeAttr(t.relatedForms)}</strong><ul>${d.relatedForms
              .map((form) => {
                const safeHref = safePrimaryHref(form.sourceUrl);
                if (safeHref === "#") return "";
                return `<li><a data-ssw-external="true" href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeAttr(form.title)}</a> <button type="button" class="ssw-copy-btn" data-copy-url="${escapeAttr(safeHref)}">${escapeAttr(t.copyUrl)}</button></li>`;
              })
              .filter(Boolean)
              .join("")}</ul></div>`
          : "";
      const trustClass =
        d.trustLevel === "primary_source"
          ? "trust-badge trust-badge--primary"
          : d.trustLevel === "secondary"
            ? "trust-badge trust-badge--secondary"
            : "trust-badge trust-badge--community";
      const dueClass = d.dueBy !== undefined ? " deadline--due" : "";
      return `<li class="deadline${dueClass}" tabindex="0" aria-label="${escapeAttr(labelText)}">
        <h3>${escapeAttr(labelText)} <span class="${trustClass}" aria-label="${escapeAttr(trustText)}">${escapeAttr(trustText)}</span></h3>
        <span class="relative">${escapeAttr(relativeText)}</span>${dueByHtml}
        <p class="description">${escapeAttr(d.description)}</p>
        ${formsHtml}
      </li>`;
    })
    .join("");

  const referencesHtml =
    result.references.length > 0
      ? `<details class="refs refs-drawer" aria-label="${escapeAttr(t.referencesHeading)}">
          <summary>${escapeAttr(t.referencesHeading)} (${result.references.length})</summary>
          ${result.references
            .map((r) => {
              const safeHref = safePrimaryHref(r.sourceUrl);
              if (safeHref === "#") return "";
              return `<article class="card">
                <h5>${escapeHtml(r.title)}</h5>
                <a data-ssw-external="true" href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeHref)}</a>
                <small>${escapeHtml(t.asOf)}: ${escapeHtml(r.sourceDate)}</small>
              </article>`;
            })
            .filter(Boolean)
            .join("")}
        </details>`
      : "";

  const fullHtml = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    ${controlsHtml}
    ${casesHtml}
    <section aria-labelledby="ssw-timeline-heading">
      <h2 id="ssw-timeline-heading" class="sr-only">${escapeAttr(t.timelineHeading)}</h2>
      <div class="timeline-actions" id="ssw-timeline-actions">
        <button type="button" class="ssw-copy-btn" id="ssw-copy-timeline">${escapeAttr(t.copyTimeline)}</button>
      </div>
      <ul class="timeline">${deadlineHtml}</ul>
    </section>
    ${referencesHtml}
    ${renderDisclaimerNote(result.disclaimer)}
    <p class="meta">${escapeAttr(t.asOf)}: ${escapeAttr(result.asOf)}</p>
  `;

  const sanitized = DOMPurify.sanitize(fullHtml, {
    ALLOWED_URI_REGEXP: ALLOWED_PRIMARY_URI_REGEXP,
    ADD_URI_SAFE_ATTR: [...DOMPURIFY_URI_SAFE_ATTR],
  });

  setInnerHTML(rootEl, sanitized);
  wireLanguageToggle(rootEl, cb.onLangChange, cb.app);
  wireExternalGovLinks(rootEl, cb.app);

  const monthInput = rootEl.querySelector<HTMLInputElement>("#ssw-ref-month");
  const contextSelect = rootEl.querySelector<HTMLSelectElement>("#ssw-event-context");
  const recalcBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-recalc-timeline");
  const triggerRecalc = (): void => {
    const nextCtx = (contextSelect?.value ??
      cb.eventContext) as GetDeadlineTimelineInput["eventContext"];
    const nextMonth = monthInput?.value ?? cb.referenceYearMonth;
    cb.onRecalculate(nextCtx, nextMonth);
  };
  recalcBtn?.addEventListener("click", triggerRecalc);
  contextSelect?.addEventListener("change", triggerRecalc);

  const copyLabels = { idle: t.copyUrl, done: t.copied, failed: t.copyFailed };
  for (const button of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-copy-url]"))) {
    const url = button.getAttribute("data-copy-url");
    if (url !== null) {
      attachCopyButton(button, () => safePrimaryHref(url), copyLabels, {
        hostCapabilities: cb.hostCapabilities,
        anchor: button.parentElement,
      });
    }
  }
  const copyTimelineBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-timeline");
  if (copyTimelineBtn !== null) {
    attachCopyButton(
      copyTimelineBtn,
      () => buildTimelineMarkdown(result, lang, t),
      { idle: t.copyTimeline, done: t.copied, failed: t.copyFailed },
      {
        hostCapabilities: cb.hostCapabilities,
        anchor: rootEl.querySelector("#ssw-timeline-actions"),
      },
    );
  }
}

function buildTimelineMarkdown(
  result: ExtendedTimelineOutput,
  lang: UILanguage,
  t: (typeof I18N)[UILanguage],
): string {
  const line = (d: DeadlineEntry): string => {
    const due = d.dueBy !== undefined ? ` (${t.dueByPrefix}: ${d.dueBy})` : "";
    const forms =
      d.relatedForms !== undefined && d.relatedForms.length > 0
        ? `\n  ${d.relatedForms
            .map((f) => {
              const safeUrl = safePrimaryHref(f.sourceUrl);
              return safeUrl !== "#" ? `- [${f.title}](${safeUrl})` : "";
            })
            .filter(Boolean)
            .join("\n  ")}`
        : "";
    return `- **${d.label[lang]}**${due} — ${d.relativeLabel[lang]}${forms}`;
  };
  const caseList = result.computed_cases ?? result.cases ?? [];
  const caseLines =
    caseList.length > 0
      ? [
          `### ${t.casesHeading}`,
          ...caseList.map(
            (c) =>
              `- **${c.case_id}**${c.expiry_date ? ` (${t.expiryLabel}: ${c.expiry_date})` : ""}${c.days_remaining !== undefined ? ` — ${t.daysRemaining(c.days_remaining)}` : ""}`,
          ),
          "",
        ]
      : [];
  return [
    `## ${t.timelineHeading}`,
    ...caseLines,
    ...result.deadlines.map(line),
    "",
    `${t.asOf}: ${result.asOf}`,
  ].join("\n");
}
