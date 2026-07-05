import type { GetDeadlineTimelineOutput, UILanguage } from "@ssw/shared-types";
import {
  attachCopyButton,
  escapeAttr,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  setInnerHTML,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

const I18N = {
  ja: {
    timelineHeading: "期限タイムライン",
    asOf: "情報基準日",
    dueByPrefix: "期限 (目安)",
    relatedForms: "関連様式",
    copyUrl: "URLをコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
    trustLevel: {
      primary_source: "一次情報",
      secondary: "二次情報",
      community: "コミュニティ情報",
    },
  },
  en: {
    timelineHeading: "Deadline timeline",
    asOf: "As of",
    dueByPrefix: "Due (approx.)",
    relatedForms: "Related forms",
    copyUrl: "Copy URL",
    copied: "Copied",
    copyFailed: "Copy failed",
    trustLevel: {
      primary_source: "Primary source",
      secondary: "Secondary",
      community: "Community",
    },
  },
  id: {
    timelineHeading: "Linimasa tenggat waktu",
    asOf: "Per tanggal",
    dueByPrefix: "Tenggat (kira-kira)",
    relatedForms: "Formulir terkait",
    copyUrl: "Salin URL",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
    trustLevel: {
      primary_source: "Sumber utama",
      secondary: "Sekunder",
      community: "Komunitas",
    },
  },
} as const;

export interface TimelineCallbacks {
  onLangChange: (lang: UILanguage) => void;
}

export function render(
  result: GetDeadlineTimelineOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: TimelineCallbacks,
): void {
  const t = I18N[lang];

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
              .map(
                (form) =>
                  `<li><a href="${escapeAttr(form.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeAttr(form.title)}</a> <button type="button" class="ssw-copy-btn" data-copy-url="${escapeAttr(form.sourceUrl)}">${escapeAttr(t.copyUrl)}</button></li>`,
              )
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

  const fullHtml = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang)}</div>
    ${renderL1Notice(lang)}
    <section aria-labelledby="ssw-timeline-heading">
      <h2 id="ssw-timeline-heading" class="sr-only">${escapeAttr(t.timelineHeading)}</h2>
      <ul class="timeline">${deadlineHtml}</ul>
    </section>
    ${renderDisclaimerNote(result.disclaimer)}
    <p class="meta">${escapeAttr(t.asOf)}: ${escapeAttr(result.asOf)}</p>
  `;

  const sanitized = DOMPurify.sanitize(fullHtml);

  setInnerHTML(rootEl, sanitized);
  wireLanguageToggle(rootEl, cb.onLangChange);

  const copyLabels = { idle: t.copyUrl, done: t.copied, failed: t.copyFailed };
  for (const button of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-copy-url]"))) {
    const url = button.getAttribute("data-copy-url");
    if (url !== null) attachCopyButton(button, () => url, copyLabels);
  }

  requestAnimationFrame(() => {
    const rows = rootEl.querySelectorAll<HTMLElement>(".deadline");
    rows.forEach((el, i) => {
      el.classList.add("entering");
      setTimeout(() => el.classList.replace("entering", "entered"), i * 50);
    });
  });
}
