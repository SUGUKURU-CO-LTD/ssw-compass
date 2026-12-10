import type { ListVisaDocumentsOutput, UILanguage } from "@ssw/shared-types";

export type ChecklistDocumentItem = ListVisaDocumentsOutput["documents"][number];
export type DocumentActor = "applicant" | "employer" | "joint_native" | "external_gov";
export type DocumentStage =
  | "gatekeeper"
  | "long_lead"
  | "forms_signing"
  | "application_core"
  | "omittable";
export type ChecklistViewLens = "stage" | "actor" | "table";
export type ActorFilter = "all" | DocumentActor | "omittable";

export interface EnrichedDocument {
  readonly doc: ChecklistDocumentItem;
  readonly actor: DocumentActor;
  readonly stage: DocumentStage;
  readonly isGatekeeperNotice: boolean;
}

export interface DocumentGroupSection {
  readonly key: string;
  readonly items: readonly EnrichedDocument[];
}

export interface QuickFollowupPrompt {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
}

const GATEKEEPER_RE = /(_notice|_restriction|test_certificate|jlpt|ssw2_skill)/i;
const EXTERNAL_NOTICE_RE = /(quota_restriction|dispatch_prohibited|not_available|home_visit)/i;
const LONG_LEAD_RE =
  /(council|coexistence|medical|tax|nhi_pension|mlit_acceptance|certified_shop|home_visit|license_and_training)/i;

function inferFallbackActor(doc: ChecklistDocumentItem): DocumentActor {
  if (doc.group === "table2" || doc.description.includes("【受入企業")) {
    return "employer";
  }
  if (doc.group === "table3") {
    return "external_gov";
  }
  return "applicant";
}

/**
 * Derive deterministic actor (who prepares/signs) and preparation stage (when to start)
 * from an existing `DocumentEntry` without mutating any MCP output schema.
 */
export function classifyDocumentMeta(doc: ChecklistDocumentItem): EnrichedDocument {
  if (doc.status === "omitted_due_to_category" || doc.group === "omission") {
    return {
      doc,
      actor: inferFallbackActor(doc),
      stage: "omittable",
      isGatekeeperNotice: false,
    };
  }
  if (GATEKEEPER_RE.test(doc.id)) {
    return {
      doc,
      actor: EXTERNAL_NOTICE_RE.test(doc.id) ? "external_gov" : "applicant",
      stage: "gatekeeper",
      isGatekeeperNotice: true,
    };
  }
  if (LONG_LEAD_RE.test(doc.id)) {
    return {
      doc,
      actor: "external_gov",
      stage: "long_lead",
      isGatekeeperNotice: false,
    };
  }
  if (doc.applicantUnderstandingRequired === true) {
    return {
      doc,
      actor: "joint_native",
      stage: "forms_signing",
      isGatekeeperNotice: false,
    };
  }
  if (doc.group === "table2" || doc.description.includes("【受入企業")) {
    return {
      doc,
      actor: "employer",
      stage: "application_core",
      isGatekeeperNotice: false,
    };
  }
  if (doc.group === "table3") {
    return {
      doc,
      actor: "external_gov",
      stage: "long_lead",
      isGatekeeperNotice: false,
    };
  }
  return {
    doc,
    actor: "applicant",
    stage: "application_core",
    isGatekeeperNotice: false,
  };
}

/**
 * Extract up to `maxItems` highest-priority bottlenecks (`gatekeeper` first, then `long_lead`)
 * to display in the top Layer-1 callout before the detailed checklist.
 */
export function extractTopPriorities(
  enriched: readonly EnrichedDocument[],
  maxItems = 3,
): readonly EnrichedDocument[] {
  if (maxItems <= 0) return [];
  const gatekeepers = enriched.filter((item) => item.stage === "gatekeeper");
  const longLead = enriched.filter((item) => item.stage === "long_lead");
  return [...gatekeepers, ...longLead].slice(0, maxItems);
}

const STAGE_ORDER: readonly DocumentStage[] = [
  "gatekeeper",
  "long_lead",
  "forms_signing",
  "application_core",
  "omittable",
];

const ACTOR_GROUP_ORDER = [
  "applicant",
  "joint_native",
  "employer",
  "external_gov",
  "omittable",
] as const;

const TABLE_GROUP_ORDER = ["table1", "table2", "table3", "reference_form", "omission"] as const;

function matchesActorFilter(item: EnrichedDocument, actorFilter: ActorFilter): boolean {
  if (actorFilter === "all") return true;
  if (actorFilter === "omittable") return item.stage === "omittable";
  if (item.stage === "omittable") return false;
  return item.actor === actorFilter;
}

/**
 * Filter and group enriched documents according to the selected lens (`stage` | `actor` | `table`),
 * actor filter pill, and `onlyUnchecked` toggle.
 */
export function groupEnrichedDocuments(
  enriched: readonly EnrichedDocument[],
  lens: ChecklistViewLens,
  actorFilter: ActorFilter,
  checkedIds: ReadonlySet<string>,
  onlyUnchecked: boolean,
): readonly DocumentGroupSection[] {
  const filtered = enriched.filter((item) => {
    if (!matchesActorFilter(item, actorFilter)) return false;
    if (onlyUnchecked && checkedIds.has(item.doc.id)) return false;
    return true;
  });

  if (lens === "stage") {
    return STAGE_ORDER.map((key) => ({
      key,
      items: filtered.filter((item) => item.stage === key),
    })).filter((section) => section.items.length > 0);
  }

  if (lens === "actor") {
    return ACTOR_GROUP_ORDER.map((key) => ({
      key,
      items: filtered.filter((item) =>
        key === "omittable"
          ? item.stage === "omittable"
          : item.stage !== "omittable" && item.actor === key,
      ),
    })).filter((section) => section.items.length > 0);
  }

  return TABLE_GROUP_ORDER.map((key) => ({
    key,
    items: filtered.filter((item) => (item.doc.group ?? "table1") === key),
  })).filter((section) => section.items.length > 0);
}

