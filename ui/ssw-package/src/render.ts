import type {
  DocumentPackageStatusType,
  GetPackageStatusOutputType,
  PrepareDocumentPackageOutputType,
  UILanguage,
} from "@ssw/shared-types";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  attachCopyButton,
  type ClipboardHostCapabilities,
  DOMPURIFY_URI_SAFE_ATTR,
  escapeAttr,
  escapeHtml,
  type OpenLinkAppLike,
  openExternalSignedLink,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  renderProgressBar,
  safePrimaryHref,
  safeSignedDownloadHref,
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

export type PackageOutput =
  | PrepareDocumentPackageOutputType
  | GetPackageStatusOutputType
  | {
      error?: string;
      disclaimer: string;
      upgrade_notice?: UpgradeNoticePayload;
    };

const I18N = {
  ja: {
    heading: "書類パッケージ生成・状況",
    upgradeBadge: "Pro 機能 (行政書士認証済み向け)",
    upgradeHeading: "書類パッケージ生成は Pro 機能です",
    upgradeLinkLabel: "Pro プラン・行政書士確認のご案内",
    freeAltsHeading: "Free のまま今すぐ使えるツール",
    steps: {
      queued: "待機中 (Queued)",
      running: "生成中 (Running)",
      completed: "完了 (Completed)",
      failed: "失敗 (Failed)",
      cancelled: "キャンセル",
    },
    progressLabel: "パッケージ処理進捗",
    taskId: "タスク ID",
    caseHandle: "ケースハンドル",
    idempotencyKeyLabel: "冪等キー (idempotency_key)",
    expiresAt: "署名 URL 有効期限",
    expiredBanner:
      "署名付き URL の有効期限が切れています。下の「状態を更新」で新しい URL を再発行できます。",
    notFoundBanner: "指定された idempotency_key の書類パッケージは見つかりませんでした。",
    refreshBtn: "状態を更新 (get_package_status)",
    downloadBtn: "書類パッケージをダウンロード (GCS 署名URL)",
    copyTaskId: "タスクIDをコピー",
    copied: "コピーしました",
    copyFailed: "コピー失敗",
  },
  en: {
    heading: "Document package status",
    upgradeBadge: "Pro feature (certified gyoseishoshi)",
    upgradeHeading: "Document package generation requires Pro",
    upgradeLinkLabel: "Learn about Pro & gyoseishoshi verification",
    freeAltsHeading: "Read-only tools available now on Free",
    steps: {
      queued: "Queued",
      running: "Running",
      completed: "Completed",
      failed: "Failed",
      cancelled: "Cancelled",
    },
    progressLabel: "Package progress",
    taskId: "Task ID",
    caseHandle: "Case handle",
    idempotencyKeyLabel: "Idempotency key",
    expiresAt: "Signed URL expires at",
    expiredBanner:
      "The signed download URL has expired. Click Refresh status to issue a fresh signed URL.",
    notFoundBanner: "No document package was found for the provided idempotency_key.",
    refreshBtn: "Refresh status (get_package_status)",
    downloadBtn: "Download package (GCS signed URL)",
    copyTaskId: "Copy Task ID",
    copied: "Copied",
    copyFailed: "Copy failed",
  },
  id: {
    heading: "Status paket dokumen",
    upgradeBadge: "Fitur Pro (gyoseishoshi terverifikasi)",
    upgradeHeading: "Pembuatan paket dokumen memerlukan Pro",
    upgradeLinkLabel: "Info paket Pro & verifikasi gyoseishoshi",
    freeAltsHeading: "Alat baca-saja yang tersedia gratis",
    steps: {
      queued: "Antrean (Queued)",
      running: "Memproses (Running)",
      completed: "Selesai (Completed)",
      failed: "Gagal (Failed)",
      cancelled: "Dibatalkan",
    },
    progressLabel: "Progres paket",
    taskId: "ID Tugas",
    caseHandle: "Handle kasus",
    idempotencyKeyLabel: "Kunci idempotensi",
    expiresAt: "Kedaluwarsa URL bertanda tangan",
    expiredBanner:
      "URL unduhan bertanda tangan sudah kedaluwarsa. Klik Perbarui status untuk menerbitkan ulang.",
    notFoundBanner: "Paket dokumen untuk idempotency_key tersebut tidak ditemukan.",
    refreshBtn: "Perbarui status (get_package_status)",
    downloadBtn: "Unduh paket (URL bertanda tangan GCS)",
    copyTaskId: "Salin ID Tugas",
    copied: "Tersalin",
    copyFailed: "Gagal menyalin",
  },
} as const;

export interface PackageCallbacks {
  app?: OpenLinkAppLike | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  idempotencyKey: string;
  caseHandle?: string | undefined;
  upgradeNotice?: UpgradeNoticePayload | undefined;
  canRefresh: boolean;
  onRefresh: (idempotencyKey: string) => void;
  onLangChange: (lang: UILanguage) => void;
}

function progressForStatus(status: DocumentPackageStatusType | undefined): number {
  if (status === "completed") return 100;
  if (status === "running") return 65;
  if (status === "queued") return 25;
  return 0;
}

