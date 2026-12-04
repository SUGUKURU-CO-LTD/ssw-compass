import {
  ISA_PORTAL_URL,
  type VerifiedLink,
  appendDisclaimerCard,
  appendVerifiedOpenUrlSection,
  asArray,
  asBoolean,
  asFiniteNumber,
  asRecord,
  buildSurfaceMessages,
  isAllowedA2uiOpenUrl,
  nonEmptyOrFallback,
  nonEmptyOrNull,
  pickLocalizedField,
  resolveDisclaimer,
  resolveUiLang,
  t,
} from "./shared-helpers.js";
import {
  type A2uiComponent,
  type A2uiEmbeddedResource,
  generateSurfaceId,
} from "./types.js";
import { buildA2uiEmbeddedResource } from "./validator.js";

const LABELS = {
  search: {
    title: {
      ja: "## 特定技能 一次情報検索結果",
      en: "## SSW Primary Source Search Results",
      id: "## Hasil Pencarian Sumber Resmi SSW",
    },
    empty: {
      ja: "一致する一次情報が見つかりませんでした。条件を変更して再検索してください。",
      en: "No matching primary sources were found. Adjust your query and try again.",
      id: "Tidak ditemukan sumber resmi yang cocok. Ubah parameter dan coba lagi.",
    },
    officialLinks: {
      ja: "一次情報リンク (政府公式サイト)",
      en: "Primary Official Links (*.go.jp)",
      id: "Tautan Sumber Resmi (*.go.jp)",
    },
    isaPortal: {
      ja: "出入国在留管理庁ポータルを開く",
      en: "Open ISA Official Portal",
      id: "Buka Portal Resmi ISA",
    },
    classifyCta: {
      ja: "この条件で手続区分を判定",
      en: "Classify Procedure",
      id: "Klasifikasikan Prosedur",
    },
    untitled: {
      ja: "公的資料",
      en: "Official Document",
      id: "Dokumen Resmi",
    },
  },
  classify: {
    title: {
      ja: "## 在留手続区分 判定結果",
      en: "## Visa Procedure Classification",
      id: "## Klasifikasi Prosedur Visa",
    },
    tabSteps: {
      ja: "次のステップ",
      en: "Next Steps",
      id: "Langkah Berikutnya",
    },
    tabAssumptions: {
      ja: "前提条件・様式区分",
      en: "Assumptions & Forms",
      id: "Asumsi & Formulir",
    },
    emptySteps: {
      ja: "次のステップ情報はありません。",
      en: "No next steps provided.",
      id: "Tidak ada langkah lanjutan.",
    },
    emptyAssumptions: {
      ja: "前提条件は指定されていません。",
      en: "No assumptions recorded.",
      id: "Tidak ada asumsi tercatat.",
    },
    viewDocsBtn: {
      ja: "必要書類チェックリストを表示",
      en: "View Required Documents",
      id: "Lihat Daftar Dokumen",
    },
    officialLinks: {
      ja: "根拠資料 (政府公式サイト)",
      en: "Primary References (*.go.jp)",
      id: "Referensi Resmi (*.go.jp)",
    },
    unknownProcedure: {
      ja: "判定結果未定",
      en: "Procedure Unspecified",
      id: "Prosedur Belum Ditentukan",
    },
  },
  timeline: {
    title: {
      ja: "## 法定期限タイムライン",
      en: "## Statutory Deadline Timeline",
      id: "## Linimasa Tenggat Hukum",
    },
    refDateLabel: {
      ja: "基準日 (タイムライン再計算用)",
      en: "Reference Date (Recalculate)",
      id: "Tanggal Referensi (Hitung Ulang)",
    },
    recalcBtn: {
      ja: "期限を再計算",
      en: "Recalculate Timeline",
      id: "Hitung Ulang Linimasa",
    },
    emptyDeadlines: {
      ja: "表示可能な期限項目はありません。",
      en: "No statutory deadlines found.",
      id: "Tidak ada tenggat hukum yang ditemukan.",
    },
    casesHeading: {
      ja: "ケース別残日数サマリー",
      en: "Monitored Cases Summary",
      id: "Ringkasan Kasus Terpantau",
    },
    officialLinks: {
      ja: "関連様式・根拠資料 (政府公式サイト)",
      en: "Related Forms & References (*.go.jp)",
      id: "Formulir & Referensi Terkait (*.go.jp)",
    },
  },
  checklist: {
    title: {
      ja: "## 必要書類チェックリスト",
      en: "## Required Visa Documents Checklist",
      id: "## Daftar Periksa Dokumen Visa",
    },
    filterLabel: {
      ja: "書類区分フィルタ",
      en: "Document Group Filter",
      id: "Filter Kelompok Dokumen",
    },
    emptyDocs: {
      ja: "該当する書類が見つかりませんでした。",
      en: "No matching documents found.",
      id: "Tidak ada dokumen yang cocok.",
    },
    officialLinks: {
      ja: "公式様式ダウンロード (*.go.jp)",
      en: "Official Form Downloads (*.go.jp)",
      id: "Unduh Formulir Resmi (*.go.jp)",
    },
    refreshBtn: {
      ja: "条件で書類リストを再取得",
      en: "Refresh Document List",
      id: "Muat Ulang Daftar Dokumen",
    },
    groupTable1: { ja: "第1表 (申請人)", en: "Table 1 (Applicant)", id: "Tabel 1 (Pemohon)" },
    groupTable2: { ja: "第2表 (受入機関)", en: "Table 2 (Organization)", id: "Tabel 2 (Organisasi)" },
    groupTable3: { ja: "第3表 (分野別)", en: "Table 3 (Sector)", id: "Tabel 3 (Sektor)" },
    groupRef: { ja: "参考様式", en: "Reference Forms", id: "Formulir Referensi" },
    groupOmission: { ja: "省略判定", en: "Omissions", id: "Pengecualian" },
  },
} as const;

