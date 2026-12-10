import {
  type AffectingRoleType,
  LAW_UPDATES_STALE_AFTER_DAYS,
  type LawUpdateCategoryType,
  type ListLawUpdatesOutputType,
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
  toTsv,
  wireExternalGovLinks,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

const I18N = {
  ja: {
    heading: "制度変動フィード",
    empty: "該当する制度変動はありません。",
    asOf: "取得時刻",
    datasetReviewedDate: "データ最終確認日",
    freshBadge: "最新確認済み",
    staleBadge: "要再確認",
    effectiveDate: "施行日",
    announcedDate: "公表日",
    category: "分類",
    affectingRoles: "影響範囲",
    sources: "一次ソース",
    copyMarkdown: "Markdownでコピー",
    copyTsv: "TSVでコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
    followups: ["受入企業HRへの影響を確認", "様式改正に伴う必要書類を確認"],
    severity: { info: "情報", minor: "軽微", major: "重要", critical: "重大" },
    categories: {
      all: "すべて",
      fee_revision: "手数料改定",
      immigration_act: "入管法改正",
      industry_pause: "分野停止",
      form_revision: "様式改正",
      operational_guidance: "運用要領変更",
    },
    roles: {
      all: "すべての立場",
      host_company_hr: "受入企業 HR",
      dispatch_company: "派遣会社",
      support_org: "登録支援機関",
    },
  },
  en: {
    heading: "Law update feed",
    empty: "No law updates match the selected filters.",
    asOf: "As of",
    datasetReviewedDate: "Dataset reviewed",
    freshBadge: "Dataset fresh",
    staleBadge: "Review due",
    effectiveDate: "Effective date",
    announcedDate: "Announced",
    category: "Category",
    affectingRoles: "Affects",
    sources: "Primary sources",
    copyMarkdown: "Copy Markdown",
    copyTsv: "Copy TSV",
    copied: "Copied",
    copyFailed: "Copy failed",
    followups: ["Check impact on host company HR", "Check revised document forms"],
    severity: { info: "Info", minor: "Minor", major: "Major", critical: "Critical" },
    categories: {
      all: "All",
      fee_revision: "Fee revision",
      immigration_act: "Immigration Act",
      industry_pause: "Industry pause",
      form_revision: "Form revision",
      operational_guidance: "Operational guidance",
    },
    roles: {
      all: "All roles",
      host_company_hr: "Host company HR",
      dispatch_company: "Dispatch company",
      support_org: "Support organization",
    },
  },
  id: {
    heading: "Feed pembaruan peraturan",
    empty: "Tidak ada pembaruan peraturan untuk filter ini.",
    asOf: "Per waktu",
    datasetReviewedDate: "Dataset ditinjau",
    freshBadge: "Dataset terbaru",
    staleBadge: "Perlu tinjauan",
    effectiveDate: "Tanggal berlaku",
    announcedDate: "Diumumkan",
    category: "Kategori",
    affectingRoles: "Berdampak pada",
    sources: "Sumber resmi",
    copyMarkdown: "Salin Markdown",
    copyTsv: "Salin TSV",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
    followups: ["Periksa dampak untuk HR penerima", "Periksa formulir yang direvisi"],
    severity: { info: "Info", minor: "Ringan", major: "Penting", critical: "Kritis" },
    categories: {
      all: "Semua",
      fee_revision: "Revisi biaya",
      immigration_act: "UU Imigrasi",
      industry_pause: "Penghentian sektor",
      form_revision: "Revisi formulir",
      operational_guidance: "Panduan operasional",
    },
    roles: {
      all: "Semua peran",
      host_company_hr: "HR perusahaan penerima",
      dispatch_company: "Perusahaan pengirim",
      support_org: "Organisasi pendukung",
    },
  },
} as const;

export interface LawUpdatesCallbacks {
  app?: OpenLinkAppLike | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  activeCategory: LawUpdateCategoryType;
  activeRole: AffectingRoleType;
  canFollowup: boolean;
  onCategoryChange: (cat: LawUpdateCategoryType) => void;
  onRoleChange: (role: AffectingRoleType) => void;
  onFollowup: (label: string) => void;
  onLangChange: (lang: UILanguage) => void;
}

const CATEGORIES: readonly LawUpdateCategoryType[] = [
  "all",
  "fee_revision",
  "immigration_act",
  "industry_pause",
  "form_revision",
  "operational_guidance",
];

const ROLES: readonly AffectingRoleType[] = [
  "all",
  "host_company_hr",
  "dispatch_company",
  "support_org",
];

function localizedTitle(
  update: ListLawUpdatesOutputType["updates"][number],
  lang: UILanguage,
): string {
  if (lang === "en") return update.title_en ?? update.title_ja;
  if (lang === "id") return update.title_id ?? update.title_ja;
  return update.title_ja;
}

function localizedSummary(
  update: ListLawUpdatesOutputType["updates"][number],
  lang: UILanguage,
): string {
  if (lang === "en") return update.summary_en ?? update.summary_ja;
  if (lang === "id") return update.summary_id ?? update.summary_ja;
  return update.summary_ja;
}

function isDatasetFresh(reviewedDate: string, asOf: string): boolean {
  const reviewedMs = Date.parse(reviewedDate);
  const asOfMs = Date.parse(asOf);
  if (Number.isNaN(reviewedMs) || Number.isNaN(asOfMs)) return true;
  const ageDays = Math.floor((asOfMs - reviewedMs) / 86400000);
  return ageDays <= LAW_UPDATES_STALE_AFTER_DAYS;
}

export function render(
  result: ListLawUpdatesOutputType,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: LawUpdatesCallbacks,
): void {
  const t = I18N[lang];
  const filteredUpdates = result.updates.filter((u) => {
    if (cb.activeCategory !== "all" && u.category !== cb.activeCategory) return false;
    if (
      cb.activeRole !== "all" &&
      !u.affecting_roles.includes(cb.activeRole as Exclude<AffectingRoleType, "all">)
    ) {
      return false;
    }
    return true;
  });

  const fresh = isDatasetFresh(result.datasetReviewedDate, result.asOf);
  const freshnessBadgeHtml = `<span class="freshness-badge ${fresh ? "freshness-badge--fresh" : "freshness-badge--stale"}">${fresh ? "\u2713" : "\u26A0"} ${escapeHtml(fresh ? t.freshBadge : t.staleBadge)} (${escapeHtml(result.datasetReviewedDate)})</span>`;

  const categoryFilterHtml = `<div class="filter-group">
    <span class="filter-label">${escapeHtml(t.category)}</span>
    <div class="filter-row" role="group" aria-label="${escapeAttr(t.category)}">
      ${CATEGORIES.map((cat) => {
        const active = cat === cb.activeCategory;
        return `<button type="button" class="filter-pill${active ? " filter-pill--active" : ""}" data-filter-category="${escapeAttr(cat)}" aria-pressed="${active ? "true" : "false"}">${escapeHtml(t.categories[cat])}</button>`;
      }).join("")}
    </div>
  </div>`;

  const roleFilterHtml = `<div class="filter-group">
    <span class="filter-label">${escapeHtml(t.affectingRoles)}</span>
    <div class="filter-row" role="group" aria-label="${escapeAttr(t.affectingRoles)}">
      ${ROLES.map((role) => {
        const active = role === cb.activeRole;
        return `<button type="button" class="filter-pill${active ? " filter-pill--active" : ""}" data-filter-role="${escapeAttr(role)}" aria-pressed="${active ? "true" : "false"}">${escapeHtml(t.roles[role])}</button>`;
      }).join("")}
    </div>
  </div>`;

  const followupHtml = cb.canFollowup
    ? `<div class="followup-row">
        ${t.followups
          .map(
            (f, idx) =>
              `<button type="button" class="followup-chip" data-followup-idx="${idx}">${escapeHtml(f)}</button>`,
          )
          .join("")}
      </div>`
    : "";

  const updatesHtml =
    filteredUpdates.length === 0
      ? `<p class="empty-state" role="status">${escapeHtml(t.empty)}</p>`
      : `<ul class="updates">${filteredUpdates
          .map((update) => {
            const severity = update.impact_severity;
            const categoryLabel = t.categories[update.category];
            const roleLabels = update.affecting_roles.map((role) => t.roles[role]).join(", ");
            const sourcesHtml = update.source_urls
              .map((url, index) => {
                const safeHref = safePrimaryHref(url);
                if (safeHref === "#") return "";
                return `<li><a data-ssw-external="true" href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(`${t.sources} ${index + 1}`)}</a></li>`;
              })
              .filter(Boolean)
              .join("");
            return `<li class="update-card" tabindex="0" aria-label="${escapeAttr(localizedTitle(update, lang))}">
              <div class="badges">
                <span class="badge badge--${escapeAttr(severity)}">${escapeHtml(t.severity[severity])}</span>
                <span class="badge badge--info">${escapeHtml(categoryLabel)}</span>
              </div>
              <h3>${escapeHtml(localizedTitle(update, lang))}</h3>
              <p>${escapeHtml(localizedSummary(update, lang))}</p>
              <p class="meta">${escapeHtml(t.effectiveDate)}: ${escapeHtml(update.effective_date)} / ${escapeHtml(t.announcedDate)}: ${escapeHtml(update.announced_date)}</p>
              <p class="meta">${escapeHtml(t.affectingRoles)}: ${escapeHtml(roleLabels)}</p>
              ${
                sourcesHtml
                  ? `<details>
                      <summary class="sources-summary">${escapeHtml(t.sources)}</summary>
                      <ul class="sources">${sourcesHtml}</ul>
                    </details>`
                  : ""
              }
            </li>`;
          })
          .join("")}</ul>`;

  const html = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    <section class="summary-card" aria-labelledby="ssw-law-updates-heading">
      <div class="summary-header">
        <h2 id="ssw-law-updates-heading">${escapeHtml(t.heading)}</h2>
        ${freshnessBadgeHtml}
      </div>
      <p>${escapeHtml(t.datasetReviewedDate)}: ${escapeHtml(result.datasetReviewedDate)} / ${escapeHtml(t.asOf)}: ${escapeHtml(result.asOf)}</p>
      ${categoryFilterHtml}
      ${roleFilterHtml}
      ${followupHtml}
      ${
        filteredUpdates.length > 0
          ? `<div class="summary-actions" id="ssw-law-actions">
              <button type="button" class="ssw-copy-btn" id="ssw-copy-law-updates">${escapeHtml(t.copyMarkdown)}</button>
              <button type="button" class="ssw-copy-btn" id="ssw-copy-law-tsv">${escapeHtml(t.copyTsv)}</button>
            </div>`
          : ""
      }
    </section>
    <section aria-label="${escapeAttr(t.heading)}">${updatesHtml}</section>
    ${renderDisclaimerNote(result.disclaimer)}`;

  setInnerHTML(
    rootEl,
    DOMPurify.sanitize(html, {
      ALLOWED_URI_REGEXP: ALLOWED_PRIMARY_URI_REGEXP,
      ADD_URI_SAFE_ATTR: [...DOMPURIFY_URI_SAFE_ATTR],
    }),
  );
  wireLanguageToggle(rootEl, cb.onLangChange, cb.app);
  wireExternalGovLinks(rootEl, cb.app);

  for (const btn of Array.from(
    rootEl.querySelectorAll<HTMLButtonElement>("[data-filter-category]"),
  )) {
    btn.addEventListener("click", () => {
      const cat = btn.getAttribute("data-filter-category") as LawUpdateCategoryType | null;
      if (cat !== null) cb.onCategoryChange(cat);
    });
  }

  for (const btn of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-filter-role]"))) {
    btn.addEventListener("click", () => {
      const role = btn.getAttribute("data-filter-role") as AffectingRoleType | null;
      if (role !== null) cb.onRoleChange(role);
    });
  }

  for (const btn of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-followup-idx]"))) {
    const idx = Number(btn.getAttribute("data-followup-idx"));
    const label = t.followups[idx];
    if (label !== undefined) {
      btn.addEventListener("click", () => cb.onFollowup(label));
    }
  }

  const copyOpts = {
    hostCapabilities: cb.hostCapabilities,
    anchor: rootEl.querySelector("#ssw-law-actions"),
  };
  const copyBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-law-updates");
  if (copyBtn !== null) {
    attachCopyButton(
      copyBtn,
      () => buildLawUpdatesMarkdown(filteredUpdates, result, lang, t),
      { idle: t.copyMarkdown, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
  const copyTsvBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-law-tsv");
  if (copyTsvBtn !== null) {
    attachCopyButton(
      copyTsvBtn,
      () => buildLawUpdatesTsv(filteredUpdates, lang, t),
      { idle: t.copyTsv, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
}

function buildLawUpdatesMarkdown(
  updates: ListLawUpdatesOutputType["updates"],
  result: ListLawUpdatesOutputType,
  lang: UILanguage,
  t: (typeof I18N)[UILanguage],
): string {
  const lines = updates.map((update) => {
    const title = localizedTitle(update, lang);
    const summary = localizedSummary(update, lang);
    const roleLabels = update.affecting_roles.map((role) => t.roles[role]).join(", ");
    const sources = update.source_urls
      .map((url) => safePrimaryHref(url))
      .filter((u) => u !== "#")
      .map((url) => `[${t.sources}](${url})`)
      .join(", ");
    return (
      `- **${title}** (${t.severity[update.impact_severity]} / ${t.categories[update.category]})\n` +
      `  ${summary}\n` +
      `  ${t.effectiveDate}: ${update.effective_date} / ${t.announcedDate}: ${update.announced_date}\n` +
      `  ${t.affectingRoles}: ${roleLabels}\n` +
      `  ${sources}`
    );
  });
  return [
    `## ${t.heading}`,
    ...lines,
    "",
    `${t.datasetReviewedDate}: ${result.datasetReviewedDate} / ${t.asOf}: ${result.asOf}`,
  ].join("\n");
}

function buildLawUpdatesTsv(
  updates: ListLawUpdatesOutputType["updates"],
  lang: UILanguage,
  t: (typeof I18N)[UILanguage],
): string {
  const rows = updates.map((u) => [
    localizedTitle(u, lang),
    t.severity[u.impact_severity],
    t.categories[u.category],
    u.effective_date,
    u.affecting_roles.map((r) => t.roles[r]).join(", "),
    u.source_urls
      .map((url) => safePrimaryHref(url))
      .filter((x) => x !== "#")
      .join(" "),
  ]);
  return toTsv(
    ["Title", "Severity", "Category", "Effective Date", "Affected Roles", "Sources"],
    rows,
  );
}
