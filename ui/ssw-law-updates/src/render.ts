import type { ListLawUpdatesOutput, UILanguage } from "@ssw/shared-types";
import {
  escapeAttr,
  escapeHtml,
  renderLanguageToggle,
  setInnerHTML,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

const L1_NOTICE_BY_LANG = {
  ja: "一般情報の羅針盤 — 個別案件は行政書士へ",
  en: "Compass for general info — individual cases: gyoseishoshi",
  id: "Kompas informasi umum — kasus individu: gyoseishoshi",
} as const;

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
  const l1 = L1_NOTICE_BY_LANG[lang];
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
    <small class="notice-l1" role="note" aria-label="service scope notice">${escapeHtml(l1)}</small>
    <section class="summary-card" aria-labelledby="ssw-law-updates-heading">
      <h2 id="ssw-law-updates-heading">${escapeHtml(t.heading)}</h2>
      <p>${escapeHtml(t.datasetReviewedDate)}: ${escapeHtml(result.datasetReviewedDate)} / ${escapeHtml(
        t.asOf,
      )}: ${escapeHtml(result.asOf)}</p>
    </section>
    <section aria-label="${escapeAttr(t.heading)}">${updatesHtml}</section>
    <p role="note" class="disclaimer">${escapeHtml(result.disclaimer)}</p>`;

  setInnerHTML(rootEl, DOMPurify.sanitize(html));
  wireLanguageToggle(rootEl, cb.onLangChange);

  requestAnimationFrame(() => {
    const rows = rootEl.querySelectorAll<HTMLElement>(".update-card");
    rows.forEach((el, i) => {
      el.classList.add("entering");
      setTimeout(() => el.classList.replace("entering", "entered"), i * 50);
    });
  });
}
