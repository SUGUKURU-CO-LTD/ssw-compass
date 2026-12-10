import type { SubmitGyoseishoshiApprovalOutputType, UILanguage } from "@ssw/shared-types";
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

export interface UpgradeNoticePayload {
  tool?: string;
  what_you_can_do?: string;
  why_unavailable?: string;
  how_to_unlock?: string;
  upgrade_url?: string;
  free_alternatives?: string;
  free_alternative_tools?: string[];
  disclaimer?: string;
}

export type ApprovalOutput =
  | SubmitGyoseishoshiApprovalOutputType
  | {
      error?: string;
      disclaimer: string;
      upgrade_notice?: UpgradeNoticePayload;
    };

export type SupportedApprovalMethod = "checkbox_only" | "checkbox_with_seal";

export interface ApprovalCapturedInput {
  case_id: string;
  draft_document_id: string;
  draft_content_hash: string;
  approval_method: SupportedApprovalMethod;
  seal_image_base64?: string | undefined;
  approver_gyoseishoshi_number: string;
  notes?: string | undefined;
}

const I18N = {
  ja: {
    heading: "行政書士 承認スタジオ (MRTR)",
    wormSeal: "\u2713 7年 WORM 監査証跡記録済み",
    upgradeBadge: "Pro + 行政書士認証 (L2) 限定",
    upgradeHeading: "行政書士承認機能には Pro と資格確認が必要です",
    upgradeLinkLabel: "行政書士確認・Pro プランのご案内",
    freeAltsHeading: "Free のまま利用可能なツール",
    statuses: {
      approved: "承認済み (Approved)",
      input_required: "承認確認待ち (Input Required)",
      rejected: "差し戻し・却下",
      edit_requested: "修正依頼",
    },
    caseId: "ケース ID",
    draftDocId: "書類 ID",
    draftHash: "書類コンテンツ SHA-256",
    approverNumber: "行政書士登録番号",
    methodLabel: "承認方式",
    methods: {
      checkbox_only: "確認チェックボックス (checkbox_only)",
      checkbox_with_seal: "確認チェック + 職印ハッシュ (checkbox_with_seal)",
    },
    requestState: "MRTR requestState",
    confirmLabel: "上記ハッシュ対象書類の内容を行政書士として確認しました",
    editNoteLabel: "修正依頼・差し戻し理由 (任意、個人情報不可)",
    editNotePlaceholder: "例: 第2表の受入機関区分を再確認してください",
    approveBtn: "承認する (Approve)",
    editBtn: "修正依頼 (Edit)",
    rejectBtn: "却下 (Reject)",
    copyAudit: "監査サマリーをコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
  },
  en: {
    heading: "Gyoseishoshi Approval Studio (MRTR)",
    wormSeal: "\u2713 7-Year WORM Audit Recorded",
    upgradeBadge: "Pro + Gyoseishoshi Verified (L2)",
    upgradeHeading: "Gyoseishoshi approval requires Pro & credential verification",
    upgradeLinkLabel: "View Pro & gyoseishoshi verification",
    freeAltsHeading: "Read-only tools available on Free",
    statuses: {
      approved: "Approved",
      input_required: "Review required (MRTR)",
      rejected: "Rejected",
      edit_requested: "Edit requested",
    },
    caseId: "Case ID",
    draftDocId: "Draft Document ID",
    draftHash: "Draft Content SHA-256",
    approverNumber: "Gyoseishoshi Reg. No.",
    methodLabel: "Approval method",
    methods: {
      checkbox_only: "Checkbox attestation (checkbox_only)",
      checkbox_with_seal: "Checkbox + seal hash (checkbox_with_seal)",
    },
    requestState: "MRTR requestState",
    confirmLabel:
      "I have reviewed the draft referenced by this SHA-256 digest as a certified gyoseishoshi",
    editNoteLabel: "Edit / rejection note (optional, no personal identifiers)",
    editNotePlaceholder: "e.g., Verify Table 2 receiving-organization profile",
    approveBtn: "Approve",
    editBtn: "Request Edit",
    rejectBtn: "Reject",
    copyAudit: "Copy audit summary",
    copied: "Copied",
    copyFailed: "Copy failed",
  },
  id: {
    heading: "Studio Persetujuan Gyoseishoshi (MRTR)",
    wormSeal: "\u2713 Audit WORM 7 Tahun Tercatat",
    upgradeBadge: "Khusus Pro + Gyoseishoshi Terverifikasi (L2)",
    upgradeHeading: "Persetujuan gyoseishoshi memerlukan Pro & verifikasi",
    upgradeLinkLabel: "Lihat info Pro & verifikasi gyoseishoshi",
    freeAltsHeading: "Alat baca-saja yang tersedia gratis",
    statuses: {
      approved: "Disetujui",
      input_required: "Menunggu konfirmasi (MRTR)",
      rejected: "Ditolak",
      edit_requested: "Perlu revisi",
    },
    caseId: "ID Kasus",
    draftDocId: "ID Dokumen Draf",
    draftHash: "SHA-256 Konten Draf",
    approverNumber: "No. Registrasi Gyoseishoshi",
    methodLabel: "Metode persetujuan",
    methods: {
      checkbox_only: "Centang konfirmasi (checkbox_only)",
      checkbox_with_seal: "Centang + hash stempel (checkbox_with_seal)",
    },
    requestState: "MRTR requestState",
    confirmLabel:
      "Saya telah meninjau draf sesuai hash SHA-256 ini sebagai gyoseishoshi bersertifikat",
    editNoteLabel: "Catatan revisi / penolakan (opsional, tanpa data pribadi)",
    editNotePlaceholder: "contoh: Periksa ulang profil organisasi pada Tabel 2",
    approveBtn: "Setujui (Approve)",
    editBtn: "Minta Revisi (Edit)",
    rejectBtn: "Tolak (Reject)",
    copyAudit: "Salin ringkasan audit",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
  },
} as const;

