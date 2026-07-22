import type { ListLawUpdatesOutput, UILanguage } from "@ssw/shared-types";
import {
  attachCopyButton,
  escapeAttr,
  escapeHtml,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  setInnerHTML,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

const I18N = {
  ja: {
    heading: "制度変動フィード",
    empty: "現在表示できる制度変動はありません。",
    asOf: "取得時刻",
    datasetReviewedDate: "データ最終確認日",
    effectiveDate: "施行日",
    announcedDate: "公表日",
    category: "分類",
    affectingRoles: "影響範囲",
    sources: "一次ソース",
    copyMarkdown: "Markdownでコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
    severity: {
      info: "情報",
      minor: "軽微",
      major: "重要",
      critical: "重大",
    },
    categories: {
      fee_revision: "手数料改定",
      immigration_act: "入管法改正",
      industry_pause: "分野停止",
      form_revision: "様式改正",
      operational_guidance: "運用要領変更",
    },
    roles: {
      host_company_hr: "受入企業 HR",
      dispatch_company: "派遣会社",
      support_org: "登録支援機関",
    },
  },
  en: {
    heading: "Law update feed",
    empty: "No law updates are available for this filter.",
    asOf: "As of",
    datasetReviewedDate: "Dataset reviewed",
    effectiveDate: "Effective date",
    announcedDate: "Announced",
    category: "Category",
    affectingRoles: "Affects",
    sources: "Primary sources",
    copyMarkdown: "Copy as Markdown",
    copied: "Copied",
    copyFailed: "Copy failed",
    severity: {
      info: "Info",
      minor: "Minor",
      major: "Major",
      critical: "Critical",
    },
    categories: {
      fee_revision: "Fee revision",
      immigration_act: "Immigration Act",
      industry_pause: "Industry pause",
      form_revision: "Form revision",
      operational_guidance: "Operational guidance",
    },
    roles: {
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
    effectiveDate: "Tanggal berlaku",
    announcedDate: "Diumumkan",
    category: "Kategori",
    affectingRoles: "Berdampak pada",
    sources: "Sumber resmi",
    copyMarkdown: "Salin sebagai Markdown",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
    severity: {
      info: "Info",
      minor: "Ringan",
      major: "Penting",
      critical: "Kritis",
    },
    categories: {
      fee_revision: "Revisi biaya",
      immigration_act: "UU Imigrasi",
      industry_pause: "Penghentian sektor",
      form_revision: "Revisi formulir",
      operational_guidance: "Panduan operasional",
    },
    roles: {
      host_company_hr: "HR perusahaan penerima",
      dispatch_company: "Perusahaan pengirim",
      support_org: "Organisasi pendukung",
    },
  },
} as const;

export interface LawUpdatesCallbacks {
  onLangChange: (lang: UILanguage) => void;
}

function localizedTitle(update: ListLawUpdatesOutput["updates"][number], lang: UILanguage): string {
  if (lang === "en") return update.title_en ?? update.title_ja;
  if (lang === "id") return update.title_id ?? update.title_ja;
  return update.title_ja;
}

function localizedSummary(
  update: ListLawUpdatesOutput["updates"][number],
  lang: UILanguage,
): string {
  if (lang === "en") return update.summary_en ?? update.summary_ja;
  if (lang === "id") return update.summary_id ?? update.summary_ja;
  return update.summary_ja;
}

export function render(
  result: ListLawUpdatesOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: LawUpdatesCallbacks,
): void {
  const t = I18N[lang];
  const updatesHtml =
    result.updates.length === 0
      ? `<p class="empty-state">${escapeHtml(t.empty)}</p>`
      : `<ul class="updates">${result.updates
          .map((update) => {
            const severity = update.impact_severity;
            const categoryLabel = t.categories[update.category];
            const roleLabels = update.affecting_roles.map((role) => t.roles[role]).join(", ");
            const sourcesHtml = update.source_urls
              .map(
                (url, index) =>
                  `<li><a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                    `${t.sources} ${index + 1}`,
                  )}</a></li>`,
              )
              .join("");
            return `<li class="update-card" tabindex="0" aria-label="${escapeAttr(
              localizedTitle(update, lang),
            )}">
              <div class="badges">
                <span class="badge badge--${escapeAttr(severity)}">${escapeHtml(t.severity[severity])}</span>
                <span class="badge badge--info">${escapeHtml(categoryLabel)}</span>
              </div>
              <h3>${escapeHtml(localizedTitle(update, lang))}</h3>
              <p>${escapeHtml(localizedSummary(update, lang))}</p>
              <p class="meta">${escapeHtml(t.effectiveDate)}: ${escapeHtml(update.effective_date)} / ${escapeHtml(
                t.announcedDate,
              )}: ${escapeHtml(update.announced_date)}</p>
              <p class="meta">${escapeHtml(t.affectingRoles)}: ${escapeHtml(roleLabels)}</p>
              <details>
                <summary>${escapeHtml(t.sources)}</summary>
                <ul class="sources">${sourcesHtml}</ul>
              </details>
            </li>`;
          })
          .join("")}</ul>`;

  const html = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang)}</div>
    ${renderL1Notice(lang)}
    <section class="summary-card" aria-labelledby="ssw-law-updates-heading">
      <h2 id="ssw-law-updates-heading">${escapeHtml(t.heading)}</h2>
      <p>${escapeHtml(t.datasetReviewedDate)}: ${escapeHtml(result.datasetReviewedDate)} / ${escapeHtml(
        t.asOf,
      )}: ${escapeHtml(result.asOf)}</p>
      ${
        result.updates.length > 0
          ? `<button type="button" class="ssw-copy-btn" id="ssw-copy-law-updates">${escapeHtml(t.copyMarkdown)}</button>`
          : ""
      }
    </section>
    <section aria-label="${escapeAttr(t.heading)}">${updatesHtml}</section>
    ${renderDisclaimerNote(result.disclaimer)}`;

  setInnerHTML(rootEl, DOMPurify.sanitize(html));
  wireLanguageToggle(rootEl, cb.onLangChange);

  const copyBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-law-updates");
  if (copyBtn !== null) {
    attachCopyButton(copyBtn, () => buildLawUpdatesMarkdown(result, lang, t), {
      idle: t.copyMarkdown,
      done: t.copied,
      failed: t.copyFailed,
    });
  }

  requestAnimationFrame(() => {
    const rows = rootEl.querySelectorAll<HTMLElement>(".update-card");
    rows.forEach((el, i) => {
      el.classList.add("entering");
      setTimeout(() => el.classList.replace("entering", "entered"), i * 50);
    });
  });
}

/**
 * 制度変動フィードを箇条書き Markdown に整形する (施行日・影響範囲・一次ソース付き)。
 * Formats the law-update feed as a Markdown list, with effective date,
 * affected roles, and primary-source links.
 * Memformat feed pembaruan peraturan sebagai daftar Markdown, dengan tanggal
 * berlaku, peran terdampak, dan tautan sumber resmi.
 */
function buildLawUpdatesMarkdown(
  result: ListLawUpdatesOutput,
  lang: UILanguage,
  t: (typeof I18N)[UILanguage],
): string {
  const lines = result.updates.map((update) => {
    const title = localizedTitle(update, lang);
    const summary = localizedSummary(update, lang);
    const roleLabels = update.affecting_roles.map((role) => t.roles[role]).join(", ");
    const sources = update.source_urls.map((url) => `[${t.sources}](${url})`).join(", ");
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