/**
 * Build 2-3 deterministic, trilingual one-tap AI follow-up prompts reflecting the user's
 * current checklist progress without including any personal identifiers.
 */
export function buildQuickFollowupPrompts(
  enriched: readonly EnrichedDocument[],
  checkedIds: ReadonlySet<string>,
  lang: UILanguage,
): readonly QuickFollowupPrompt[] {
  const active = enriched.filter((item) => item.stage !== "omittable");
  const uncheckedActive = active.filter((item) => !checkedIds.has(item.doc.id));
  const hasLongLeadOrGatekeeper = uncheckedActive.some(
    (item) => item.stage === "gatekeeper" || item.stage === "long_lead",
  );
  const uncheckedJointNative = uncheckedActive.filter((item) => item.actor === "joint_native");
  const hasOmittable = enriched.some((item) => item.stage === "omittable");
  const uncheckedCount = uncheckedActive.length;

  if (lang === "en") {
    const prompts: QuickFollowupPrompt[] = [];
    if (hasLongLeadOrGatekeeper) {
      prompts.push({
        id: "schedule",
        label: "Build prep schedule",
        prompt:
          "Please propose a step-by-step preparation order and lead times for the pre-application checks, council membership, medical checkup, and tax/insurance certificates.",
      });
    }
    if (uncheckedCount > 0) {
      const sampleNames = uncheckedActive
        .slice(0, 4)
        .map((item) => item.doc.label.en)
        .join(", ");
      prompts.push({
        id: "remaining",
        label: `How to collect ${uncheckedCount} remaining`,
        prompt: `How should the applicant and employer obtain these ${uncheckedCount} remaining unchecked items (${sampleNames})?`,
      });
    }
    if (uncheckedJointNative.length > 0) {
      prompts.push({
        id: "native_sign",
        label: "Native-language signing steps",
        prompt:
          "Explain which documents require native-language explanation and signatures from both the employer and applicant, and which official multilingual templates to use.",
      });
    } else if (hasOmittable) {
      prompts.push({
        id: "omissions",
        label: "Check omission eligibility",
        prompt:
          "Explain the exact conditions under which the omission-candidate documents can be skipped (such as Table 2-1 eligibility or same-year repeat applications).",
      });
    }
    return prompts.slice(0, 3);
  }

  if (lang === "id") {
    const prompts: QuickFollowupPrompt[] = [];
    if (hasLongLeadOrGatekeeper) {
      prompts.push({
        id: "schedule",
        label: "Susun jadwal persiapan",
        prompt:
          "Tolong susun urutan persiapan dan perkiraan waktu untuk prasyarat ujian, keanggotaan asosiasi sektor, pemeriksaan kesehatan, dan surat pajak/asuransi.",
      });
    }
    if (uncheckedCount > 0) {
      const sampleNames = uncheckedActive
        .slice(0, 4)
        .map((item) => item.doc.label.id)
        .join(", ");
      prompts.push({
        id: "remaining",
        label: `Cara urus ${uncheckedCount} dokumen sisa`,
        prompt: `Bagaimana pemohon dan perusahaan menyiapkan ${uncheckedCount} dokumen yang belum dicentang (${sampleNames})?`,
      });
    }
    if (uncheckedJointNative.length > 0) {
      prompts.push({
        id: "native_sign",
        label: "Prosedur tanda tangan bahasa ibu",
        prompt:
          "Jelaskan dokumen mana saja yang perlu dijelaskan dalam bahasa ibu pemohon dan ditandatangani kedua pihak, beserta formulir multibahasanya.",
      });
    } else if (hasOmittable) {
      prompts.push({
        id: "omissions",
        label: "Cek syarat penghilangan dokumen",
        prompt:
          "Jelaskan syarat kapan kandidat dokumen dapat dihilangkan (misalnya perusahaan terbuka Tabel 2-1 atau permohonan ulang tahun fiskal sama).",
      });
    }
    return prompts.slice(0, 3);
  }

  const prompts: QuickFollowupPrompt[] = [];
  if (hasLongLeadOrGatekeeper) {
    prompts.push({
      id: "schedule",
      label: "先行手配の進め方を整理",
      prompt:
        "このチェックリストのうち、申請前に時間がかかる試験証明・特定技能協議会への入会・自治体への協力確認書・健診・納税証明の手配順序と目安日数を教えてください。",
    });
  }
  if (uncheckedCount > 0) {
    const sampleNames = uncheckedActive
      .slice(0, 4)
      .map((item) => item.doc.label.ja)
      .join("、");
    prompts.push({
      id: "remaining",
      label: `未確認の残り${uncheckedCount}件の集め方`,
      prompt: `まだチェックしていない残り${uncheckedCount}件の書類（${sampleNames} など）について、誰がどこから取得・作成すればよいか簡潔に教えてください。`,
    });
  }
  if (uncheckedJointNative.length > 0) {
    prompts.push({
      id: "native_sign",
      label: "母国語確認・署名書類の注意点",
      prompt:
        "申請人本人の母国語での説明と双方署名が必要な契約書・雇用条件書・支援計画書について、多言語参考様式の使い方と注意点を教えてください。",
    });
  } else if (hasOmittable) {
    prompts.push({
      id: "omissions",
      label: "省略できる条件を詳しく確認",
      prompt:
        "省略候補になっている書類について、実際に省略できる具体的な要件（第2表の1該当や同年度2人目以降、オンライン申請の要否など）を確認したいです。",
    });
  }
  return prompts.slice(0, 3);
}
