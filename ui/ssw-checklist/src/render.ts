import {
  DISPATCH_ALLOWED_INDUSTRIES,
  type ListVisaDocumentsOutput,
  type ReceivingOrganizationProfileType,
  type UILanguage,
} from "@ssw/shared-types";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  attachCopyButton,
  type ClipboardHostCapabilities,
  DOMPURIFY_URI_SAFE_ATTR,
  escapeAttr,
  formatNeutralizedUrl,
  type OpenLinkAppLike,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  renderProgressBar,
  safePrimaryHref,
  setInnerHTML,
  toCsv,
  toTsv,
  wireExternalGovLinks,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";
import type { ChecklistState } from "./state.js";
import { containsPii, isDirty } from "./state.js";

export type EmploymentMode = "direct" | "dispatch";

export interface RenderCallbacks {
  app?: OpenLinkAppLike | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  onToggle: (id: string) => void;
  onNotesChange: (notes: string) => void;
  onOmissionToggle: (enabled: boolean) => void;
  onOrgProfileChange: (profile: ReceivingOrganizationProfileType | "") => void;
  onEmploymentModeChange: (mode: EmploymentMode) => void;
  onCommit: () => void;
  onLangChange: (lang: UILanguage) => void;
}

const I18N = {
  ja: {
    notesLabel: "備考 (任意、個人情報は入力しないでください)",
    notesPlaceholder: "例: 農業分野を希望している、試験は来月受験予定 など",
    commit: "この内容でAIに次の質問をする",
    commitNoChange: "変更がないと送信できません",
    commitSent: "送信済み。必要があれば変更して再送信できます。",
    piiWarning:
      "個人番号・在留カード番号・パスポート番号は入力できません。" +
      "一般的な説明のみ備考に記入してください。",
    omissionLabel: "省略条件を適用",
    omissionOn: "省略条件: 適用中",
    omissionOff: "省略条件: オフ",
    orgProfileLabel: "受入機関区分",
    employmentModeLabel: "雇用形態",
    directMode: "直接雇用",
    dispatchMode: "労働者派遣",
    dispatchAllowedNote: "農業・漁業分野では要件を満たす場合に労働者派遣形態が認められています。",
    dispatchBlockedNote:
      "労働者派遣形態が認められているのは農業・漁業の2分野のみです。他分野は直接雇用のみとなります。",
    orgProfiles: {
      "": "未指定 (省略可否を断定しない)",
      table2_1_eligible: "第2表の1 該当",
      listed_company: "上場企業",
      mutual_company: "相互会社",
      innovation_company: "イノベーション創出企業等",
      withholding_tax_10m: "源泉徴収税額1000万円以上",
      continuous_acceptance_3y: "3年継続受入実績",
      same_fiscal_year_repeat: "同年度2人目以降",
      corporation: "法人 (第2表の2)",
      sole_proprietor: "個人事業主 (第2表の3)",
      not_applicable: "更新等 (第2表不要)",
    },
    groups: {
      table1: "第1表: 申請人",
      table2: "第2表: 所属機関",
      table3: "第3表: 分野",
      reference_form: "参考様式",
      omission: "省略候補",
    },
    statuses: {
      required: "必須",
      omitted_due_to_category: "条件により省略",
      applicant_specific: "申請人次第",
      sector_specific: "分野別",
    },
    multilingualBadge: "母国語確認",
    translatedTemplateBadge: "多言語様式あり",
    multilingualOpenPrefix: "多言語様式",
    asOf: "情報基準日",
    ministryPrefix: "所管",
    openSource: "原典を開く",
    progress: "確認済み",
    copyChecklist: "Markdownでコピー",
    copyTsv: "TSVでコピー",
    copyCsv: "CSVでコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
  },
  en: {
    notesLabel: "Notes (optional, do not include personal identifiers)",
    notesPlaceholder: "e.g., Planning for the agriculture sector; will take the test next month",
    commit: "Ask the AI with these selections",
    commitNoChange: "No changes to submit yet",
    commitSent: "Sent. You can modify and resubmit at any time.",
    piiWarning:
      "Residence card numbers, passport numbers and individual numbers cannot be entered. " +
      "Please write only general information in the notes.",
    omissionLabel: "Apply omission conditions",
    omissionOn: "Omissions: On",
    omissionOff: "Omissions: Off",
    orgProfileLabel: "Receiving org profile",
    employmentModeLabel: "Employment mode",
    directMode: "Direct hire",
    dispatchMode: "Dispatch (Haken)",
    dispatchAllowedNote:
      "Labor dispatch is permitted in agriculture and fishery when statutory requirements are met.",
    dispatchBlockedNote:
      "Labor dispatch is ONLY permitted in agriculture and fishery. All other SSW industries require direct employment.",
    orgProfiles: {
      "": "Unspecified (no omission assumed)",
      table2_1_eligible: "Table 2-1 eligible",
      listed_company: "Listed company",
      mutual_company: "Mutual company",
      innovation_company: "Innovation-creating company",
      withholding_tax_10m: "Withholding tax >= 10M JPY",
      continuous_acceptance_3y: "3+ yrs continuous acceptance",
      same_fiscal_year_repeat: "Repeat in same fiscal year",
      corporation: "Corporation (Table 2-2)",
      sole_proprietor: "Sole proprietor (Table 2-3)",
      not_applicable: "Renewal (Table 2 N/A)",
    },
    groups: {
      table1: "Table 1: Applicant",
      table2: "Table 2: Organization",
      table3: "Table 3: Industry",
      reference_form: "Reference forms",
      omission: "Omission candidates",
    },
    statuses: {
      required: "Required",
      omitted_due_to_category: "Omission possible",
      applicant_specific: "Applicant-specific",
      sector_specific: "Sector-specific",
    },
    multilingualBadge: "Native-language check",
    translatedTemplateBadge: "Translations available",
    multilingualOpenPrefix: "Multilingual forms",
    asOf: "As of",
    ministryPrefix: "Ministry",
    openSource: "Open source",
    progress: "Checked",
    copyChecklist: "Copy Markdown",
    copyTsv: "Copy TSV",
    copyCsv: "Copy CSV",
    copied: "Copied",
    copyFailed: "Copy failed",
  },
  id: {
    notesLabel: "Catatan (opsional, jangan masukkan pengenal pribadi)",
    notesPlaceholder: "contoh: Rencana sektor pertanian; akan ujian bulan depan",
    commit: "Tanya AI dengan pilihan ini",
    commitNoChange: "Belum ada perubahan untuk dikirim",
    commitSent: "Terkirim. Anda dapat mengubah dan mengirim ulang kapan saja.",
    piiWarning:
      "Nomor kartu tinggal, nomor paspor, dan nomor individu tidak dapat dimasukkan. " +
      "Tuliskan hanya informasi umum pada catatan.",
    omissionLabel: "Terapkan syarat penghilangan",
    omissionOn: "Penghilangan: Aktif",
    omissionOff: "Penghilangan: Nonaktif",
    orgProfileLabel: "Profil organisasi penerima",
    employmentModeLabel: "Jenis kontrak",
    directMode: "Perekrutan langsung",
    dispatchMode: "Penyaluran (Haken)",
    dispatchAllowedNote:
      "Penyaluran tenaga kerja diizinkan di sektor pertanian dan perikanan bila memenuhi syarat.",
    dispatchBlockedNote:
      "Penyaluran tenaga kerja HANYA diizinkan di sektor pertanian dan perikanan. Sektor lain wajib perekrutan langsung.",
    orgProfiles: {
      "": "Belum ditentukan",
      table2_1_eligible: "Memenuhi Tabel 2-1",
      listed_company: "Perusahaan terbuka",
      mutual_company: "Perusahaan mutual",
      innovation_company: "Perusahaan inovatif",
      withholding_tax_10m: "Pajak >= 10 jt JPY",
      continuous_acceptance_3y: "Penerimaan berkelanjutan 3 tahun",
      same_fiscal_year_repeat: "Penerimaan ulang tahun fiskal sama",
      corporation: "Badan hukum (Tabel 2-2)",
      sole_proprietor: "Perorangan (Tabel 2-3)",
      not_applicable: "Perpanjangan (Tabel 2 tidak perlu)",
    },
    groups: {
      table1: "Tabel 1: Pemohon",
      table2: "Tabel 2: Organisasi",
      table3: "Tabel 3: Bidang",
      reference_form: "Formulir referensi",
      omission: "Kandidat penghilangan",
    },
    statuses: {
      required: "Wajib",
      omitted_due_to_category: "Dapat dihilangkan",
      applicant_specific: "Tergantung pemohon",
      sector_specific: "Khusus sektor",
    },
    multilingualBadge: "Cek bahasa ibu",
    translatedTemplateBadge: "Terjemahan tersedia",
    multilingualOpenPrefix: "Formulir multibahasa",
    asOf: "Per tanggal",
    ministryPrefix: "Kementerian",
    openSource: "Buka sumber",
    progress: "Diperiksa",
    copyChecklist: "Salin Markdown",
    copyTsv: "Salin TSV",
    copyCsv: "Salin CSV",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
  },
} as const;

