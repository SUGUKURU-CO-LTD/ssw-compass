import {
  ISA_PORTAL_URL,
  PRO_UPGRADE_URL,
  type VerifiedLink,
  appendDisclaimerCard,
  appendVerifiedOpenUrlSection,
  asArray,
  asBoolean,
  asRecord,
  buildSurfaceMessages,
  isAllowedA2uiOpenUrl,
  nonEmptyOrFallback,
  nonEmptyOrNull,
  resolveDisclaimer,
  resolveUiLang,
  t,
} from "./shared-helpers.js";
import {
  type A2uiComponent,
  type A2uiEmbeddedResource,
  type BasicIconName,
  generateSurfaceId,
} from "./types.js";
import { buildA2uiEmbeddedResource } from "./validator.js";

const LABELS = {
  validate: {
    title: {
      ja: "## 在留資格・就労適合性チェック",
      en: "## Zairyu Compatibility Check",
      id: "## Pemeriksaan Kesesuaian Izin Tinggal",
    },
    statusOk: {
      ja: "適合 (OK)",
      en: "Compatible (OK)",
      id: "Sesuai (OK)",
    },
    statusWarning: {
      ja: "要確認 (WARNING)",
      en: "Warning — Verification Required",
      id: "Peringatan — Perlu Verifikasi",
    },
    statusIllegal: {
      ja: "不法就労リスク検知 (ILLEGAL)",
      en: "Illegal Employment Alert (ILLEGAL)",
      id: "Peringatan Kerja Ilegal (ILLEGAL)",
    },
    legalBasisHeading: {
      ja: "根拠条文・法令",
      en: "Legal Basis",
      id: "Dasar Hukum",
    },
    emptyBasis: {
      ja: "根拠条文は指定されていません。",
      en: "No statutory citations listed.",
      id: "Tidak ada dasar hukum tercantum.",
    },
    escalateNotice: {
      ja: "専門家 (行政書士・弁護士) への確認が必要です。",
      en: "Escalation to a certified gyoseishoshi or attorney is required.",
      id: "Diperlukan eskalasi ke gyoseishoshi bersertifikat atau pengacara.",
    },
    officialLinks: {
      ja: "公式案内・専門家サポート",
      en: "Official Guidance & Pro Support",
      id: "Panduan Resmi & Dukungan Pro",
    },
    isaPortal: {
      ja: "出入国在留管理庁で基準を確認",
      en: "Check ISA Official Standards",
      id: "Periksa Standar Resmi ISA",
    },
    proConsult: {
      ja: "SSW Compass Pro 専門家連携を確認",
      en: "View SSW Compass Pro Support",
      id: "Lihat Dukungan SSW Compass Pro",
    },
  },
  lawUpdates: {
    title: {
      ja: "## 入管法・特定技能 制度変動フィード",
      en: "## SSW Law & Policy Updates Feed",
      id: "## Pembaruan Hukum & Kebijakan SSW",
    },
    filterLabel: {
      ja: "対象ロールで絞り込み",
      en: "Filter by Affected Role",
      id: "Filter Berdasarkan Peran",
    },
    roleAll: { ja: "すべて", en: "All Roles", id: "Semua Peran" },
    roleHost: { ja: "受入企業 HR", en: "Host Company HR", id: "HR Perusahaan Penerima" },
    roleDispatch: { ja: "派遣元企業", en: "Dispatch Company", id: "Perusahaan Penyalur" },
    roleSupport: { ja: "登録支援機関", en: "Support Org", id: "Organisasi Pendukung" },
    refreshBtn: {
      ja: "選択ロールで更新を取得",
      en: "Reload Updates for Role",
      id: "Muat Ulang Pembaruan",
    },
    emptyUpdates: {
      ja: "該当する制度変動はありません。",
      en: "No matching law updates found.",
      id: "Tidak ada pembaruan hukum yang cocok.",
    },
    officialLinks: {
      ja: "一次ソース公表ページ (*.go.jp)",
      en: "Primary Official Sources (*.go.jp)",
      id: "Sumber Resmi Primer (*.go.jp)",
    },
  },
  pkg: {
    title: {
      ja: "## 書類パッケージ準備ステータス",
      en: "## Document Package Status",
      id: "## Status Paket Dokumen",
    },
    statusCompleted: {
      ja: "生成完了 (completed)",
      en: "Package Completed",
      id: "Paket Selesai",
    },
    statusQueued: {
      ja: "処理待機中 (queued)",
      en: "Package Queued",
      id: "Paket Dalam Antrean",
    },
    statusRunning: {
      ja: "生成中 (running)",
      en: "Package Running",
      id: "Paket Sedang Diproses",
    },
    statusFailed: {
      ja: "生成失敗 (failed)",
      en: "Package Failed",
      id: "Paket Gagal",
    },
    statusNotFound: {
      ja: "該当パッケージ未検出",
      en: "Package Not Found",
      id: "Paket Tidak Ditemukan",
    },
    refreshBtn: {
      ja: "最新ステータスを再照会",
      en: "Refresh Package Status",
      id: "Perbarui Status Paket",
    },
    proLinksTitle: {
      ja: "Pro ワークスペース",
      en: "Pro Workspace",
      id: "Ruang Kerja Pro",
    },
    proPortal: {
      ja: "SSW Compass Pro を開く",
      en: "Open SSW Compass Pro",
      id: "Buka SSW Compass Pro",
    },
  },
  approval: {
    title: {
      ja: "## 行政書士承認ワークフロー (MRTR)",
      en: "## Gyoseishoshi Approval Workflow (MRTR)",
      id: "## Alur Persetujuan Gyoseishoshi (MRTR)",
    },
    statusApproved: {
      ja: "承認完了 (approved)",
      en: "Approved",
      id: "Disetujui",
    },
    statusInputRequired: {
      ja: "行政書士の確認・承認待ち (input_required)",
      en: "Awaiting Gyoseishoshi Review (input_required)",
      id: "Menunggu Tinjauan Gyoseishoshi (input_required)",
    },
    statusPending: {
      ja: "未承認 / 要対応",
      en: "Not Approved / Action Required",
      id: "Belum Disetujui / Perlu Tindakan",
    },
    wormRecordedYes: {
      ja: "7年WORM監査ログ: 記録済み",
      en: "7-Year WORM Archive: Recorded",
      id: "Arsip WORM 7 Tahun: Tercatat",
    },
    wormRecordedNo: {
      ja: "7年WORM監査ログ: 未記録 (承認待機)",
      en: "7-Year WORM Archive: Pending",
      id: "Arsip WORM 7 Tahun: Menunggu",
    },
    confirmLabel: {
      ja: "申請書類ハッシュと内容を確認しました",
      en: "I verified the draft document hash and contents",
      id: "Saya telah memverifikasi hash dan isi draf dokumen",
    },
    decisionLabel: {
      ja: "承認判定を選択",
      en: "Select Approval Decision",
      id: "Pilih Keputusan Persetujuan",
    },
    optApprove: { ja: "承認 (approve)", en: "Approve", id: "Setujui (approve)" },
    optEdit: { ja: "修正依頼 (edit)", en: "Request Edit", id: "Minta Revisi (edit)" },
    optReject: { ja: "却下 (reject)", en: "Reject", id: "Tolak (reject)" },
    submitBtn: {
      ja: "承認判定を送信",
      en: "Submit Approval Decision",
      id: "Kirim Keputusan Persetujuan",
    },
    proLinksTitle: {
      ja: "Pro 行政書士ゲート",
      en: "Pro Gyoseishoshi Gate",
      id: "Gerbang Pro Gyoseishoshi",
    },
    proPortal: {
      ja: "SSW Compass Pro 管理画面",
      en: "SSW Compass Pro Console",
      id: "Konsol SSW Compass Pro",
    },
  },
} as const;

