import {
  DISPATCH_ALLOWED_INDUSTRIES,
  SSW_INDUSTRIES_ACTIVE,
  type SswIndustry,
  type UILanguage,
  type ValidateZairyuCompatibilityOutputType,
} from "@ssw/shared-types";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  escapeAttr,
  escapeHtml,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  setInnerHTML,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

export type EmploymentMode = "direct" | "dispatch";

const I18N = {
  ja: {
    heading: "在留資格と業務の適合性",
    status: { OK: "適合", WARNING: "要確認", ILLEGAL: "不法就労の可能性" },
    statusIcons: { OK: "\u2713", WARNING: "\u26A0", ILLEGAL: "\u2715" },
    illegalAlert:
      "\u26A0 この組み合わせは不法就労に該当する可能性があります。就労を開始する前に必ず専門家へ確認してください。",
    dispatchProhibitedAlert:
      "\u26A0 特定技能で労働者派遣形態が認められるのは「農業」「漁業」の2分野のみです。この分野での派遣就労は認められません。",
    employmentModeLabel: "雇用形態",
    directMode: "直接雇用",
    dispatchMode: "労働者派遣",
    industryLabel: "想定分野",
    tokureiLabel: "特例期間 (更新・変更申請受理済み)",
    tokureiOn: "特例期間チェック: 受理済み (ON)",
    tokureiOff: "特例期間チェック: なし (OFF)",
    tokureiDetail:
      "在留期間満了日までに更新・変更申請が受理されている場合、満了日から2ヶ月または処分の日のいずれか早い日まで従前の在留資格で適法に在留できます (入管法§20⑥・§21④)。在留カード裏面の「申請中」スタンプを必ず現物確認してください。",
    recheckBtn: "この条件で再判定",
    askAiBtn: "行政書士確認用の論点を整理",
    legalBasis: "根拠",
    recommendedAction: "推奨される確認事項",
    escalate: "行政書士または弁護士による確認を推奨します。",
    monitor: "在留期限の定期確認を続けてください。",
  },
  en: {
    heading: "Status–work compatibility",
    status: { OK: "Compatible", WARNING: "Needs review", ILLEGAL: "Possible illegal work" },
    statusIcons: { OK: "\u2713", WARNING: "\u26A0", ILLEGAL: "\u2715" },
    illegalAlert:
      "\u26A0 This combination may constitute illegal work. Always confirm with a professional before starting employment.",
    dispatchProhibitedAlert:
      "\u26A0 Under SSW rules, labor dispatch (Haken) is permitted ONLY in Agriculture and Fishery. Dispatch in this industry is not permitted.",
    employmentModeLabel: "Employment mode",
    directMode: "Direct hire",
    dispatchMode: "Dispatch (Haken)",
    industryLabel: "Intended industry",
    tokureiLabel: "Special grace period (特例期間)",
    tokureiOn: "Renewal/change accepted: ON",
    tokureiOff: "Renewal/change accepted: OFF",
    tokureiDetail:
      "If a renewal/change application was accepted before expiry, lawful stay continues for up to 2 months or until the decision, whichever comes first (Immigration Control Act Art. 20(6) / 21(4)). Always inspect the physical stamp on the back of the residence card.",
    recheckBtn: "Re-check compatibility",
    askAiBtn: "Prepare review points for specialist",
    legalBasis: "Legal basis",
    recommendedAction: "Recommended checks",
    escalate: "Consultation with a gyoseishoshi or lawyer is recommended.",
    monitor: "Continue to monitor the residence expiry date regularly.",
  },
  id: {
    heading: "Kecocokan status–pekerjaan",
    status: { OK: "Cocok", WARNING: "Perlu ditinjau", ILLEGAL: "Mungkin kerja ilegal" },
    statusIcons: { OK: "\u2713", WARNING: "\u26A0", ILLEGAL: "\u2715" },
    illegalAlert:
      "\u26A0 Kombinasi ini mungkin termasuk kerja ilegal. Selalu konfirmasi dengan profesional sebelum mulai bekerja.",
    dispatchProhibitedAlert:
      "\u26A0 Penyaluran tenaga kerja (Haken) dalam program SSW HANYA diizinkan di sektor Pertanian dan Perikanan. Penyaluran pada bidang ini tidak diizinkan.",
    employmentModeLabel: "Jenis kontrak",
    directMode: "Perekrutan langsung",
    dispatchMode: "Penyaluran (Haken)",
    industryLabel: "Bidang tujuan",
    tokureiLabel: "Masa tenggang khusus (特例期間)",
    tokureiOn: "Permohonan perpanjangan diterima: ON",
    tokureiOff: "Permohonan perpanjangan diterima: OFF",
    tokureiDetail:
      "Jika permohonan perpanjangan/perubahan diterima sebelum masa berlaku habis, izin tinggal sah berlanjut hingga 2 bulan atau sampai keputusan terbit (UU Imigrasi Pasal 20(6) / 21(4)). Selalu periksa cap resmi di balik kartu tinggal.",
    recheckBtn: "Periksa ulang kecocokan",
    askAiBtn: "Susun poin tinjauan untuk ahli",
    legalBasis: "Dasar hukum",
    recommendedAction: "Pemeriksaan yang disarankan",
    escalate: "Disarankan berkonsultasi dengan gyoseishoshi atau pengacara.",
    monitor: "Terus pantau tanggal berakhirnya izin tinggal secara berkala.",
  },
} as const;

