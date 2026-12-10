import type { SearchVisaOutput, UILanguage } from "@ssw/shared-types";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  attachCopyButton,
  type ClipboardHostCapabilities,
  DOMPURIFY_URI_SAFE_ATTR,
  escapeAttr,
  type OpenLinkAppLike,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  renderProgressBar,
  safePrimaryHref,
  setInnerHTML,
  toTsv,
  wireExternalGovLinks,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

export type MinistryFilter = "all" | "moj" | "mhlw" | "maff" | "mlit" | "other";

const I18N = {
  ja: {
    summary: "公式情報源にもとづく要点",
    freshness: "一次情報検証済み",
    sources: "出典を確認",
    refresh: "再検索",
    asOf: "情報基準日",
    openSource: "原典を開く",
    confidence: "信頼度",
    copyUrl: "URLをコピー",
    copyAll: "出典URLをすべてコピー",
    copyMarkdown: "Markdownでコピー",
    copyTsv: "TSVでコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
    empty: "公式情報源で該当する内容が見つかりませんでした。条件を変えてもう一度お試しください。",
    emptyFilter: "選択された省庁の該当ソースはありません。",
    filterLabel: "省庁で絞り込み",
    filters: {
      all: "すべて",
      moj: "法務省 / 入管庁",
      mhlw: "厚労省",
      maff: "農水省",
      mlit: "国交省",
      other: "その他官公庁",
    },
    summaryLead: (n: number) =>
      `${n}件の一次情報を確認しました。まずは申請種別 → 必要書類 → 期限の順に確認してください。`,
    followups: ["申請種別を判定する", "必要書類を確認する", "期限を確認する"],
  },
  en: {
    summary: "Key points from official sources",
    freshness: "Verified primary sources",
    sources: "Show sources",
    refresh: "Refresh",
    asOf: "As of",
    openSource: "Open source",
    confidence: "Confidence",
    copyUrl: "Copy URL",
    copyAll: "Copy all source URLs",
    copyMarkdown: "Copy Markdown",
    copyTsv: "Copy TSV",
    copied: "Copied",
    copyFailed: "Copy failed",
    empty: "No matching content was found in official sources. Try adjusting your query.",
    emptyFilter: "No matching sources for the selected ministry.",
    filterLabel: "Filter by ministry",
    filters: {
      all: "All",
      moj: "MOJ / ISA",
      mhlw: "MHLW",
      maff: "MAFF",
      mlit: "MLIT",
      other: "Other agencies",
    },
    summaryLead: (n: number) =>
      `Checked ${n} primary source(s). Review in order: procedure type → documents → deadlines.`,
    followups: ["Classify procedure", "Check documents", "Check deadlines"],
  },
  id: {
    summary: "Poin utama dari sumber resmi",
    freshness: "Sumber utama terverifikasi",
    sources: "Tampilkan sumber",
    refresh: "Muat ulang",
    asOf: "Per tanggal",
    openSource: "Buka sumber",
    confidence: "Keyakinan",
    copyUrl: "Salin URL",
    copyAll: "Salin semua URL sumber",
    copyMarkdown: "Salin Markdown",
    copyTsv: "Salin TSV",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
    empty: "Tidak ada konten yang cocok di sumber resmi. Coba ubah kueri Anda.",
    emptyFilter: "Tidak ada sumber untuk kementerian yang dipilih.",
    filterLabel: "Filter berdasarkan kementerian",
    filters: {
      all: "Semua",
      moj: "MOJ / ISA",
      mhlw: "MHLW",
      maff: "MAFF",
      mlit: "MLIT",
      other: "Instansi lain",
    },
    summaryLead: (n: number) =>
      `Memeriksa ${n} sumber utama. Tinjau berurutan: jenis prosedur → dokumen → tenggat.`,
    followups: ["Klasifikasi prosedur", "Periksa dokumen", "Periksa tenggat"],
  },
} as const;

export interface SearchCallbacks {
  app?: OpenLinkAppLike | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  canFollowup: boolean;
  canRefresh: boolean;
  onToggleSources: () => void;
  onMinistryFilter: (ministry: MinistryFilter) => void;
  onRefresh: () => Promise<void>;
  onFollowup: (label: string) => void;
  onLangChange: (lang: UILanguage) => void;
}