/**
 * Build A2UI v1.0 EmbeddedResource for `validate_zairyu_compatibility` (`workflow: "validate"`).
 */
export function buildValidateCompatibilityA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("validate_");
  const disclaimer = resolveDisclaimer(output, lang);

  const rawCompat = nonEmptyOrFallback(output["compatibility"], "WARNING").toUpperCase();
  const compatibility: "OK" | "WARNING" | "ILLEGAL" =
    rawCompat === "OK" || rawCompat === "ILLEGAL" ? rawCompat : "WARNING";

  const statusIcon: BasicIconName =
    compatibility === "OK" ? "check" : compatibility === "ILLEGAL" ? "error" : "warning";
  const statusLabel =
    compatibility === "OK"
      ? t(LABELS.validate.statusOk, uiLang)
      : compatibility === "ILLEGAL"
        ? t(LABELS.validate.statusIllegal, uiLang)
        : t(LABELS.validate.statusWarning, uiLang);

  const recommendedAction = nonEmptyOrFallback(output["recommended_action"], "-");
  const escalate = asBoolean(output["escalate_to_professional"], compatibility !== "OK");

  const legalBasis = asArray(output["legal_basis"])
    .map((item) => nonEmptyOrNull(item))
    .filter((item): item is string => item !== null)
    .map((citation) => ({ citation }));

  const dataModel = {
    validation: {
      compatibility,
      status_icon: statusIcon,
      status_label: statusLabel,
      recommended_action: recommendedAction,
      escalate_to_professional: escalate,
      escalation_notice: escalate ? t(LABELS.validate.escalateNotice, uiLang) : "",
    },
    legal_basis: legalBasis,
    meta: {
      disclaimer,
    },
  };

  const mainChildren: string[] = ["header_row", "status_card", "legal_basis_heading"];
  const components: A2uiComponent[] = [
    {
      id: "root",
      component: "Card",
      child: "main_column",
    },
    {
      id: "header_row",
      component: "Row",
      align: "center",
      children: ["header_icon", "header_title"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: { "@path": "/validation/status_icon" },
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.validate.title, uiLang),
      weight: 1,
    },
    {
      id: "status_card",
      component: "Card",
      child: "status_card_col",
    },
    {
      id: "status_card_col",
      component: "Column",
      children: escalate
        ? ["status_label_text", "recommended_action_text", "escalation_row"]
        : ["status_label_text", "recommended_action_text"],
    },
    {
      id: "status_label_text",
      component: "Text",
      text: { "@path": "/validation/status_label" },
    },
    {
      id: "recommended_action_text",
      component: "Text",
      text: { "@path": "/validation/recommended_action" },
    },
    {
      id: "legal_basis_heading",
      component: "Text",
      text: t(LABELS.validate.legalBasisHeading, uiLang),
      variant: "caption",
    },
  ];

  if (escalate) {
    components.push(
      {
        id: "escalation_row",
        component: "Row",
        align: "center",
        children: ["escalation_icon", "escalation_text"],
      },
      {
        id: "escalation_icon",
        component: "Icon",
        name: "warning",
      },
      {
        id: "escalation_text",
        component: "Text",
        text: { "@path": "/validation/escalation_notice" },
        variant: "caption",
        weight: 1,
      },
    );
  }

  if (legalBasis.length > 0) {
    mainChildren.push("legal_basis_list");
    components.push(
      {
        id: "legal_basis_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "legal_basis_item",
          path: "/legal_basis",
        },
      },
      {
        id: "legal_basis_item",
        component: "Text",
        text: {
          "@call": "formatString",
          args: { value: "- ${citation}" },
        },
      },
    );
  } else {
    mainChildren.push("legal_basis_empty");
    components.push({
      id: "legal_basis_empty",
      component: "Text",
      text: t(LABELS.validate.emptyBasis, uiLang),
      variant: "caption",
    });
  }

  const links: VerifiedLink[] = [
    { label: t(LABELS.validate.isaPortal, uiLang), url: ISA_PORTAL_URL },
  ];
  if (escalate) {
    links.push({ label: t(LABELS.validate.proConsult, uiLang), url: PRO_UPGRADE_URL });
  }
  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links,
    sectionTitle: t(LABELS.validate.officialLinks, uiLang),
    idPrefix: "validate_official",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("validate", surfaceId, messages);
}