export interface ApprovalCallbacks {
  app?: OpenLinkAppLike | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  capturedInput: ApprovalCapturedInput;
  confirmed: boolean;
  editNote: string;
  upgradeNotice?: UpgradeNoticePayload | undefined;
  canCallTool: boolean;
  onInputFieldChange: (patch: Partial<ApprovalCapturedInput>) => void;
  onConfirmChange: (checked: boolean) => void;
  onEditNoteChange: (note: string) => void;
  onDecision: (decision: "approve" | "edit" | "reject") => void;
  onLangChange: (lang: UILanguage) => void;
}

export function render(
  output: ApprovalOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: ApprovalCallbacks,
): void {
  const t = I18N[lang];
  const disclaimer = output.disclaimer;

  if (cb.upgradeNotice !== undefined) {
    const notice = cb.upgradeNotice;
    const safeProUrl = notice.upgrade_url ? safePrimaryHref(notice.upgrade_url) : "#";
    const altTools = notice.free_alternative_tools ?? [
      "list_visa_documents",
      "classify_procedure",
      "get_deadline_timeline",
    ];
    const html = `
      <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
      ${renderL1Notice(lang)}
      <article class="upgrade-card" aria-label="${escapeAttr(t.upgradeHeading)}">
        <span class="upgrade-badge">${escapeHtml(t.upgradeBadge)}</span>
        <h2>${escapeHtml(t.upgradeHeading)}</h2>
        ${notice.what_you_can_do ? `<p>${escapeHtml(notice.what_you_can_do)}</p>` : ""}
        ${notice.why_unavailable ? `<p>${escapeHtml(notice.why_unavailable)}</p>` : ""}
        ${notice.how_to_unlock ? `<p>${escapeHtml(notice.how_to_unlock)}</p>` : ""}
        ${
          safeProUrl !== "#"
            ? `<div class="decision-row"><a class="primary-btn" data-ssw-external="true" href="${escapeAttr(safeProUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.upgradeLinkLabel)}</a></div>`
            : ""
        }
        <p><strong>${escapeHtml(t.freeAltsHeading)}</strong></p>
        <ul class="upgrade-list">
          ${altTools.map((tool) => `<li><code>${escapeHtml(tool)}</code></li>`).join("")}
        </ul>
      </article>
      ${renderDisclaimerNote(notice.disclaimer ?? disclaimer)}
    `;
    setInnerHTML(
      rootEl,
      DOMPurify.sanitize(html, {
        ALLOWED_URI_REGEXP: ALLOWED_PRIMARY_URI_REGEXP,
        ADD_URI_SAFE_ATTR: [...DOMPURIFY_URI_SAFE_ATTR],
      }),
    );
    wireLanguageToggle(rootEl, cb.onLangChange, cb.app);
    wireExternalGovLinks(rootEl, cb.app);
    return;
  }

  const isApprovalOut = "case_id" in output;
  const approved = isApprovalOut ? output.approved : false;
  const status = isApprovalOut ? output.status : undefined;
  const requestState = isApprovalOut ? output.requestState : undefined;
  const auditRecorded = isApprovalOut ? output.audit_event_recorded === true : false;
  const reason = isApprovalOut ? output.reason : undefined;
  const errorMsg = "error" in output ? output.error : undefined;

  const caseId = (isApprovalOut ? output.case_id : "") || cb.capturedInput.case_id;
  const docId =
    (isApprovalOut ? output.draft_document_id : "") || cb.capturedInput.draft_document_id;
  const approverNo =
    (isApprovalOut ? output.approver_gyoseishoshi_number : undefined) ??
    cb.capturedInput.approver_gyoseishoshi_number;

  const statusText = approved
    ? t.statuses.approved
    : status === "input_required"
      ? t.statuses.input_required
      : status === "edit_requested"
        ? t.statuses.edit_requested
        : t.statuses.rejected;
  const statusClass = approved
    ? "status-pill--approved"
    : status === "input_required"
      ? "status-pill--pending"
      : "status-pill--rejected";

  const needsRound2 =
    cb.canCallTool && (status === "input_required" || (!approved && requestState !== undefined));

  const mrtrStudioHtml = needsRound2
    ? `<section class="mrtr-form" aria-label="${escapeAttr(t.heading)}">
        <div class="field-grid">
          <div class="field">
            <label for="ssw-app-case">${escapeHtml(t.caseId)}</label>
            <input id="ssw-app-case" class="mono" type="text" value="${escapeAttr(caseId)}" />
          </div>
          <div class="field">
            <label for="ssw-app-doc">${escapeHtml(t.draftDocId)}</label>
            <input id="ssw-app-doc" class="mono" type="text" value="${escapeAttr(docId)}" />
          </div>
          <div class="field">
            <label for="ssw-app-hash">${escapeHtml(t.draftHash)}</label>
            <input id="ssw-app-hash" class="mono" type="text" value="${escapeAttr(cb.capturedInput.draft_content_hash)}" />
          </div>
          <div class="field">
            <label for="ssw-app-number">${escapeHtml(t.approverNumber)}</label>
            <input id="ssw-app-number" type="text" value="${escapeAttr(approverNo)}" />
          </div>
        </div>
        <div class="field">
          <label for="ssw-app-method">${escapeHtml(t.methodLabel)}</label>
          <select id="ssw-app-method">
            <option value="checkbox_only"${cb.capturedInput.approval_method === "checkbox_only" ? " selected" : ""}>${escapeHtml(t.methods.checkbox_only)}</option>
            <option value="checkbox_with_seal"${cb.capturedInput.approval_method === "checkbox_with_seal" ? " selected" : ""}>${escapeHtml(t.methods.checkbox_with_seal)}</option>
          </select>
        </div>
        <div class="field">
          <label for="ssw-edit-note">${escapeHtml(t.editNoteLabel)}</label>
          <textarea id="ssw-edit-note" placeholder="${escapeAttr(t.editNotePlaceholder)}">${escapeHtml(cb.editNote)}</textarea>
        </div>
        <label class="confirm-row" for="ssw-app-confirm">
          <input id="ssw-app-confirm" type="checkbox"${cb.confirmed ? " checked" : ""} />
          <span>${escapeHtml(t.confirmLabel)}</span>
        </label>
        <div class="decision-row">
          <button type="button" id="ssw-btn-approve" class="btn-approve"${cb.confirmed ? "" : " disabled"}>${escapeHtml(t.approveBtn)}</button>
          <button type="button" id="ssw-btn-edit" class="btn-edit">${escapeHtml(t.editBtn)}</button>
          <button type="button" id="ssw-btn-reject" class="btn-reject">${escapeHtml(t.rejectBtn)}</button>
        </div>
      </section>`
    : "";

  const html = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    <article class="panel" aria-label="${escapeAttr(t.heading)}">
      <div class="panel-header">
        <h2>${escapeHtml(t.heading)}</h2>
        <div>
          <span class="status-pill ${statusClass}">${escapeHtml(statusText)}</span>
          ${auditRecorded ? `<span class="worm-seal" role="status">${escapeHtml(t.wormSeal)}</span>` : ""}
        </div>
      </div>
      ${errorMsg ? `<div class="status-banner status-banner--error" role="alert">${escapeHtml(errorMsg)}</div>` : ""}
      ${reason ? `<div class="status-banner status-banner--error" role="alert">${escapeHtml(reason)}</div>` : ""}
      <dl class="kv-grid">
        <dt>${escapeHtml(t.caseId)}</dt><dd>${escapeHtml(caseId || "-")}</dd>
        <dt>${escapeHtml(t.draftDocId)}</dt><dd>${escapeHtml(docId || "-")}</dd>
        <dt>${escapeHtml(t.draftHash)}</dt><dd>${escapeHtml(cb.capturedInput.draft_content_hash || "-")}</dd>
        <dt>${escapeHtml(t.approverNumber)}</dt><dd>${escapeHtml(approverNo || "-")}</dd>
        ${requestState ? `<dt>${escapeHtml(t.requestState)}</dt><dd>${escapeHtml(requestState)}</dd>` : ""}
      </dl>
      ${mrtrStudioHtml}
      <div class="decision-row" id="ssw-approval-actions">
        <button type="button" id="ssw-copy-audit" class="ssw-copy-btn">${escapeHtml(t.copyAudit)}</button>
      </div>
    </article>
    ${renderDisclaimerNote(disclaimer)}
  `;

  setInnerHTML(
    rootEl,
    DOMPurify.sanitize(html, {
      ALLOWED_URI_REGEXP: ALLOWED_PRIMARY_URI_REGEXP,
      ADD_URI_SAFE_ATTR: [...DOMPURIFY_URI_SAFE_ATTR],
    }),
  );
  wireLanguageToggle(rootEl, cb.onLangChange, cb.app);

  rootEl.querySelector<HTMLInputElement>("#ssw-app-case")?.addEventListener("change", (ev) => {
    cb.onInputFieldChange({ case_id: (ev.target as HTMLInputElement).value.trim() });
  });
  rootEl.querySelector<HTMLInputElement>("#ssw-app-doc")?.addEventListener("change", (ev) => {
    cb.onInputFieldChange({ draft_document_id: (ev.target as HTMLInputElement).value.trim() });
  });
  rootEl.querySelector<HTMLInputElement>("#ssw-app-hash")?.addEventListener("change", (ev) => {
    cb.onInputFieldChange({ draft_content_hash: (ev.target as HTMLInputElement).value.trim() });
  });
  rootEl.querySelector<HTMLInputElement>("#ssw-app-number")?.addEventListener("change", (ev) => {
    cb.onInputFieldChange({
      approver_gyoseishoshi_number: (ev.target as HTMLInputElement).value.trim(),
    });
  });
  rootEl.querySelector<HTMLSelectElement>("#ssw-app-method")?.addEventListener("change", (ev) => {
    const val = (ev.target as HTMLSelectElement).value;
    if (val === "checkbox_only" || val === "checkbox_with_seal") {
      cb.onInputFieldChange({ approval_method: val });
    }
  });

  const confirmBox = rootEl.querySelector<HTMLInputElement>("#ssw-app-confirm");
  const approveBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-btn-approve");
  confirmBox?.addEventListener("change", () => {
    const checked = confirmBox.checked;
    if (approveBtn !== null) approveBtn.disabled = !checked;
    cb.onConfirmChange(checked);
  });

  const noteArea = rootEl.querySelector<HTMLTextAreaElement>("#ssw-edit-note");
  if (noteArea !== null) {
    let isComposing = false;
    noteArea.addEventListener("compositionstart", () => {
      isComposing = true;
    });
    noteArea.addEventListener("compositionend", () => {
      isComposing = false;
      cb.onEditNoteChange(noteArea.value);
    });
    noteArea.addEventListener("input", () => {
      if (!isComposing) cb.onEditNoteChange(noteArea.value);
    });
  }

  approveBtn?.addEventListener("click", () => {
    if (!approveBtn.disabled) cb.onDecision("approve");
  });
  rootEl.querySelector("#ssw-btn-edit")?.addEventListener("click", () => cb.onDecision("edit"));
  rootEl.querySelector("#ssw-btn-reject")?.addEventListener("click", () => cb.onDecision("reject"));

  const copyAuditBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-audit");
  if (copyAuditBtn !== null) {
    const summaryText = [
      `## ${t.heading}`,
      `- ${t.caseId}: ${caseId}`,
      `- ${t.draftDocId}: ${docId}`,
      `- ${t.draftHash}: ${cb.capturedInput.draft_content_hash}`,
      `- ${t.approverNumber}: ${approverNo}`,
      `- Status: ${statusText}`,
      `- WORM Audit: ${auditRecorded ? "Recorded (7Y)" : "Pending"}`,
    ].join("\n");
    attachCopyButton(
      copyAuditBtn,
      () => summaryText,
      { idle: t.copyAudit, done: t.copied, failed: t.copyFailed },
      {
        hostCapabilities: cb.hostCapabilities,
        anchor: rootEl.querySelector("#ssw-approval-actions"),
      },
    );
  }
}