const MULTILINGUAL_PILLS = ["EN", "ID", "VI", "TL", "TH", "ZH"] as const;

const TRUST_LABEL_BY_LANG = {
  ja: { primary_source: "一次情報", secondary: "二次情報", community: "コミュニティ情報" },
  en: { primary_source: "Primary source", secondary: "Secondary", community: "Community" },
  id: { primary_source: "Sumber utama", secondary: "Sekunder", community: "Komunitas" },
} as const;

function trustClass(trustLevel: string): string {
  if (trustLevel === "primary_source") return "trust-badge trust-badge--primary";
  if (trustLevel === "secondary") return "trust-badge trust-badge--secondary";
  return "trust-badge trust-badge--community";
}

export interface RenderContext {
  result: ListVisaDocumentsOutput;
  state: ChecklistState;
  lastCommitted: ChecklistState | null;
  lang: UILanguage;
  committedOnce: boolean;
  includeOmissionConditions: boolean;
  receivingOrgProfile: ReceivingOrganizationProfileType | "";
  employmentMode: EmploymentMode;
  industry?: string | undefined;
  canRefreshFromServer: boolean;
  canCommit: boolean;
}

/**
 * 備考テキストエリアの入力中に DOM を丸ごと再構築せず、PII トーストと送信ボタン状態のみ
 * インプレース更新することで日本語 IME 変換中やキャレット位置を破壊しない。
 */