function countSummaryText(
  count: number,
  jaFmt: (n: number) => string,
  enFmt: (n: number) => string,
  idFmt: (n: number) => string,
  lang: "ja" | "en" | "id",
): string {
  if (lang === "ja") return jaFmt(count);
  if (lang === "id") return idFmt(count);
  return enFmt(count);
}

function asOfLabel(asOf: string | null, lang: "ja" | "en" | "id"): string {
  const val = asOf ?? "N/A";
  if (lang === "ja") return `基準日: ${val}`;
  if (lang === "id") return `Per tanggal: ${val}`;
  return `As of: ${val}`;
}

function collectVerifiedLinks(
  candidates: Array<{ label: string; url: string | null }>,
): VerifiedLink[] {
  const seen = new Set<string>();
  const out: VerifiedLink[] = [];
  for (const item of candidates) {
    if (item.url !== null && isAllowedA2uiOpenUrl(item.url) && !seen.has(item.url)) {
      seen.add(item.url);
      out.push({ label: item.label, url: item.url });
    }
  }
  return out;
}

/**
 * Build A2UI v1.0 EmbeddedResource for `search_visa` (`workflow: "search"`).
 */
export function buildSearchVisaA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("search_");
  const disclaimer = resolveDisclaimer(output, lang);
  const asOf = nonEmptyOrNull(output["asOf"]);

  const rawResults = asArray(output["results"]);
  const linkCandidates: Array<{ label: string; url: string | null }> = [];
  const rows = rawResults.map((entry, index) => {
    const rec = asRecord(entry) ?? {};
    const title = nonEmptyOrFallback(rec["title"], t(LABELS.search.untitled, uiLang));
    const snippet = nonEmptyOrFallback(rec["snippet"], "-");
    const sourceDate = nonEmptyOrFallback(rec["sourceDate"], "N/A");
    const confNum = asFiniteNumber(rec["confidence"]);
    const confPct = confNum !== null ? `${Math.round(confNum * 100)}%` : "N/A";
    const sourceUrl = nonEmptyOrNull(rec["sourceUrl"]);
    if (sourceUrl !== null) {
      linkCandidates.push({ label: `${index + 1}. ${title}`, url: sourceUrl });
    }
    return {
      title,
      snippet,
      source_date_display: `${sourceDate} | ${confPct}`,
    };
  });

  const summaryText = countSummaryText(
    rows.length,
    (n) => `${n} 件の公的情報が見つかりました`,
    (n) => `Found ${n} primary source result(s)`,
    (n) => `Ditemukan ${n} hasil sumber resmi`,
    uiLang,
  );

  const dataModel = {
    summary: {
      count_text: summaryText,
      as_of_text: asOfLabel(asOf, uiLang),
    },
    results: rows,
    meta: {
      disclaimer,
      as_of: asOf ?? "N/A",
    },
  };

  const mainChildren: string[] = ["header_row", "summary_text"];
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
      justify: "spaceBetween",
      children: ["header_icon", "header_title", "header_as_of"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: "search",
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.search.title, uiLang),
      weight: 1,
    },
    {
      id: "header_as_of",
      component: "Text",
      text: { "@path": "/summary/as_of_text" },
      variant: "caption",
    },
    {
      id: "summary_text",
      component: "Text",
      text: { "@path": "/summary/count_text" },
      variant: "caption",
    },
  ];

  if (rows.length > 0) {
    mainChildren.push("results_list");
    components.push(
      {
        id: "results_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "result_item_card",
          path: "/results",
        },
      },
      {
        id: "result_item_card",
        component: "Card",
        child: "result_item_col",
      },
      {
        id: "result_item_col",
        component: "Column",
        children: [
          "result_item_header",
          "result_item_snippet",
          "result_item_classify_btn",
        ],
      },
      {
        id: "result_item_header",
        component: "Row",
        align: "center",
        justify: "spaceBetween",
        children: ["result_item_title", "result_item_meta"],
      },
      {
        id: "result_item_title",
        component: "Text",
        text: {
          "@call": "formatString",
          args: { value: "#${@index(offset: 1)} ${title}" },
        },
        weight: 1,
      },
      {
        id: "result_item_meta",
        component: "Text",
        text: { "@path": "source_date_display" },
        variant: "caption",
      },
      {
        id: "result_item_snippet",
        component: "Text",
        text: { "@path": "snippet" },
      },
      {
        id: "result_item_classify_btn",
        component: "Button",
        child: "result_item_classify_btn_text",
        variant: "default",
        action: {
          event: {
            name: "classify_procedure",
            context: {
              topic_title: { "@path": "title" },
            },
          },
        },
      },
      {
        id: "result_item_classify_btn_text",
        component: "Text",
        text: t(LABELS.search.classifyCta, uiLang),
      },
    );
  } else {
    mainChildren.push("empty_notice_row");
    components.push(
      {
        id: "empty_notice_row",
        component: "Row",
        align: "center",
        children: ["empty_notice_icon", "empty_notice_text"],
      },
      {
        id: "empty_notice_icon",
        component: "Icon",
        name: "info",
      },
      {
        id: "empty_notice_text",
        component: "Text",
        text: t(LABELS.search.empty, uiLang),
        weight: 1,
      },
    );
  }

  const verifiedLinks = collectVerifiedLinks([
    ...linkCandidates,
    { label: t(LABELS.search.isaPortal, uiLang), url: ISA_PORTAL_URL },
  ]);
  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: verifiedLinks,
    sectionTitle: t(LABELS.search.officialLinks, uiLang),
    idPrefix: "search_official",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("search", surfaceId, messages);
}