/**
 * Build A2UI v1.0 EmbeddedResource for `list_law_updates` (`workflow: "law-updates"`).
 */
export function buildLawUpdatesA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("law_updates_");
  const disclaimer = resolveDisclaimer(output, lang);
  const asOf = nonEmptyOrFallback(output["asOf"], "N/A");
  const datasetReviewedDate = nonEmptyOrFallback(output["datasetReviewedDate"], "N/A");

  const linkCandidates: VerifiedLink[] = [];
  const seenUrls = new Set<string>();

  const updates = asArray(output["updates"]).map((entry, idx) => {
    const rec = asRecord(entry) ?? {};
    const updateRef = nonEmptyOrFallback(rec["id"], `update_${idx + 1}`);
    const title =
      nonEmptyOrNull(rec[`title_${uiLang}`]) ??
      nonEmptyOrNull(rec["title_en"]) ??
      nonEmptyOrNull(rec["title_ja"]) ??
      updateRef;
    const summary =
      nonEmptyOrNull(rec[`summary_${uiLang}`]) ??
      nonEmptyOrNull(rec["summary_en"]) ??
      nonEmptyOrNull(rec["summary_ja"]) ??
      "-";
    const effectiveDate = nonEmptyOrFallback(rec["effective_date"], "TBD");
    const severity = nonEmptyOrFallback(rec["impact_severity"], "info");
    const category = nonEmptyOrFallback(rec["category"], "operational_guidance");
    const status = nonEmptyOrFallback(rec["status"], "active");

    for (const rawUrl of asArray(rec["source_urls"])) {
      const urlStr = nonEmptyOrNull(rawUrl);
      if (urlStr !== null && isAllowedA2uiOpenUrl(urlStr) && !seenUrls.has(urlStr)) {
        seenUrls.add(urlStr);
        linkCandidates.push({ label: title, url: urlStr });
      }
    }

    return {
      update_ref: updateRef,
      title,
      summary,
      meta_line: `${effectiveDate} | ${category} | ${severity} | ${status}`,
    };
  });

  if (!seenUrls.has(ISA_PORTAL_URL)) {
    linkCandidates.push({ label: t(LABELS.validate.isaPortal, uiLang), url: ISA_PORTAL_URL });
  }

  const dataModel = {
    filter: {
      affecting_role: ["all"],
    },
    updates,
    meta: {
      disclaimer,
      as_of: asOf,
      dataset_reviewed_date: datasetReviewedDate,
      reviewed_line:
        uiLang === "ja"
          ? `一次ソース確認日: ${datasetReviewedDate}`
          : uiLang === "id"
            ? `Ditinjau sumber resmi: ${datasetReviewedDate}`
            : `Reviewed against primary sources: ${datasetReviewedDate}`,
    },
  };

  const mainChildren: string[] = [
    "header_row",
    "reviewed_date_text",
    "role_filter_picker",
    "reload_updates_btn",
  ];
  const components: A2uiComponent[] = [
    {
      id: "root",
      component: "Card",
      child: "main_column",
    },
    {
      id: "header_row",
      component: "Row",
      align: "center",
      children: ["header_icon", "header_title"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: "notifications",
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.lawUpdates.title, uiLang),
      weight: 1,
    },
    {
      id: "reviewed_date_text",
      component: "Text",
      text: { "@path": "/meta/reviewed_line" },
      variant: "caption",
    },
    {
      id: "role_filter_picker",
      component: "ChoicePicker",
      label: t(LABELS.lawUpdates.filterLabel, uiLang),
      variant: "mutuallyExclusive",
      displayStyle: "chips",
      value: { "@path": "/filter/affecting_role" },
      options: [
        { label: t(LABELS.lawUpdates.roleAll, uiLang), value: "all" },
        { label: t(LABELS.lawUpdates.roleHost, uiLang), value: "host_company_hr" },
        { label: t(LABELS.lawUpdates.roleDispatch, uiLang), value: "dispatch_company" },
        { label: t(LABELS.lawUpdates.roleSupport, uiLang), value: "support_org" },
      ],
    },
    {
      id: "reload_updates_btn",
      component: "Button",
      child: "reload_updates_btn_text",
      variant: "default",
      action: {
        event: {
          name: "list_law_updates",
          context: {
            affecting_role: { "@path": "/filter/affecting_role" },
          },
        },
      },
    },
    {
      id: "reload_updates_btn_text",
      component: "Text",
      text: t(LABELS.lawUpdates.refreshBtn, uiLang),
    },
  ];

  if (updates.length > 0) {
    mainChildren.push("updates_list");
    components.push(
      {
        id: "updates_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "update_card",
          path: "/updates",
        },
      },
      {
        id: "update_card",
        component: "Card",
        child: "update_card_col",
      },
      {
        id: "update_card_col",
        component: "Column",
        children: ["update_title_text", "update_meta_text", "update_summary_text"],
      },
      {
        id: "update_title_text",
        component: "Text",
        text: { "@path": "title" },
      },
      {
        id: "update_meta_text",
        component: "Text",
        text: { "@path": "meta_line" },
        variant: "caption",
      },
      {
        id: "update_summary_text",
        component: "Text",
        text: { "@path": "summary" },
      },
    );
  } else {
    mainChildren.push("updates_empty_text");
    components.push({
      id: "updates_empty_text",
      component: "Text",
      text: t(LABELS.lawUpdates.emptyUpdates, uiLang),
      variant: "caption",
    });
  }

  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: linkCandidates,
    sectionTitle: t(LABELS.lawUpdates.officialLinks, uiLang),
    idPrefix: "law_updates_official",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("law-updates", surfaceId, messages);
}