function classifyMinistry(url: string): Exclude<MinistryFilter, "all"> {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.endsWith("moj.go.jp") || host.endsWith("isa.go.jp")) return "moj";
    if (host.endsWith("mhlw.go.jp")) return "mhlw";
    if (host.endsWith("maff.go.jp")) return "maff";
    if (host.endsWith("mlit.go.jp")) return "mlit";
    return "other";
  } catch {
    return "other";
  }
}

export function render(
  result: SearchVisaOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  showSources: boolean,
  activeMinistry: MinistryFilter,
  cb: SearchCallbacks,
): void {
  const t = I18N[lang];
  const hasResults = result.results.length > 0;
  const filtered =
    activeMinistry === "all"
      ? result.results
      : result.results.filter((r) => classifyMinistry(r.sourceUrl) === activeMinistry);

  const presentMinistries = new Set(result.results.map((r) => classifyMinistry(r.sourceUrl)));
  const filterKeys: MinistryFilter[] = ["all", "moj", "mhlw", "maff", "mlit", "other"].filter(
    (k): k is MinistryFilter =>
      k === "all" || presentMinistries.has(k as Exclude<MinistryFilter, "all">),
  );

  const filterHtml =
    hasResults && filterKeys.length > 2
      ? `<div class="filter-row" role="group" aria-label="${escapeAttr(t.filterLabel)}">
          ${filterKeys
            .map((key) => {
              const selected = key === activeMinistry;
              return `<button type="button" class="filter-pill${selected ? " filter-pill--active" : ""}" data-ministry="${escapeAttr(key)}" aria-pressed="${selected ? "true" : "false"}">${escapeAttr(t.filters[key])}</button>`;
            })
            .join("")}
        </div>`
      : "";

  const cardsHtml =
    filtered.length === 0
      ? `<p class="empty-state" role="status">${escapeAttr(t.emptyFilter)}</p>`
      : filtered
          .map((r, i) => {
            const safeHref = safePrimaryHref(r.sourceUrl);
            const confPct = Math.round(r.confidence * 100);
            const openLinkHtml =
              safeHref === "#"
                ? ""
                : `<a class="ext-link" data-ssw-external="true" href="${escapeAttr(safeHref)}" rel="noopener noreferrer" target="_blank">${escapeAttr(t.openSource)}</a>`;
            return `<article class="card" tabindex="0" aria-label="${escapeAttr(r.title)}">
              <h3>${escapeAttr(r.title)}</h3>
              <p>${escapeAttr(r.snippet)}</p>
              <div class="conf">
                <span class="conf-label">${escapeAttr(t.confidence)} ${confPct}%</span>
                ${renderProgressBar({ value: confPct, max: 100, label: `${t.confidence} ${confPct}%` })}
              </div>
              <div class="card-actions">
                ${openLinkHtml}
                <button type="button" class="ssw-copy-btn" data-copy-idx="${i}">${escapeAttr(t.copyUrl)}</button>
              </div>
              <small>${escapeAttr(t.asOf)}: ${escapeAttr(r.sourceDate)}</small>
            </article>`;
          })
          .join("");

  const copyAllHtml = hasResults
    ? `<button type="button" class="ssw-copy-btn" id="ssw-copy-all">${escapeAttr(t.copyAll)}</button>
       <button type="button" class="ssw-copy-btn" id="ssw-copy-markdown">${escapeAttr(t.copyMarkdown)}</button>
       <button type="button" class="ssw-copy-btn" id="ssw-copy-tsv">${escapeAttr(t.copyTsv)}</button>`
    : "";

  const followupHtml =
    hasResults && cb.canFollowup
      ? `<div class="followup-row">
          ${t.followups
            .map(
              (f, index) =>
                `<button type="button" class="followup-chip" data-followup-idx="${index}">${escapeAttr(f)}</button>`,
            )
            .join("")}
        </div>`
      : "";

  const refreshHtml = cb.canRefresh
    ? `<button type="button" id="ssw-refresh-btn" class="ssw-copy-btn">${escapeAttr(t.refresh)}</button>`
    : "";

  const summaryBody = hasResults
    ? `<p>${escapeAttr(summaryText(result, t))}</p>
      ${followupHtml}
      ${filterHtml}
      <div class="summary-actions" id="ssw-summary-actions">
        <button type="button" id="ssw-toggle-sources" class="sources-chip" aria-expanded="${showSources ? "true" : "false"}">${escapeAttr(t.sources)} (${filtered.length}/${result.results.length})</button>
        ${refreshHtml}
        ${copyAllHtml}
      </div>`
    : `<p class="empty-state" role="status">${escapeAttr(t.empty)}</p>`;

  const fullHtml = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    <article class="summary-card">
      <div class="summary-header">
        <h2>${escapeAttr(t.summary)}</h2>
        <span class="freshness-badge">&#x2713; ${escapeAttr(t.freshness)} · ${escapeAttr(result.asOf)}</span>
      </div>
      ${summaryBody}
    </article>
    ${
      showSources && hasResults
        ? `<section aria-labelledby="ssw-sources-heading">
            <h2 id="ssw-sources-heading" class="sr-only">${escapeAttr(t.sources)}</h2>
            ${cardsHtml}
          </section>`
        : ""
    }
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

  rootEl.querySelector("#ssw-toggle-sources")?.addEventListener("click", cb.onToggleSources);
  rootEl.querySelector("#ssw-refresh-btn")?.addEventListener("click", () => {
    void cb.onRefresh();
  });

  for (const pill of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-ministry]"))) {
    pill.addEventListener("click", () => {
      const m = pill.getAttribute("data-ministry") as MinistryFilter | null;
      if (m !== null) cb.onMinistryFilter(m);
    });
  }

  for (const button of Array.from(
    rootEl.querySelectorAll<HTMLButtonElement>("[data-followup-idx]"),
  )) {
    const index = Number(button.getAttribute("data-followup-idx"));
    const label = t.followups[index];
    if (label !== undefined) {
      button.addEventListener("click", () => cb.onFollowup(label));
    }
  }

  const copyOpts = {
    hostCapabilities: cb.hostCapabilities,
    anchor: rootEl.querySelector("#ssw-summary-actions"),
  };
  const copyLabels = { idle: t.copyUrl, done: t.copied, failed: t.copyFailed };
  for (const button of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-copy-idx]"))) {
    const idx = Number(button.getAttribute("data-copy-idx"));
    const entry = filtered[idx];
    if (entry !== undefined) {
      attachCopyButton(button, () => safePrimaryHref(entry.sourceUrl), copyLabels, {
        hostCapabilities: cb.hostCapabilities,
        anchor: button.parentElement,
      });
    }
  }

  const copyAllBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-all");
  if (copyAllBtn !== null) {
    attachCopyButton(
      copyAllBtn,
      () => filtered.map((r) => safePrimaryHref(r.sourceUrl)).join("\n"),
      { idle: t.copyAll, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
  const copyMarkdownBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-markdown");
  if (copyMarkdownBtn !== null) {
    attachCopyButton(
      copyMarkdownBtn,
      () => buildResultsMarkdown(filtered, result.asOf, t),
      { idle: t.copyMarkdown, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
  const copyTsvBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-tsv");
  if (copyTsvBtn !== null) {
    attachCopyButton(
      copyTsvBtn,
      () => buildResultsTsv(filtered),
      { idle: t.copyTsv, done: t.copied, failed: t.copyFailed },
      copyOpts,
    );
  }
}

function summaryText(result: SearchVisaOutput, t: (typeof I18N)[UILanguage]): string {
  const titles = result.results
    .slice(0, 3)
    .map((r) => r.title)
    .join(" / ");
  return `${t.summaryLead(result.results.length)} ${titles}`;
}

function buildResultsMarkdown(
  results: SearchVisaOutput["results"],
  asOf: string,
  t: (typeof I18N)[UILanguage],
): string {
  const lines = results.map(
    (r) => `- [${r.title}](${safePrimaryHref(r.sourceUrl)}) — ${r.snippet}`,
  );
  return [`## ${t.summary}`, ...lines, "", `${t.asOf}: ${asOf}`].join("\n");
}

function buildResultsTsv(results: SearchVisaOutput["results"]): string {
  const rows = results.map(
    (r) =>
      [
        r.title,
        safePrimaryHref(r.sourceUrl),
        r.sourceDate,
        `${Math.round(r.confidence * 100)}%`,
        r.snippet,
      ] as const,
  );
  return toTsv(["Title", "Source URL", "Source Date", "Confidence", "Snippet"], rows);
}