/**
 * Build A2UI v1.0 EmbeddedResource for `classify_procedure` (`workflow: "classify"`).
 */
export function buildClassifyProcedureA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("classify_");
  const disclaimer = resolveDisclaimer(output, lang);
  const asOf = nonEmptyOrNull(output["asOf"]);

  const procedureType = nonEmptyOrFallback(output["procedureType"], "not_applicable");
  const procedureLabel = pickLocalizedField(
    output["procedureLabel"],
    uiLang,
    t(LABELS.classify.unknownProcedure, uiLang),
  );
  const rationale = nonEmptyOrFallback(output["rationale"], "-");
  const confNum = asFiniteNumber(output["confidence"]);
  const confidenceDisplay =
    confNum !== null ? `${Math.round(confNum * 100)}%` : "N/A";

  const nextSteps = asArray(output["nextSteps"])
    .map((s) => nonEmptyOrNull(s))
    .filter((s): s is string => s !== null)
    .map((step) => ({ text: step }));

  const assumptions = asArray(output["assumptions"])
    .map((s) => nonEmptyOrNull(s))
    .filter((s): s is string => s !== null)
    .map((item) => ({ text: item }));

  const formBundle = asRecord(output["formBundle"]);
  const formBundleSummary =
    formBundle !== null
      ? `sswLevel=${nonEmptyOrFallback(formBundle["sswLevel"], "i")} | procedure=${nonEmptyOrFallback(formBundle["procedure"], procedureType)} | industry=${nonEmptyOrFallback(formBundle["industry"], "other")}`
      : null;

  const linkCandidates: Array<{ label: string; url: string | null }> = [];
  if (formBundle !== null) {
    const page = nonEmptyOrNull(formBundle["officialReferencePage"]);
    if (page !== null) {
      linkCandidates.push({ label: "ISA SSW Portal", url: page });
    }
  }
  for (const refItem of asArray(output["references"])) {
    const rec = asRecord(refItem);
    if (rec === null) continue;
    const refUrl = nonEmptyOrNull(rec["sourceUrl"]);
    const refTitle = nonEmptyOrFallback(rec["title"], "Official Reference");
    if (refUrl !== null) {
      linkCandidates.push({ label: refTitle, url: refUrl });
    }
  }
  linkCandidates.push({ label: t(LABELS.search.isaPortal, uiLang), url: ISA_PORTAL_URL });

  const dataModel = {
    classification: {
      procedure_type: procedureType,
      procedure_label: procedureLabel,
      rationale,
      confidence_display: confidenceDisplay,
      as_of_text: asOfLabel(asOf, uiLang),
      form_bundle_summary: formBundleSummary ?? "",
    },
    next_steps: nextSteps,
    assumptions,
    meta: {
      disclaimer,
      as_of: asOf ?? "N/A",
    },
  };

  const mainChildren: string[] = [
    "header_row",
    "procedure_card",
    "details_tabs",
    "actions_row",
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
      justify: "spaceBetween",
      children: ["header_icon", "header_title", "header_conf"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: "info",
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.classify.title, uiLang),
      weight: 1,
    },
    {
      id: "header_conf",
      component: "Text",
      text: { "@path": "/classification/confidence_display" },
      variant: "caption",
    },
    {
      id: "procedure_card",
      component: "Card",
      child: "procedure_col",
    },
    {
      id: "procedure_col",
      component: "Column",
      children: ["procedure_label_text", "procedure_code_text", "rationale_text"],
    },
    {
      id: "procedure_label_text",
      component: "Text",
      text: { "@path": "/classification/procedure_label" },
    },
    {
      id: "procedure_code_text",
      component: "Text",
      text: { "@path": "/classification/procedure_type" },
      variant: "caption",
    },
    {
      id: "rationale_text",
      component: "Text",
      text: { "@path": "/classification/rationale" },
    },
    {
      id: "details_tabs",
      component: "Tabs",
      tabs: [
        {
          title: t(LABELS.classify.tabSteps, uiLang),
          child: "next_steps_tab_col",
        },
        {
          title: t(LABELS.classify.tabAssumptions, uiLang),
          child: "assumptions_tab_col",
        },
      ],
    },
  ];

  if (nextSteps.length > 0) {
    components.push(
      {
        id: "next_steps_tab_col",
        component: "Column",
        children: ["next_steps_list"],
      },
      {
        id: "next_steps_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "next_step_item",
          path: "/next_steps",
        },
      },
      {
        id: "next_step_item",
        component: "Text",
        text: {
          "@call": "formatString",
          args: { value: "${@index(offset: 1)}. ${text}" },
        },
      },
    );
  } else {
    components.push(
      {
        id: "next_steps_tab_col",
        component: "Column",
        children: ["next_steps_empty"],
      },
      {
        id: "next_steps_empty",
        component: "Text",
        text: t(LABELS.classify.emptySteps, uiLang),
        variant: "caption",
      },
    );
  }

  const assumptionsChildren: string[] = [];
  if (assumptions.length > 0) {
    assumptionsChildren.push("assumptions_list");
    components.push(
      {
        id: "assumptions_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "assumption_item",
          path: "/assumptions",
        },
      },
      {
        id: "assumption_item",
        component: "Text",
        text: { "@path": "text" },
      },
    );
  } else {
    assumptionsChildren.push("assumptions_empty");
    components.push({
      id: "assumptions_empty",
      component: "Text",
      text: t(LABELS.classify.emptyAssumptions, uiLang),
      variant: "caption",
    });
  }
  if (formBundleSummary !== null) {
    assumptionsChildren.push("form_bundle_text");
    components.push({
      id: "form_bundle_text",
      component: "Text",
      text: { "@path": "/classification/form_bundle_summary" },
      variant: "caption",
    });
  }
  components.push({
    id: "assumptions_tab_col",
    component: "Column",
    children: assumptionsChildren,
  });

  components.push(
    {
      id: "actions_row",
      component: "Row",
      children: ["view_docs_btn"],
    },
    {
      id: "view_docs_btn",
      component: "Button",
      child: "view_docs_btn_text",
      variant: "primary",
      action: {
        event: {
          name: "list_visa_documents",
          context: {
            procedure_type: { "@path": "/classification/procedure_type" },
          },
        },
      },
    },
    {
      id: "view_docs_btn_text",
      component: "Text",
      text: t(LABELS.classify.viewDocsBtn, uiLang),
    },
  );

  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: collectVerifiedLinks(linkCandidates),
    sectionTitle: t(LABELS.classify.officialLinks, uiLang),
    idPrefix: "classify_official",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("classify", surfaceId, messages);
}