export interface ValidateCallbacks {
  employmentMode: EmploymentMode;
  renewalApplicationAccepted: boolean;
  intendedIndustry: SswIndustry;
  canRecheck: boolean;
  canFollowup: boolean;
  onEmploymentModeChange: (mode: EmploymentMode) => void;
  onRenewalAcceptedToggle: (accepted: boolean) => void;
  onIndustryChange: (industry: SswIndustry) => void;
  onRecheck: () => void;
  onFollowup: (msg: string) => void;
  onLangChange: (lang: UILanguage) => void;
}

export function render(
  result: ValidateZairyuCompatibilityOutputType,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: ValidateCallbacks,
): void {
  const t = I18N[lang];
  const dispatchAllowed = (DISPATCH_ALLOWED_INDUSTRIES as readonly string[]).includes(
    cb.intendedIndustry,
  );
  const dispatchViolation = cb.employmentMode === "dispatch" && !dispatchAllowed;

  const effectiveCompatibility: "OK" | "WARNING" | "ILLEGAL" = dispatchViolation
    ? "ILLEGAL"
    : result.compatibility;
  const effectiveEscalate = result.escalate_to_professional || dispatchViolation;

  const statusLabel = t.status[effectiveCompatibility];
  const statusIcon = t.statusIcons[effectiveCompatibility];

  const illegalBanner =
    effectiveCompatibility === "ILLEGAL"
      ? `<div class="illegal-alert" role="alert" aria-live="assertive">${escapeHtml(
          dispatchViolation ? t.dispatchProhibitedAlert : t.illegalAlert,
        )}</div>`
      : "";

  const basisItems = [
    ...result.legal_basis,
    ...(dispatchViolation ? ["特定技能制度 派遣形態認容分野 (農業・漁業限定)"] : []),
    ...(cb.renewalApplicationAccepted ? ["入管法 §20⑥ / §21④ (特例期間)"] : []),
  ];
  const basisHtml =
    basisItems.length > 0
      ? `<section class="basis">
          <h3>${escapeHtml(t.legalBasis)}</h3>
          <ul>${basisItems.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
        </section>`
      : "";

  const controlsHtml = `<section class="controls-panel" aria-label="${escapeAttr(t.employmentModeLabel)}">
    <div class="control-row">
      <span class="control-label">${escapeHtml(t.employmentModeLabel)}:</span>
      <button type="button" class="toggle-btn" data-emp-mode="direct" aria-pressed="${cb.employmentMode === "direct" ? "true" : "false"}">${escapeHtml(t.directMode)}</button>
      <button type="button" class="toggle-btn" data-emp-mode="dispatch" aria-pressed="${cb.employmentMode === "dispatch" ? "true" : "false"}">${escapeHtml(t.dispatchMode)}</button>
    </div>
    <div class="control-row">
      <label class="control-label" for="ssw-validate-industry">${escapeHtml(t.industryLabel)}</label>
      <select id="ssw-validate-industry" class="control-select">
        ${SSW_INDUSTRIES_ACTIVE.map((ind) => {
          const selected = ind === cb.intendedIndustry ? " selected" : "";
          return `<option value="${escapeAttr(ind)}"${selected}>${escapeHtml(ind)}</option>`;
        }).join("")}
      </select>
    </div>
    <div class="control-row">
      <button type="button" id="ssw-tokurei-toggle" class="toggle-btn" aria-pressed="${cb.renewalApplicationAccepted ? "true" : "false"}">
        ${escapeHtml(cb.renewalApplicationAccepted ? t.tokureiOn : t.tokureiOff)}
      </button>
    </div>
    ${
      cb.renewalApplicationAccepted
        ? `<div class="tokurei-note" role="note">${escapeHtml(t.tokureiDetail)}</div>`
        : ""
    }
  </section>`;

  const ctaText = effectiveEscalate ? t.escalate : t.monitor;
  const ctaClass = effectiveEscalate ? "cta cta--escalate" : "cta";

  const actionButtons = [
    cb.canRecheck
      ? `<button type="button" id="ssw-validate-recheck" class="primary-btn">${escapeHtml(t.recheckBtn)}</button>`
      : "",
    cb.canFollowup
      ? `<button type="button" id="ssw-validate-followup" class="secondary-btn">${escapeHtml(t.askAiBtn)}</button>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  const html = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang)}</div>
    ${renderL1Notice(lang)}
    ${illegalBanner}
    <div class="traffic-card traffic-card--${escapeAttr(effectiveCompatibility)}" role="status" aria-live="polite">
      <div class="traffic-lights" aria-hidden="true">
        <span class="light${effectiveCompatibility === "OK" ? " light--active" : ""}"></span>
        <span class="light${effectiveCompatibility === "WARNING" ? " light--active" : ""}"></span>
        <span class="light${effectiveCompatibility === "ILLEGAL" ? " light--active" : ""}"></span>
      </div>
      <span class="traffic-text">${escapeHtml(statusIcon)} ${escapeHtml(statusLabel)} (${escapeHtml(effectiveCompatibility)})</span>
    </div>
    ${controlsHtml}
    <article class="panel">
      <h2>${escapeHtml(t.heading)}</h2>
      <section class="action">
        <h3>${escapeHtml(t.recommendedAction)}</h3>
        <p>${escapeHtml(result.recommended_action)}</p>
      </section>
      ${basisHtml}
      <div class="${ctaClass}">${escapeHtml(ctaText)}</div>
      ${actionButtons ? `<div class="action-row">${actionButtons}</div>` : ""}
      ${renderDisclaimerNote(result.disclaimer)}
    </article>`;

  setInnerHTML(
    rootEl,
    DOMPurify.sanitize(html, { ALLOWED_URI_REGEXP: ALLOWED_PRIMARY_URI_REGEXP }),
  );
  wireLanguageToggle(rootEl, cb.onLangChange);

  for (const btn of Array.from(rootEl.querySelectorAll<HTMLButtonElement>("[data-emp-mode]"))) {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-emp-mode");
      if (mode === "direct" || mode === "dispatch") cb.onEmploymentModeChange(mode);
    });
  }
  rootEl.querySelector("#ssw-tokurei-toggle")?.addEventListener("click", () => {
    cb.onRenewalAcceptedToggle(!cb.renewalApplicationAccepted);
  });
  const industrySelect = rootEl.querySelector<HTMLSelectElement>("#ssw-validate-industry");
  industrySelect?.addEventListener("change", () => {
    cb.onIndustryChange(industrySelect.value as SswIndustry);
  });
  rootEl.querySelector("#ssw-validate-recheck")?.addEventListener("click", cb.onRecheck);
  rootEl.querySelector("#ssw-validate-followup")?.addEventListener("click", () => {
    cb.onFollowup(
      `Compatibility check summary: status=${effectiveCompatibility}, industry=${cb.intendedIndustry}, employment=${cb.employmentMode}, renewal_accepted=${cb.renewalApplicationAccepted}`,
    );
  });
}