/**
 * Build A2UI v1.0 EmbeddedResource for `prepare_document_package` / `get_package_status` (`workflow: "package"`).
 */
export function buildDocumentPackageA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("pkg_");
  const disclaimer = resolveDisclaimer(output, lang);

  const found = typeof output["found"] === "boolean" ? output["found"] : true;
  const rawStatus = nonEmptyOrFallback(output["status"], found ? "queued" : "not_found");
  const taskRef = nonEmptyOrFallback(output["task_id"], "N/A");

  const resultRec = asRecord(output["result"]);
  const expiresAt = resultRec !== null ? nonEmptyOrNull(resultRec["expires_at"]) : null;
  const isExpired = resultRec !== null ? asBoolean(resultRec["expired"], false) : false;
  const hasArtifactReady =
    resultRec !== null && nonEmptyOrNull(resultRec["signed_url"]) !== null && !isExpired;

  let statusIcon: BasicIconName = "event";
  let statusLabel = t(LABELS.pkg.statusQueued, uiLang);
  if (!found || rawStatus === "not_found") {
    statusIcon = "info";
    statusLabel = t(LABELS.pkg.statusNotFound, uiLang);
  } else if (rawStatus === "completed") {
    statusIcon = "check";
    statusLabel = t(LABELS.pkg.statusCompleted, uiLang);
  } else if (rawStatus === "failed" || rawStatus === "cancelled") {
    statusIcon = "error";
    statusLabel = t(LABELS.pkg.statusFailed, uiLang);
  } else if (rawStatus === "running") {
    statusIcon = "refresh";
    statusLabel = t(LABELS.pkg.statusRunning, uiLang);
  }

  const expiryLine =
    expiresAt !== null
      ? uiLang === "ja"
        ? `署名URL有効期限: ${expiresAt}${isExpired ? " (期限切れ)" : ""}`
        : uiLang === "id"
          ? `Kedaluwarsa URL bertanda tangan: ${expiresAt}${isExpired ? " (kedaluwarsa)" : ""}`
          : `Signed URL expires at: ${expiresAt}${isExpired ? " (expired)" : ""}`
      : hasArtifactReady
        ? uiLang === "ja"
          ? "ダウンロード用パッケージの準備が完了しています。"
          : uiLang === "id"
            ? "Paket unduhan siap."
            : "Download package is ready."
        : uiLang === "ja"
          ? "署名URLはまだ発行されていません。"
          : uiLang === "id"
            ? "URL bertanda tangan belum tersedia."
            : "Signed URL is not issued yet.";

  const dataModel = {
    pkg: {
      found,
      status: rawStatus,
      status_icon: statusIcon,
      status_label: statusLabel,
      task_ref: taskRef,
      task_line: `task_id: ${taskRef}`,
      expiry_line: expiryLine,
      artifact_ready: hasArtifactReady,
    },
    meta: {
      disclaimer,
    },
  };

  const mainChildren: string[] = [
    "header_row",
    "package_card",
    "refresh_pkg_btn",
  ];
  const components: A2uiComponent[] = [
    {
      id: "root",
      component: "Card",
      child: "main_column",
    },
    {
      id: "header_row",
      component: "Row",
      align: "center",
      children: ["header_icon", "header_title"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: { "@path": "/pkg/status_icon" },
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.pkg.title, uiLang),
      weight: 1,
    },
    {
      id: "package_card",
      component: "Card",
      child: "package_card_col",
    },
    {
      id: "package_card_col",
      component: "Column",
      children: ["pkg_status_text", "pkg_task_text", "pkg_expiry_text"],
    },
    {
      id: "pkg_status_text",
      component: "Text",
      text: { "@path": "/pkg/status_label" },
    },
    {
      id: "pkg_task_text",
      component: "Text",
      text: { "@path": "/pkg/task_line" },
      variant: "caption",
    },
    {
      id: "pkg_expiry_text",
      component: "Text",
      text: { "@path": "/pkg/expiry_line" },
      variant: "caption",
    },
    {
      id: "refresh_pkg_btn",
      component: "Button",
      child: "refresh_pkg_btn_text",
      variant: "primary",
      action: {
        event: {
          name: "get_package_status",
          context: {
            task_ref: { "@path": "/pkg/task_ref" },
          },
        },
      },
    },
    {
      id: "refresh_pkg_btn_text",
      component: "Text",
      text: t(LABELS.pkg.refreshBtn, uiLang),
    },
  ];

  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: [{ label: t(LABELS.pkg.proPortal, uiLang), url: PRO_UPGRADE_URL }],
    sectionTitle: t(LABELS.pkg.proLinksTitle, uiLang),
    idPrefix: "pkg_pro",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("package", surfaceId, messages);
}