/**
 * Build A2UI v1.0 EmbeddedResource for `get_deadline_timeline` (`workflow: "timeline"`).
 */
export function buildDeadlineTimelineA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("timeline_");
  const disclaimer = resolveDisclaimer(output, lang);
  const asOf = nonEmptyOrNull(output["asOf"]);

  const rawDeadlines = asArray(output["deadlines"]);
  const linkCandidates: Array<{ label: string; url: string | null }> = [];

  const deadlines = rawDeadlines.map((entry) => {
    const rec = asRecord(entry) ?? {};
    const label = pickLocalizedField(rec["label"], uiLang, nonEmptyOrFallback(rec["kind"], "Milestone"));
    const relativeLabel = pickLocalizedField(rec["relativeLabel"], uiLang, "-");
    const description = nonEmptyOrFallback(rec["description"], "-");
    const dueBy = nonEmptyOrNull(rec["dueBy"]);
    const trustLevel = nonEmptyOrFallback(rec["trustLevel"], "primary_source");

    for (const form of asArray(rec["relatedForms"])) {
      const fRec = asRecord(form);
      if (fRec === null) continue;
      const fUrl = nonEmptyOrNull(fRec["sourceUrl"]);
      const fTitle = nonEmptyOrFallback(fRec["title"], "Official Form");
      if (fUrl !== null) {
        linkCandidates.push({ label: fTitle, url: fUrl });
      }
    }

    return {
      label,
      due_by_line: dueBy !== null ? `${dueBy} — ${relativeLabel}` : relativeLabel,
      description,
      trust_level_label: trustLevel,
    };
  });

  for (const refItem of asArray(output["references"])) {
    const rec = asRecord(refItem);
    if (rec === null) continue;
    const refUrl = nonEmptyOrNull(rec["sourceUrl"]);
    const refTitle = nonEmptyOrFallback(rec["title"], "Official Reference");
    if (refUrl !== null) {
      linkCandidates.push({ label: refTitle, url: refUrl });
    }
  }
  linkCandidates.push({ label: t(LABELS.search.isaPortal, uiLang), url: ISA_PORTAL_URL });

  const rawCases = asArray(output["computed_cases"] ?? output["cases"]);
  const cases = rawCases.map((c, idx) => {
    const rec = asRecord(c) ?? {};
    const caseRef = nonEmptyOrFallback(rec["case_id"] ?? rec["case_ref"], `case_${idx + 1}`);
    const expiryDate = nonEmptyOrFallback(rec["expiry_date"], "N/A");
    const statusLabel = nonEmptyOrFallback(rec["alert_level"] ?? rec["status"], "active");
    return {
      case_line: `${caseRef}: ${expiryDate} (${statusLabel})`,
    };
  });

  const initialDate =
    asOf !== null && /^\d{4}-\d{2}-\d{2}$/.test(asOf) ? asOf : "2026-12-04";

  const dataModel = {
    simulator: {
      reference_date: initialDate,
      as_of_text: asOfLabel(asOf, uiLang),
    },
    deadlines,
    cases,
    meta: {
      disclaimer,
      as_of: asOf ?? "N/A",
    },
  };

  const mainChildren: string[] = [
    "header_row",
    "simulator_row",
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
      justify: "spaceBetween",
      children: ["header_icon", "header_title", "header_as_of"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: "event",
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.timeline.title, uiLang),
      weight: 1,
    },
    {
      id: "header_as_of",
      component: "Text",
      text: { "@path": "/simulator/as_of_text" },
      variant: "caption",
    },
    {
      id: "simulator_row",
      component: "Row",
      align: "end",
      children: ["ref_date_input", "recalc_btn"],
    },
    {
      id: "ref_date_input",
      component: "DateTimeInput",
      label: t(LABELS.timeline.refDateLabel, uiLang),
      value: { "@path": "/simulator/reference_date" },
      enableDate: true,
      enableTime: false,
      weight: 1,
    },
    {
      id: "recalc_btn",
      component: "Button",
      child: "recalc_btn_text",
      variant: "primary",
      action: {
        event: {
          name: "get_deadline_timeline",
          context: {
            reference_date: { "@path": "/simulator/reference_date" },
          },
        },
      },
    },
    {
      id: "recalc_btn_text",
      component: "Text",
      text: t(LABELS.timeline.recalcBtn, uiLang),
    },
  ];

  if (deadlines.length > 0) {
    mainChildren.push("deadlines_list");
    components.push(
      {
        id: "deadlines_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "deadline_card",
          path: "/deadlines",
        },
      },
      {
        id: "deadline_card",
        component: "Card",
        child: "deadline_card_col",
      },
      {
        id: "deadline_card_col",
        component: "Column",
        children: ["deadline_title_row", "deadline_due_text", "deadline_desc_text"],
      },
      {
        id: "deadline_title_row",
        component: "Row",
        justify: "spaceBetween",
        align: "center",
        children: ["deadline_title_text", "deadline_trust_text"],
      },
      {
        id: "deadline_title_text",
        component: "Text",
        text: { "@path": "label" },
        weight: 1,
      },
      {
        id: "deadline_trust_text",
        component: "Text",
        text: { "@path": "trust_level_label" },
        variant: "caption",
      },
      {
        id: "deadline_due_text",
        component: "Text",
        text: { "@path": "due_by_line" },
        variant: "caption",
      },
      {
        id: "deadline_desc_text",
        component: "Text",
        text: { "@path": "description" },
      },
    );
  } else {
    mainChildren.push("deadlines_empty_text");
    components.push({
      id: "deadlines_empty_text",
      component: "Text",
      text: t(LABELS.timeline.emptyDeadlines, uiLang),
      variant: "caption",
    });
  }

  if (cases.length > 0) {
    mainChildren.push("cases_heading", "cases_list");
    components.push(
      {
        id: "cases_heading",
        component: "Text",
        text: t(LABELS.timeline.casesHeading, uiLang),
        variant: "caption",
      },
      {
        id: "cases_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "case_item_text",
          path: "/cases",
        },
      },
      {
        id: "case_item_text",
        component: "Text",
        text: { "@path": "case_line" },
      },
    );
  }

  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: collectVerifiedLinks(linkCandidates),
    sectionTitle: t(LABELS.timeline.officialLinks, uiLang),
    idPrefix: "timeline_official",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("timeline", surfaceId, messages);
}