export function updateNotesDomInPlace(
  rootEl: HTMLElement,
  state: ChecklistState,
  lastCommitted: ChecklistState | null,
  lang: UILanguage,
  committedOnce: boolean,
): void {
  const t = I18N[lang];
  const notesHasPii = containsPii(state.notes);
  const dirty = isDirty(state, lastCommitted);
  const canCommit = dirty && !notesHasPii;

  const toast = rootEl.querySelector<HTMLElement>(".toast");
  if (toast !== null) {
    toast.classList.toggle("visible", notesHasPii);
  }
  const commitBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-commit-btn");
  if (commitBtn !== null) {
    commitBtn.disabled = !canCommit;
  }
  const statusEl = rootEl.querySelector<HTMLElement>(".commit-status");
  if (statusEl !== null) {
    statusEl.textContent = notesHasPii
      ? t.piiWarning
      : dirty
        ? ""
        : committedOnce
          ? t.commitSent
          : t.commitNoChange;
  }
}

export function render(ctx: RenderContext, rootEl: HTMLElement, cb: RenderCallbacks): void {
  const {
    result,
    state,
    lastCommitted,
    lang,
    committedOnce,
    includeOmissionConditions,
    receivingOrgProfile,
    employmentMode,
    industry,
  } = ctx;
  const t = I18N[lang];
  const trustLabels = TRUST_LABEL_BY_LANG[lang];

  const notesHasPii = containsPii(state.notes);
  const dirty = isDirty(state, lastCommitted);
  const canCommit = dirty && !notesHasPii;

  const dispatchAllowedForIndustry =
    industry === undefined || (DISPATCH_ALLOWED_INDUSTRIES as readonly string[]).includes(industry);

  const controlsHtml = ctx.canRefreshFromServer
    ? `<section class="controls-panel" aria-label="${escapeAttr(t.omissionLabel)}">
        <div class="control-row">
          <button type="button" id="ssw-omission-toggle" class="toggle-btn" aria-pressed="${includeOmissionConditions ? "true" : "false"}">
            ${escapeAttr(includeOmissionConditions ? t.omissionOn : t.omissionOff)}
          </button>
          <label class="control-label" for="ssw-org-profile">${escapeAttr(t.orgProfileLabel)}</label>
          <select id="ssw-org-profile" class="control-select">
            ${(Object.keys(t.orgProfiles) as Array<keyof typeof t.orgProfiles>)
              .map((key) => {
                const selected = key === receivingOrgProfile ? " selected" : "";
                return `<option value="${escapeAttr(key)}"${selected}>${escapeAttr(t.orgProfiles[key])}</option>`;
              })
              .join("")}
          </select>
        </div>
        <div class="control-row" role="group" aria-label="${escapeAttr(t.employmentModeLabel)}">
          <span class="control-label">${escapeAttr(t.employmentModeLabel)}:</span>
          <button type="button" class="toggle-btn" data-emp-mode="direct" aria-pressed="${employmentMode === "direct" ? "true" : "false"}">${escapeAttr(t.directMode)}</button>
          <button type="button" class="toggle-btn" data-emp-mode="dispatch" aria-pressed="${employmentMode === "dispatch" ? "true" : "false"}">${escapeAttr(t.dispatchMode)}</button>
        </div>
        ${
          employmentMode === "dispatch"
            ? `<div class="dispatch-warning" role="note">${escapeAttr(dispatchAllowedForIndustry ? t.dispatchAllowedNote : t.dispatchBlockedNote)}</div>`
            : ""
        }
      </section>`
    : "";

  const groups = ["table1", "table2", "table3", "reference_form", "omission"] as const;
  const rowsHtml = groups
    .map((group) => {
      const docs = result.documents.filter((d) => d.group === group);
      if (docs.length === 0) return "";
      const items = docs
        .map((d) => {
          const labelText = d.label[lang];
          const trustText = trustLabels[d.trustLevel];
          const checked = state.checkedDocIds.has(d.id);
          const ministryHtml =
            d.ministry !== undefined && d.ministry.length > 0
              ? `<small class="ministry">${escapeAttr(t.ministryPrefix)}: ${escapeAttr(d.ministry)}</small>`
              : "";
          const multilingualBadges = [
            d.applicantUnderstandingRequired === true
              ? `<span class="language-badge language-badge--required">${escapeAttr(t.multilingualBadge)}</span>`
              : "",
            d.multilingualTemplateAvailable === true
              ? `<span class="language-badge language-badge--available">${escapeAttr(t.translatedTemplateBadge)}</span>`
              : "",
          ].join("");

          let multilingualSourceHtml = "";
          if (d.multilingualSourceUrl !== undefined && d.multilingualSourceUrl.length > 0) {
            const safeMulti = safePrimaryHref(d.multilingualSourceUrl);
            if (safeMulti !== "#") {
              multilingualSourceHtml = `<div class="lang-pill-row" aria-label="${escapeAttr(t.multilingualOpenPrefix)}">
                ${MULTILINGUAL_PILLS.map(
                  (code) =>
                    `<a class="lang-pill" data-ssw-external="true" href="${escapeAttr(safeMulti)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeAttr(`${t.multilingualOpenPrefix} (${code})`)}">${code}</a>`,
                ).join("")}
              </div>`;
            } else {
              multilingualSourceHtml = `<small class="language-source-blocked">${escapeAttr(formatNeutralizedUrl(d.multilingualSourceUrl))}</small>`;
            }
          }

          let sourceLinkHtml = "";
          if (d.sourceUrl !== undefined && d.sourceUrl.length > 0) {
            const safeUrl = safePrimaryHref(d.sourceUrl);
            sourceLinkHtml =
              safeUrl !== "#"
                ? `<div class="doc-actions"><a class="doc-source" data-ssw-external="true" href="${escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeAttr(t.openSource)}</a></div>`
                : `<small class="language-source-blocked">${escapeAttr(formatNeutralizedUrl(d.sourceUrl))}</small>`;
          }

          return `<li class="doc-row">
            <span class="doc-check-wrap">
              <input type="checkbox" id="doc-${escapeAttr(d.id)}"${checked ? " checked" : ""} data-doc-id="${escapeAttr(d.id)}" aria-label="${escapeAttr(labelText)}" />
            </span>
            <div class="doc-meta">
              <label class="doc-label" for="doc-${escapeAttr(d.id)}">
                <h3>${escapeAttr(labelText)} <span class="status-badge status-${escapeAttr(d.status)}">${escapeAttr(t.statuses[d.status])}</span> <span class="${trustClass(d.trustLevel)}" aria-label="${escapeAttr(trustText)}">${escapeAttr(trustText)}</span></h3>
              </label>
              <p class="desc">${escapeAttr(d.description)}</p>
              <div class="language-badges">${multilingualBadges}</div>
              ${ministryHtml}
              ${sourceLinkHtml}
              ${multilingualSourceHtml}
            </div>
          </li>`;
        })
        .join("");
      return `<section class="doc-group" aria-label="${escapeAttr(t.groups[group])}">
        <h2>${escapeAttr(t.groups[group])}</h2>
        <ul>${items}</ul>
      </section>`;
    })
    .join("");

  const commitDisabled = !canCommit;
  const commitStatus = notesHasPii
    ? t.piiWarning
    : dirty
      ? ""
      : committedOnce
        ? t.commitSent
        : t.commitNoChange;

  const totalDocs = result.documents.length;
  const checkedCount = state.checkedDocIds.size;
  const progressPct = totalDocs > 0 ? Math.round((checkedCount / totalDocs) * 100) : 0;

  const commitBarHtml = ctx.canCommit
    ? `<div class="commit-bar">
        <button type="button" class="commit-btn" id="ssw-commit-btn"${commitDisabled ? " disabled" : ""}>
          ${escapeAttr(t.commit)}
        </button>
        <span class="commit-status">${escapeAttr(commitStatus)}</span>
      </div>`
    : "";

  const fullHtml = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    ${controlsHtml}
    <div class="progress-bar" id="ssw-checklist-actions" role="group" aria-label="${escapeAttr(t.progress)}">
      <span class="progress-count">${escapeAttr(t.progress)}: ${checkedCount} / ${totalDocs}</span>
      ${renderProgressBar({ value: progressPct, max: 100, label: `${t.progress}: ${checkedCount} / ${totalDocs}` })}
      <button type="button" class="ssw-copy-btn" id="ssw-copy-checklist">${escapeAttr(t.copyChecklist)}</button>
      <button type="button" class="ssw-copy-btn" id="ssw-copy-checklist-tsv">${escapeAttr(t.copyTsv)}</button>
      <button type="button" class="ssw-copy-btn" id="ssw-copy-checklist-csv">${escapeAttr(t.copyCsv)}</button>
    </div>
    <div class="doc-list">${rowsHtml}</div>
    <div class="notes">
      <label for="ssw-notes">${escapeAttr(t.notesLabel)}</label>
      <textarea id="ssw-notes" placeholder="${escapeAttr(t.notesPlaceholder)}">${escapeAttr(state.notes)}</textarea>
    </div>
    <div class="toast${notesHasPii ? " visible" : ""}" role="alert" aria-live="assertive">${escapeAttr(t.piiWarning)}</div>
    ${commitBarHtml}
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

  rootEl.querySelector("#ssw-omission-toggle")?.addEventListener("click", () => {
    cb.onOmissionToggle(!includeOmissionConditions);
  });

  const orgSelect = rootEl.querySelector<HTMLSelectElement>("#ssw-org-profile");
  if (orgSelect !== null) {
    orgSelect.addEventListener("change", () => {
      cb.onOrgProfileChange(orgSelect.value as ReceivingOrganizationProfileType | "");
    });
  }

  for (const modeBtn of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-emp-mode]"))) {
    modeBtn.addEventListener("click", () => {
      const m = modeBtn.getAttribute("data-emp-mode");
      if (m === "direct" || m === "dispatch") cb.onEmploymentModeChange(m);
    });
  }

  const copyOpts = {
    hostCapabilities: cb.hostCapabilities,
    anchor: rootEl.querySelector("#ssw-checklist-actions"),
  };
  const copyBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-checklist");
  if (copyBtn !== null) {
    attachCopyButton(
      copyBtn,
      () => buildChecklistText(result, state.checkedDocIds, lang, t),
      { idle: t.copyChecklist, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
  const copyTsvBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-checklist-tsv");
  if (copyTsvBtn !== null) {
    attachCopyButton(
      copyTsvBtn,
      () => buildChecklistTsv(result, state.checkedDocIds, lang, t),
      { idle: t.copyTsv, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
  const copyCsvBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-checklist-csv");
  if (copyCsvBtn !== null) {
    attachCopyButton(
      copyCsvBtn,
      () => buildChecklistCsv(result, lang),
      { idle: t.copyCsv, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }

  for (const checkbox of Array.from(
    rootEl.querySelectorAll<HTMLInputElement>('input[type="checkbox"][data-doc-id]'),
  )) {
    checkbox.addEventListener("change", () => {
      const id = checkbox.getAttribute("data-doc-id");
      if (id !== null) cb.onToggle(id);
    });
  }

  const textarea = rootEl.querySelector<HTMLTextAreaElement>("#ssw-notes");
  if (textarea !== null) {
    let isComposing = false;
    textarea.addEventListener("compositionstart", () => {
      isComposing = true;
    });
    textarea.addEventListener("compositionend", () => {
      isComposing = false;
      cb.onNotesChange(textarea.value);
    });
    textarea.addEventListener("input", () => {
      if (isComposing) return;
      cb.onNotesChange(textarea.value);
    });
  }

  const commitBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-commit-btn");
  if (commitBtn !== null) {
    commitBtn.addEventListener("click", () => {
      if (!commitBtn.disabled) cb.onCommit();
    });
  }
}

function buildChecklistText(
  result: ListVisaDocumentsOutput,
  checkedDocIds: ReadonlySet<string>,
  lang: UILanguage,
  t: (typeof I18N)[UILanguage],
): string {
  const groups = ["table1", "table2", "table3", "reference_form", "omission"] as const;
  const lines: string[] = [];
  for (const group of groups) {
    const docs = result.documents.filter((d) => d.group === group);
    if (docs.length === 0) continue;
    lines.push(`## ${t.groups[group]}`);
    for (const d of docs) {
      const box = checkedDocIds.has(d.id) ? "[x]" : "[ ]";
      const status = t.statuses[d.status];
      const safeUrl = d.sourceUrl !== undefined ? safePrimaryHref(d.sourceUrl) : "#";
      const source = safeUrl !== "#" ? ` — [${t.openSource}](${safeUrl})` : "";
      lines.push(`- ${box} ${d.label[lang]} (${status})${source}`);
    }
    lines.push("");
  }
  lines.push(`${t.asOf}: ${result.asOf}`);
  return lines.join("\n");
}

function buildChecklistTsv(
  result: ListVisaDocumentsOutput,
  checkedDocIds: ReadonlySet<string>,
  lang: UILanguage,
  t: (typeof I18N)[UILanguage],
): string {
  const rows = result.documents.map((d) => {
    const safeUrl = d.sourceUrl !== undefined ? safePrimaryHref(d.sourceUrl) : "#";
    return [
      checkedDocIds.has(d.id) ? "x" : "",
      t.groups[d.group],
      d.label[lang],
      t.statuses[d.status],
      d.ministry ?? "",
      safeUrl !== "#" ? safeUrl : "",
    ] as const;
  });
  return toTsv(["Checked", "Group", "Document", "Status", "Ministry", "Source URL"], rows);
}

function buildChecklistCsv(result: ListVisaDocumentsOutput, lang: UILanguage): string {
  const rows = result.documents.map((d) => {
    const safeUrl = d.sourceUrl !== undefined ? safePrimaryHref(d.sourceUrl) : "#";
    return [d.group, d.label[lang], d.status, safeUrl !== "#" ? safeUrl : ""] as const;
  });
  return toCsv(["group", "label", "status", "source_url"], rows);
}