/**
 * Build A2UI v1.0 EmbeddedResource for `submit_gyoseishoshi_approval` (`workflow: "approval"`).
 *
 * Response minimization: maps `audit_event_recorded` -> `worm_recorded_flag` in `dataModel`
 * so forbidden internal-ID tokens (`audit_event`, `row_id`, etc.) never appear in A2UI JSON.
 */
export function buildGyoseishoshiApprovalA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("approval_");
  const disclaimer = resolveDisclaimer(output, lang);

  const approved = asBoolean(output["approved"], false);
  const rawStatus = nonEmptyOrFallback(
    output["status"],
    approved ? "approved" : "input_required",
  );
  const caseRef = nonEmptyOrFallback(output["case_id"], "N/A");
  const draftDocRef = nonEmptyOrFallback(output["draft_document_id"], "N/A");
  const method = nonEmptyOrFallback(output["approval_method"], "checkbox_only");
  const approverNumber = nonEmptyOrFallback(output["approver_gyoseishoshi_number"], "N/A");
  const requestState = nonEmptyOrNull(output["requestState"]);
  const reason = nonEmptyOrNull(output["reason"]);
  const wormRecordedFlag = asBoolean(
    output["worm_recorded_flag"] ?? output["audit_event_recorded"],
    false,
  );

  const statusIcon: BasicIconName = approved
    ? "check"
    : rawStatus === "input_required"
      ? "lock"
      : "warning";

  const statusLabel = approved
    ? t(LABELS.approval.statusApproved, uiLang)
    : rawStatus === "input_required"
      ? t(LABELS.approval.statusInputRequired, uiLang)
      : t(LABELS.approval.statusPending, uiLang);

  const wormStatusLabel = wormRecordedFlag
    ? t(LABELS.approval.wormRecordedYes, uiLang)
    : t(LABELS.approval.wormRecordedNo, uiLang);

  const dataModel = {
    approval: {
      approved,
      status: rawStatus,
      status_icon: statusIcon,
      status_label: statusLabel,
      case_ref: caseRef,
      draft_document_ref: draftDocRef,
      case_line: `case_id: ${caseRef} | doc: ${draftDocRef}`,
      method_line: `method: ${method} | reg: ${approverNumber}`,
      request_state: requestState ?? "",
      reason_line: reason ?? "",
      worm_recorded_flag: wormRecordedFlag,
      worm_status_label: wormStatusLabel,
    },
    review: {
      confirmed: approved,
      decision: [approved ? "approve" : "approve"],
    },
    meta: {
      disclaimer,
    },
  };

  const cardChildren: string[] = [
    "approval_status_text",
    "approval_case_text",
    "approval_method_text",
    "approval_worm_text",
  ];
  const components: A2uiComponent[] = [
    {
      id: "root",
      component: "Card",
      child: "main_column",
    },
    {
      id: "header_row",
      component: "Row",
      align: "center",
      children: ["header_icon", "header_title"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: { "@path": "/approval/status_icon" },
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.approval.title, uiLang),
      weight: 1,
    },
    {
      id: "approval_status_text",
      component: "Text",
      text: { "@path": "/approval/status_label" },
    },
    {
      id: "approval_case_text",
      component: "Text",
      text: { "@path": "/approval/case_line" },
      variant: "caption",
    },
    {
      id: "approval_method_text",
      component: "Text",
      text: { "@path": "/approval/method_line" },
      variant: "caption",
    },
    {
      id: "approval_worm_text",
      component: "Text",
      text: { "@path": "/approval/worm_status_label" },
      variant: "caption",
    },
  ];

  if (reason !== null) {
    cardChildren.push("approval_reason_text");
    components.push({
      id: "approval_reason_text",
      component: "Text",
      text: { "@path": "/approval/reason_line" },
    });
  }

  components.push({
    id: "approval_card",
    component: "Card",
    child: "approval_card_col",
  });
  components.push({
    id: "approval_card_col",
    component: "Column",
    children: cardChildren,
  });

  const mainChildren: string[] = [
    "header_row",
    "approval_card",
    "confirm_review_checkbox",
    "decision_picker",
    "submit_decision_btn",
  ];

  components.push(
    {
      id: "confirm_review_checkbox",
      component: "CheckBox",
      label: t(LABELS.approval.confirmLabel, uiLang),
      value: { "@path": "/review/confirmed" },
    },
    {
      id: "decision_picker",
      component: "ChoicePicker",
      label: t(LABELS.approval.decisionLabel, uiLang),
      variant: "mutuallyExclusive",
      displayStyle: "chips",
      value: { "@path": "/review/decision" },
      options: [
        { label: t(LABELS.approval.optApprove, uiLang), value: "approve" },
        { label: t(LABELS.approval.optEdit, uiLang), value: "edit" },
        { label: t(LABELS.approval.optReject, uiLang), value: "reject" },
      ],
    },
    {
      id: "submit_decision_btn",
      component: "Button",
      child: "submit_decision_btn_text",
      variant: "primary",
      action: {
        event: {
          name: "submit_gyoseishoshi_approval",
          context: {
            case_ref: { "@path": "/approval/case_ref" },
            draft_document_ref: { "@path": "/approval/draft_document_ref" },
            request_state: { "@path": "/approval/request_state" },
            decision: { "@path": "/review/decision" },
          },
        },
      },
    },
    {
      id: "submit_decision_btn_text",
      component: "Text",
      text: t(LABELS.approval.submitBtn, uiLang),
    },
  );

  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: [{ label: t(LABELS.approval.proPortal, uiLang), url: PRO_UPGRADE_URL }],
    sectionTitle: t(LABELS.approval.proLinksTitle, uiLang),
    idPrefix: "approval_pro",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("approval", surfaceId, messages);
}