function stepClass(
  step: "queued" | "running" | "completed",
  current: DocumentPackageStatusType | undefined,
): string {
  if (current === "failed" || current === "cancelled") {
    return step === "queued" ? "step step--failed" : "step";
  }
  const order = { queued: 0, running: 1, completed: 2 } as const;
  const curIdx = current ? order[current] : -1;
  const stepIdx = order[step];
  if (current === "completed") return "step step--done";
  if (stepIdx < curIdx) return "step step--done";
  if (stepIdx === curIdx) return "step step--active";
  return "step";
}

export function render(
  output: PackageOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  cb: PackageCallbacks,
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
            ? `<div class="action-row"><a class="primary-btn" data-ssw-external="true" href="${escapeAttr(safeProUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.upgradeLinkLabel)}</a></div>`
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

  const isStatusOutput = "found" in output;
  const found = isStatusOutput ? output.found : true;
  const status = "status" in output ? output.status : undefined;
  const taskId = "task_id" in output ? output.task_id : undefined;
  const resultObj = "result" in output ? output.result : undefined;
  const signedUrl = resultObj?.signed_url ? safeSignedDownloadHref(resultObj.signed_url) : "#";
  const isExpired = resultObj?.expired === true;

  const progressPct = progressForStatus(status);

  const stepperHtml = found
    ? `<ol class="stepper" aria-label="${escapeAttr(t.progressLabel)}">
        <li class="${stepClass("queued", status)}">${escapeHtml(t.steps.queued)}</li>
        <li class="${stepClass("running", status)}">${escapeHtml(t.steps.running)}</li>
        <li class="${stepClass("completed", status)}">${escapeHtml(
          status === "failed"
            ? t.steps.failed
            : status === "cancelled"
              ? t.steps.cancelled
              : t.steps.completed,
        )}</li>
      </ol>
      ${renderProgressBar({ value: progressPct, max: 100, label: `${t.progressLabel} ${progressPct}%` })}`
    : `<div class="status-banner status-banner--warn" role="status">${escapeHtml(t.notFoundBanner)}</div>`;

  const metaItems: string[] = [];
  if (cb.caseHandle) {
    metaItems.push(`<dt>${escapeHtml(t.caseHandle)}</dt><dd>${escapeHtml(cb.caseHandle)}</dd>`);
  }
  if (taskId) {
    metaItems.push(`<dt>${escapeHtml(t.taskId)}</dt><dd>${escapeHtml(taskId)}</dd>`);
  }
  if (resultObj?.expires_at) {
    metaItems.push(
      `<dt>${escapeHtml(t.expiresAt)}</dt><dd>${escapeHtml(resultObj.expires_at)}</dd>`,
    );
  }

  const refreshRowHtml = cb.canRefresh
    ? `<div class="key-row">
        <div class="key-field">
          <label for="ssw-pkg-idempotency">${escapeHtml(t.idempotencyKeyLabel)}</label>
          <input id="ssw-pkg-idempotency" type="text" value="${escapeAttr(cb.idempotencyKey)}" />
        </div>
        <button type="button" id="ssw-pkg-refresh" class="secondary-btn">${escapeHtml(t.refreshBtn)}</button>
      </div>`
    : "";

  const downloadHtml =
    status === "completed" && signedUrl !== "#" && !isExpired
      ? `<button type="button" id="ssw-pkg-download" class="primary-btn">${escapeHtml(t.downloadBtn)}</button>`
      : "";

  const expiredHtml = isExpired
    ? `<div class="status-banner status-banner--warn" role="status">${escapeHtml(t.expiredBanner)}</div>`
    : "";

  const errorBannerHtml =
    "error" in output && typeof output.error === "string"
      ? `<div class="status-banner status-banner--error" role="alert">${escapeHtml(output.error)}</div>`
      : "";

  const html = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    <article class="panel" aria-label="${escapeAttr(t.heading)}">
      <h2>${escapeHtml(t.heading)}</h2>
      ${errorBannerHtml}
      ${stepperHtml}
      ${expiredHtml}
      ${metaItems.length > 0 ? `<dl class="kv-grid">${metaItems.join("")}</dl>` : ""}
      ${refreshRowHtml}
      <div class="action-row" id="ssw-pkg-actions">
        ${downloadHtml}
        ${taskId ? `<button type="button" id="ssw-copy-task-id" class="ssw-copy-btn">${escapeHtml(t.copyTaskId)}</button>` : ""}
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

  const keyInput = rootEl.querySelector<HTMLInputElement>("#ssw-pkg-idempotency");
  rootEl.querySelector("#ssw-pkg-refresh")?.addEventListener("click", () => {
    const key = keyInput?.value.trim() || cb.idempotencyKey;
    if (key.length >= 8) cb.onRefresh(key);
  });

  if (signedUrl !== "#") {
    rootEl.querySelector("#ssw-pkg-download")?.addEventListener("click", () => {
      void openExternalSignedLink(cb.app, signedUrl);
    });
  }

  const copyTaskBtn = rootEl.querySelector<HTMLButtonElement>("#ssw-copy-task-id");
  if (copyTaskBtn !== null && taskId !== undefined) {
    attachCopyButton(
      copyTaskBtn,
      () => taskId,
      { idle: t.copyTaskId, done: t.copied, failed: t.copyFailed },
      { hostCapabilities: cb.hostCapabilities, anchor: rootEl.querySelector("#ssw-pkg-actions") },
    );
  }
}