/**
 * Build A2UI v1.0 EmbeddedResource for `list_visa_documents` (`workflow: "checklist"`).
 */
export function buildVisaDocumentsA2ui(
  output: Record<string, unknown>,
  lang?: string,
): A2uiEmbeddedResource {
  const uiLang = resolveUiLang(lang);
  const surfaceId = generateSurfaceId("checklist_");
  const disclaimer = resolveDisclaimer(output, lang);
  const asOf = nonEmptyOrNull(output["asOf"]);

  const rawDocs = asArray(output["documents"]);
  const linkCandidates: Array<{ label: string; url: string | null }> = [];
  const presentGroups = new Set<string>();

  const documents = rawDocs.map((entry, idx) => {
    const rec = asRecord(entry) ?? {};
    const docRef = nonEmptyOrFallback(rec["id"], `doc_${idx + 1}`);
    const label = pickLocalizedField(rec["label"], uiLang, docRef);
    const description = nonEmptyOrFallback(rec["description"], "-");
    const group = nonEmptyOrFallback(rec["group"], "table1");
    const status = nonEmptyOrFallback(rec["status"], "required");
    const category = nonEmptyOrFallback(rec["category"], "required");
    const ministry = nonEmptyOrNull(rec["ministry"]);
    presentGroups.add(group);

    const srcUrl = nonEmptyOrNull(rec["sourceUrl"]);
    if (srcUrl !== null) {
      linkCandidates.push({ label, url: srcUrl });
    }
    const multiUrl = nonEmptyOrNull(rec["multilingualSourceUrl"]);
    if (multiUrl !== null) {
      linkCandidates.push({ label: `${label} (Multilingual)`, url: multiUrl });
    }

    const metaParts = [group, category, status];
    if (ministry !== null) {
      metaParts.push(ministry);
    }

    return {
      doc_ref: docRef,
      label,
      description,
      meta_line: metaParts.join(" | "),
      checked: asBoolean(rec["checked"], false),
    };
  });

  linkCandidates.push({ label: t(LABELS.search.isaPortal, uiLang), url: ISA_PORTAL_URL });

  const selectedGroups =
    presentGroups.size > 0
      ? Array.from(presentGroups)
      : ["table1", "table2", "table3", "reference_form"];

  const summaryText = countSummaryText(
    documents.length,
    (n) => `対象書類: ${n} 件`,
    (n) => `Documents listed: ${n}`,
    (n) => `Jumlah dokumen: ${n}`,
    uiLang,
  );

  const dataModel = {
    summary: {
      count_text: summaryText,
      as_of_text: asOfLabel(asOf, uiLang),
    },
    filter: {
      selected_groups: selectedGroups,
    },
    documents,
    meta: {
      disclaimer,
      as_of: asOf ?? "N/A",
    },
  };

  const mainChildren: string[] = [
    "header_row",
    "summary_text",
    "group_filter_picker",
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
      justify: "spaceBetween",
      children: ["header_icon", "header_title", "header_as_of"],
    },
    {
      id: "header_icon",
      component: "Icon",
      name: "check",
    },
    {
      id: "header_title",
      component: "Text",
      text: t(LABELS.checklist.title, uiLang),
      weight: 1,
    },
    {
      id: "header_as_of",
      component: "Text",
      text: { "@path": "/summary/as_of_text" },
      variant: "caption",
    },
    {
      id: "summary_text",
      component: "Text",
      text: { "@path": "/summary/count_text" },
      variant: "caption",
    },
    {
      id: "group_filter_picker",
      component: "ChoicePicker",
      label: t(LABELS.checklist.filterLabel, uiLang),
      variant: "multipleSelection",
      displayStyle: "chips",
      value: { "@path": "/filter/selected_groups" },
      options: [
        { label: t(LABELS.checklist.groupTable1, uiLang), value: "table1" },
        { label: t(LABELS.checklist.groupTable2, uiLang), value: "table2" },
        { label: t(LABELS.checklist.groupTable3, uiLang), value: "table3" },
        { label: t(LABELS.checklist.groupRef, uiLang), value: "reference_form" },
        { label: t(LABELS.checklist.groupOmission, uiLang), value: "omission" },
      ],
    },
  ];

  if (documents.length > 0) {
    mainChildren.push("documents_list");
    components.push(
      {
        id: "documents_list",
        component: "List",
        direction: "vertical",
        children: {
          componentId: "doc_card",
          path: "/documents",
        },
      },
      {
        id: "doc_card",
        component: "Card",
        child: "doc_card_col",
      },
      {
        id: "doc_card_col",
        component: "Column",
        children: ["doc_checkbox", "doc_meta_text", "doc_desc_text"],
      },
      {
        id: "doc_checkbox",
        component: "CheckBox",
        label: { "@path": "label" },
        value: { "@path": "checked" },
      },
      {
        id: "doc_meta_text",
        component: "Text",
        text: { "@path": "meta_line" },
        variant: "caption",
      },
      {
        id: "doc_desc_text",
        component: "Text",
        text: { "@path": "description" },
      },
    );
  } else {
    mainChildren.push("empty_docs_text");
    components.push({
      id: "empty_docs_text",
      component: "Text",
      text: t(LABELS.checklist.emptyDocs, uiLang),
      variant: "caption",
    });
  }

  mainChildren.push("refresh_docs_btn");
  components.push(
    {
      id: "refresh_docs_btn",
      component: "Button",
      child: "refresh_docs_btn_text",
      variant: "default",
      action: {
        event: {
          name: "list_visa_documents",
          context: {
            selected_groups: { "@path": "/filter/selected_groups" },
          },
        },
      },
    },
    {
      id: "refresh_docs_btn_text",
      component: "Text",
      text: t(LABELS.checklist.refreshBtn, uiLang),
    },
  );

  appendVerifiedOpenUrlSection({
    mainChildren,
    components,
    links: collectVerifiedLinks(linkCandidates),
    sectionTitle: t(LABELS.checklist.officialLinks, uiLang),
    idPrefix: "checklist_official",
  });

  appendDisclaimerCard(mainChildren, components);

  components.push({
    id: "main_column",
    component: "Column",
    children: mainChildren,
  });

  const messages = buildSurfaceMessages(surfaceId, components, dataModel);
  return buildA2uiEmbeddedResource("checklist", surfaceId, messages);
}
