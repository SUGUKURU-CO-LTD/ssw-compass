import type { DocumentEntry } from "@ssw/shared-types";
import { describe, expect, it } from "vitest";
import {
  buildQuickFollowupPrompts,
  classifyDocumentMeta,
  extractTopPriorities,
  groupEnrichedDocuments,
} from "../src/checklist-grouping.js";

function makeDoc(overrides: Partial<DocumentEntry> & { id: string }): DocumentEntry {
  return {
    label: { ja: overrides.id, en: overrides.id, id: overrides.id },
    description: "test description",
    category: "required",
    status: "required",
    group: "table1",
    trustLevel: "primary_source",
    ...overrides,
  };
}

describe("checklist-grouping progressive disclosure helpers", () => {
  const sampleDocs: DocumentEntry[] = [
    makeDoc({
      id: "skill_test_certificate",
      label: {
        ja: "介護技能評価試験 合格証明書",
        en: "Care Skills Cert",
        id: "Sertifikat Keahlian",
      },
      status: "applicant_specific",
      group: "table1",
    }),
    makeDoc({
      id: "nursing_care_council_certificate",
      label: {
        ja: "介護分野特定技能協議会 構成員証明書",
        en: "Care Council Cert",
        id: "Sertifikat Dewan",
      },
      status: "sector_specific",
      group: "table3",
    }),
    makeDoc({
      id: "catalog:ref-local-coexistence-cooperation",
      label: {
        ja: "協力確認書（自治体提出）",
        en: "Coexistence Cooperation",
        id: "Konfirmasi Kerja Sama",
      },
      status: "required",
      group: "table1",
    }),
    makeDoc({
      id: "employment_contract",
      label: { ja: "特定技能雇用契約書の写し", en: "Employment Contract", id: "Kontrak Kerja" },
      status: "required",
      group: "table1",
      applicantUnderstandingRequired: true,
    }),
    makeDoc({
      id: "listed_company_proof",
      label: {
        ja: "四季報の写し等（第2表の1）",
        en: "Listed Company Proof",
        id: "Bukti Perusahaan Terbuka",
      },
      status: "required",
      group: "table2",
    }),
    makeDoc({
      id: "catalog:ref-1-4-remuneration-explanation",
      label: {
        ja: "報酬に関する説明書（省略候補）",
        en: "Remuneration Note",
        id: "Penjelasan Upah",
      },
      status: "omitted_due_to_category",
      group: "omission",
    }),
    makeDoc({
      id: "food_service_coe_quota_restriction_notice",
      label: {
        ja: "外食業 5万人上限に伴う不交付通知",
        en: "Food Service Quota Notice",
        id: "Pemberitahuan Kuota",
      },
      status: "sector_specific",
      group: "table3",
    }),
  ];

  it("classifies gatekeeper, long-lead, joint-native, employer, and omittable documents deterministically", () => {
    const enriched = sampleDocs.map(classifyDocumentMeta);
    const byId = new Map(enriched.map((item) => [item.doc.id, item]));

    expect(byId.get("skill_test_certificate")?.stage).toBe("gatekeeper");
    expect(byId.get("skill_test_certificate")?.actor).toBe("applicant");

    expect(byId.get("food_service_coe_quota_restriction_notice")?.stage).toBe("gatekeeper");
    expect(byId.get("food_service_coe_quota_restriction_notice")?.actor).toBe("external_gov");

    expect(byId.get("nursing_care_council_certificate")?.stage).toBe("long_lead");
    expect(byId.get("nursing_care_council_certificate")?.actor).toBe("external_gov");

    expect(byId.get("catalog:ref-local-coexistence-cooperation")?.stage).toBe("long_lead");
    expect(byId.get("catalog:ref-local-coexistence-cooperation")?.actor).toBe("external_gov");

    expect(byId.get("employment_contract")?.stage).toBe("forms_signing");
    expect(byId.get("employment_contract")?.actor).toBe("joint_native");

    expect(byId.get("listed_company_proof")?.stage).toBe("application_core");
    expect(byId.get("listed_company_proof")?.actor).toBe("employer");

    expect(byId.get("catalog:ref-1-4-remuneration-explanation")?.stage).toBe("omittable");
  });

  it("extracts up to 3 top priorities prioritizing gatekeepers before long-lead items", () => {
    const enriched = sampleDocs.map(classifyDocumentMeta);
    const top3 = extractTopPriorities(enriched, 3);
    expect(top3).toHaveLength(3);
    expect(top3[0]?.doc.id).toBe("skill_test_certificate");
    expect(top3[1]?.doc.id).toBe("food_service_coe_quota_restriction_notice");
    expect(top3[2]?.doc.id).toBe("nursing_care_council_certificate");
  });

  it("groups across stage, actor, and table lenses and supports actor + unchecked filtering", () => {
    const enriched = sampleDocs.map(classifyDocumentMeta);
    const checked = new Set<string>(["skill_test_certificate"]);

    const stageGroups = groupEnrichedDocuments(enriched, "stage", "all", checked, false);
    expect(stageGroups.map((g) => g.key)).toEqual([
      "gatekeeper",
      "long_lead",
      "forms_signing",
      "application_core",
      "omittable",
    ]);

    const uncheckedOnly = groupEnrichedDocuments(enriched, "stage", "all", checked, true);
    const allIds = uncheckedOnly.flatMap((g) => g.items.map((i) => i.doc.id));
    expect(allIds).not.toContain("skill_test_certificate");

    const actorGroups = groupEnrichedDocuments(enriched, "actor", "all", checked, false);
    expect(actorGroups.map((g) => g.key)).toEqual([
      "applicant",
      "joint_native",
      "employer",
      "external_gov",
      "omittable",
    ]);

    const onlyEmployer = groupEnrichedDocuments(enriched, "stage", "employer", checked, false);
    expect(onlyEmployer.flatMap((g) => g.items.map((i) => i.doc.id))).toEqual([
      "listed_company_proof",
    ]);

    const tableGroups = groupEnrichedDocuments(enriched, "table", "all", checked, false);
    expect(tableGroups.map((g) => g.key)).toEqual(["table1", "table2", "table3", "omission"]);
  });

  it("builds localized one-tap quick follow-up prompts without personal identifiers", () => {
    const enriched = sampleDocs.map(classifyDocumentMeta);
    const checked = new Set<string>(["listed_company_proof"]);

    const jaPrompts = buildQuickFollowupPrompts(enriched, checked, "ja");
    expect(jaPrompts.length).toBeGreaterThanOrEqual(2);
    expect(jaPrompts.some((p) => p.id === "schedule")).toBe(true);
    expect(jaPrompts.some((p) => p.id === "remaining")).toBe(true);
    expect(jaPrompts.some((p) => p.id === "native_sign")).toBe(true);

    const enPrompts = buildQuickFollowupPrompts(enriched, checked, "en");
    expect(enPrompts[0]?.prompt).toContain("preparation order");

    const idPrompts = buildQuickFollowupPrompts(enriched, checked, "id");
    expect(idPrompts[0]?.prompt).toContain("urutan persiapan");
  });
});
