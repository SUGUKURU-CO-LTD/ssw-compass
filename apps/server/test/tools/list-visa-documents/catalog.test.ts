import {
  DISCLAIMER_BY_LANG,
  type ListVisaDocumentsInput,
  ListVisaDocumentsInputV4,
} from "@ssw/shared-types";
import { describe, expect, it } from "vitest";
import { __resetFormsCatalogCacheForTesting } from "../../../src/forms-catalog.js";
import { lookupDocuments } from "../../../src/tools/list-visa-documents/document-catalog.js";
import { listVisaDocumentsHandler } from "../../../src/tools/list-visa-documents/handler.js";

function mk(overrides: Partial<ListVisaDocumentsInput>): ListVisaDocumentsInput {
  return {
    visaCategory: "tokutei_ginou_1",
    language: "ja",
    ...overrides,
  };
}

describe("lookupDocuments — catalog", () => {
  it("SSW-1 + agriculture includes the official industry Table 3", async () => {
    const docs = await lookupDocuments(
      mk({ visaCategory: "tokutei_ginou_1", industry: "agriculture" }),
    );
    expect(docs.length).toBeGreaterThan(8);
    const ids = docs.map((d) => d.id);
    expect(ids).toContain("employment_contract");
    expect(ids).toContain("skill_test_certificate");
    expect(ids).toContain("japanese_test_certificate");
    expect(ids).toContain("maff_agriculture_plan");
    expect(ids).toContain("catalog:ssw1-agriculture-table3");
  });

  it("SSW-1 without industry returns common documents and forms only", async () => {
    const docs = await lookupDocuments(mk({ visaCategory: "tokutei_ginou_1" }));
    expect(docs.length).toBeGreaterThanOrEqual(5);
    const ids = docs.map((d) => d.id);
    expect(ids).toContain("skill_test_certificate");
    expect(ids).toContain("japanese_test_certificate");
    expect(ids).not.toContain("maff_agriculture_plan");
  });

  it("all document ids are unique within every visa-category bucket", async () => {
    const visaCategories: ListVisaDocumentsInput["visaCategory"][] = [
      "tokutei_ginou_1",
      "tokutei_ginou_2",
      "ginou_jisshu",
      "tokutei_katsudo",
      "gijinkoku",
      "kazokutaizai",
    ];
    for (const visaCategory of visaCategories) {
      const docs = await lookupDocuments(mk({ visaCategory }));
      const ids = docs.map((d) => d.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("every document has trustLevel primary_source", async () => {
    const docs = await lookupDocuments(
      mk({ visaCategory: "tokutei_ginou_1", industry: "agriculture" }),
    );
    expect(docs.every((d) => d.trustLevel === "primary_source")).toBe(true);
  });

  it("flags applicant-understanding forms that have multilingual templates", async () => {
    const docs = await lookupDocuments(
      mk({ visaCategory: "tokutei_ginou_1", industry: "agriculture" }),
    );
    const employmentContract = docs.find((doc) => doc.id === "employment_contract");
    const supportPlan = docs.find((doc) => doc.id === "support_plan");
    expect(employmentContract?.applicantUnderstandingRequired).toBe(true);
    expect(employmentContract?.multilingualTemplateAvailable).toBe(true);
    expect(supportPlan?.applicantUnderstandingRequired).toBe(true);
    expect(supportPlan?.multilingualTemplateAvailable).toBe(true);
  });

  it("uses explicit profiles for Table 2 selection and test exemptions", async () => {
    const docs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "linen_supply",
      language: "ja",
      procedure: "change",
      receiving_organization_profile: "corporation",
      applicant_profile: "technical_intern_2_same_field",
    });
    const ids = docs.map((doc) => doc.id);
    expect(ids).toContain("catalog:ssw1-common-table2-2");
    expect(ids).not.toContain("catalog:ssw1-common-table2-1");
    expect(ids).not.toContain("catalog:ssw1-common-table2-3");
    expect(ids).toContain("catalog:ssw1-linen_supply-table3");
    expect(docs.find((doc) => doc.id === "skill_test_certificate")?.status).toBe(
      "omitted_due_to_category",
    );
    expect(docs.find((doc) => doc.id === "japanese_test_certificate")?.status).toBe(
      "omitted_due_to_category",
    );
  });

  it("kazokutaizai returns at least one document", async () => {
    const docs = await lookupDocuments(mk({ visaCategory: "kazokutaizai" }));
    expect(docs.length).toBeGreaterThanOrEqual(1);
  });

  it("other returns an empty array (handler will emit a general-information message)", async () => {
    const docs = await lookupDocuments(mk({ visaCategory: "other" }));
    expect(docs.length).toBe(0);
  });

  it("surfaces all_applicants forms, deduplicates PDF/Word pairs, and separates SSW-1 vs SSW-2", async () => {
    const ssw1Docs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "construction",
      language: "en",
    });
    const ssw1Ids = ssw1Docs.map((d) => d.id);
    expect(ssw1Ids).toContain("catalog:ref-1-3-medical-certificate");
    expect(ssw1Ids).toContain("catalog:ref-1-6-employment-conditions");
    // Word版 preferred over duplicate PDF版
    expect(ssw1Ids).toContain("catalog:ref-sector-construction-6-1-docx");
    expect(ssw1Ids).not.toContain("catalog:ref-sector-construction-6-1-pdf");
    // SSW-2 forms excluded from SSW-1
    expect(ssw1Ids).not.toContain("catalog:ref-sector-construction-6-2-docx");
    expect(ssw1Ids).not.toContain("catalog:ref-sector-construction-6-3-docx");
    // Multilingual URL resolved for language: "en"
    const contract = ssw1Docs.find((d) => d.id === "employment_contract");
    expect(contract?.multilingualSourceUrl).toBe(
      "https://www.moj.go.jp/isa/content/001339716.docx",
    );

    const ssw2Docs = await lookupDocuments({
      visaCategory: "tokutei_ginou_2",
      industry: "construction",
      language: "ja",
    });
    const ssw2Ids = ssw2Docs.map((d) => d.id);
    expect(ssw2Ids).toContain("catalog:ref-sector-construction-6-2-docx");
    expect(ssw2Ids).toContain("catalog:ref-sector-construction-6-3-docx");
    expect(ssw2Ids).not.toContain("support_plan");
    expect(ssw2Ids).not.toContain("catalog:ref-1-17-support-plan");
  });

  it("surfaces dispatch forms (1-13, 1-14, 11-2, 11-3) for agriculture dispatch and 1-13 for fishery dispatch", async () => {
    const agriDispatch = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "agriculture",
      employment_arrangement: "dispatch",
      language: "ja",
    });
    const agriIds = agriDispatch.map((d) => d.id);
    expect(agriIds).toContain("catalog:ref-1-13-dispatch-working-conditions");
    expect(agriIds).toContain("catalog:ref-1-14-agriculture-dispatch-outline");
    expect(agriIds).toContain("catalog:ref-sector-agriculture-11-2-docx");
    expect(agriIds).toContain("catalog:ref-sector-agriculture-11-3-docx");
    expect(agriIds).not.toContain("catalog:ref-sector-agriculture-11-1-docx");

    const fisheryDispatch = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "fishery",
      employment_arrangement: "dispatch",
      language: "ja",
    });
    expect(fisheryDispatch.map((d) => d.id)).toContain(
      "catalog:ref-1-13-dispatch-working-conditions",
    );
  });

  it("defaults visaCategory to tokutei_ginou_1 for {} and attaches A2UI content[1]", async () => {
    const parsed = ListVisaDocumentsInputV4.parse({});
    expect(parsed.visaCategory).toBe("tokutei_ginou_1");
    const result = await listVisaDocumentsHandler({});
    expect(result.isError).toBeFalsy();
    expect(result.content[1]).toMatchObject({
      type: "resource",
      resource: { mimeType: "application/a2ui+json" },
      annotations: { audience: ["user"] },
    });
  });

  it("distinguishes overseas COE vs domestic Change for Listed Company × SSW-1 × Nursing Care", async () => {
    const coeDocs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "nursing_care",
      procedure: "coe",
      receiving_organization_profile: "listed_company",
      employment_arrangement: "direct",
      applicant_profile: "no_exemption",
      language: "ja",
    });
    const coeIds = coeDocs.map((d) => d.id);
    expect(coeIds).toContain("listed_company_proof");
    expect(coeIds).toContain("catalog:ref-1-29-omission-pledge");
    expect(coeDocs.find((d) => d.id === "catalog:ref-1-29-omission-pledge")?.status).toBe(
      "required",
    );
    expect(coeIds).toContain("nursing_care_japanese_test_certificate");
    expect(coeIds).toContain("nursing_care_council_certificate");
    expect(coeIds).toContain("catalog:ref-sector-nursing_care-1-1-docx");
    expect(coeIds).toContain("catalog:ref-sector-nursing_care-1-2-docx");
    expect(coeIds).toContain("catalog:ref-local-coexistence-cooperation");
    expect(coeIds).toContain("coe_return_envelope_and_travel_doc_copy");
    expect(coeIds).not.toContain("domestic_applicant_resident_tax_docs");
    expect(coeDocs.find((d) => d.id === "catalog:ref-1-4-remuneration-explanation")?.status).toBe(
      "omitted_due_to_category",
    );
    expect(coeDocs.find((d) => d.id === "catalog:ref-1-16-employment-background")?.status).toBe(
      "omitted_due_to_category",
    );

    const changeDocs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "nursing_care",
      procedure: "change",
      receiving_organization_profile: "listed_company",
      employment_arrangement: "direct",
      applicant_profile: "no_exemption",
      language: "ja",
    });
    const changeIds = changeDocs.map((d) => d.id);
    expect(changeIds).toContain("domestic_applicant_resident_tax_docs");
    expect(changeIds).toContain("domestic_applicant_nhi_pension_docs");
    expect(changeIds).toContain("domestic_fee_payment_sheet");
    expect(changeIds).not.toContain("coe_return_envelope_and_travel_doc_copy");
    expect(coeIds).not.toContain("catalog:ref-1-10-skill-transfer-statement");
    expect(
      coeDocs.find((d) => d.id === "catalog:ref-1-25-rso-delegation-explanation")?.status,
    ).toBe("applicant_specific");

    // Procedure-specific official Excel URLs (COE vs Change) and Oct 1, 2026 fee schedule
    expect(coeDocs.find((d) => d.id === "listed_company_proof")?.sourceUrl).toBe(
      "https://www.moj.go.jp/isa/content/001446501.xlsx",
    );
    expect(changeDocs.find((d) => d.id === "listed_company_proof")?.sourceUrl).toBe(
      "https://www.moj.go.jp/isa/content/001446575.xlsx",
    );
    expect(coeDocs.find((d) => d.id === "catalog:ssw1-nursing_care-table3")?.sourceUrl).toBe(
      "https://www.moj.go.jp/isa/content/001446507.xlsx",
    );
    expect(changeDocs.find((d) => d.id === "catalog:ssw1-nursing_care-table3")?.sourceUrl).toBe(
      "https://www.moj.go.jp/isa/content/001446581.xlsx",
    );
    const feeDoc = changeDocs.find((d) => d.id === "domestic_fee_payment_sheet");
    expect(feeDoc?.sourceUrl).toBe("https://www.moj.go.jp/isa/01_00644.html");
    expect(feeDoc?.label.ja).toContain("33,000円");
    expect(feeDoc?.label.ja).toContain("27,000円");

    const handlerRes = await listVisaDocumentsHandler({
      visaCategory: "tokutei_ginou_1",
      industry: "nursing_care",
      procedure: "change",
      receiving_organization_profile: "listed_company",
      employment_arrangement: "direct",
      applicant_profile: "no_exemption",
      language: "ja",
    });
    const md = (handlerRes.content[0] as { text: string }).text;
    expect(md).toContain("申請人側と受入企業側の役割分担");
    expect(md).toContain("〔必須〕");
    expect(md).toContain("33,000円");
  });

  it("supports the newly activated logistics_warehouse sector", async () => {
    const docs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "logistics_warehouse",
      procedure: "coe",
      language: "ja",
    });
    const ids = docs.map((d) => d.id);
    expect(ids).toContain("catalog:ssw1-logistics_warehouse-table3");
    expect(ids).toContain("catalog:ref-sector-logistics_warehouse-20-1-docx");
  });

  it("handles nursing_care home-visit verification, different-field intern exam rules, SSW-2 non-availability, dispatch prohibition, and sector-specific rules", async () => {
    // 1. Different-field Technical Intern 2 -> Nursing Care: JFT-Basic/N4 exempt, but Nursing Care Skills & Nursing Care Japanese tests STILL required
    const diffFieldNursing = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "nursing_care",
      procedure: "change",
      applicant_profile: "technical_intern_2_different_field",
      language: "ja",
    });
    expect(diffFieldNursing.find((d) => d.id === "japanese_test_certificate")?.status).toBe(
      "omitted_due_to_category",
    );
    expect(diffFieldNursing.find((d) => d.id === "skill_test_certificate")?.status).toBe(
      "applicant_specific",
    );
    expect(
      diffFieldNursing.find((d) => d.id === "nursing_care_japanese_test_certificate")?.status,
    ).toBe("applicant_specific");
    expect(diffFieldNursing.map((d) => d.id)).toContain("nursing_care_home_visit_verification");

    // 2. SSW-2 requested for nursing_care -> explicit notice pointing to Nursing Care (介護) status via Certified Care Worker
    const ssw2Nursing = await lookupDocuments({
      visaCategory: "tokutei_ginou_2",
      industry: "nursing_care",
      language: "ja",
    });
    const ssw2NursingNotice = ssw2Nursing.find(
      (d) => d.id === "ssw2_not_available_nursing_care_transition_notice",
    );
    expect(ssw2NursingNotice).toBeDefined();
    expect(ssw2NursingNotice?.sourceUrl).toBe(
      "https://www.moj.go.jp/isa/applications/status/nursingcare.html",
    );

    // 3. SSW-2 requested for SSW-1-only sector (logistics_warehouse) -> explicit non-eligible notice
    const ssw2Warehouse = await lookupDocuments({
      visaCategory: "tokutei_ginou_2",
      industry: "logistics_warehouse",
      language: "ja",
    });
    expect(ssw2Warehouse.map((d) => d.id)).toContain(
      "ssw2_not_available_logistics_warehouse_notice",
    );

    // 4. Dispatch arrangement in non-dispatch sector -> explicit dispatch prohibited warning
    const badDispatchDocs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "nursing_care",
      employment_arrangement: "dispatch",
      language: "ja",
    });
    expect(badDispatchDocs.map((d) => d.id)).toContain("dispatch_prohibited_sector_notice");

    // 5. Food Service 50k cap warning on BOTH coe and change (not renewal), Construction MLIT plan, Auto Transport license, legacy manufacturing alias
    const foodCoe = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "food_service",
      procedure: "coe",
      language: "ja",
    });
    expect(foodCoe.map((d) => d.id)).toContain("food_service_coe_quota_restriction_notice");

    const foodChange = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "food_service",
      procedure: "change",
      language: "ja",
    });
    const foodChangeNotice = foodChange.find(
      (d) => d.id === "food_service_coe_quota_restriction_notice",
    );
    expect(foodChangeNotice).toBeDefined();
    expect(foodChangeNotice?.description).toContain("原則不許可");
    expect(foodChangeNotice?.description).toContain("医療・福祉施設給食製造作業");

    // SSW-1 auto maintenance does NOT leak SSW-2 experience form 8-3, and includes council/certified-shop prereq
    const autoMaintSsw1 = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "automobile_maintenance",
      procedure: "coe",
      language: "ja",
    });
    expect(autoMaintSsw1.map((d) => d.id)).toContain(
      "automobile_maintenance_certified_shop_and_council_cert",
    );
    expect(autoMaintSsw1.map((d) => d.id)).not.toContain(
      "catalog:ref-sector-automobile_maintenance-8-3-docx",
    );

    // Railway surfaces JLPT N3 requirement for Transport Staff + pre-application council cert
    const railwayDocs = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "railway",
      procedure: "coe",
      language: "ja",
    });
    expect(railwayDocs.map((d) => d.id)).toContain("railway_council_and_jlpt_n3_notice");

    // SSW-2 nursing_care returns only the transition notice without misleading SSW-1 sector pledges
    expect(ssw2Nursing.map((d) => d.id)).not.toContain("catalog:ref-sector-nursing_care-1-1-docx");

    // SSW-2 construction change includes SSW-2 skill/supervisory experience proof + fee sheet
    const ssw2ConstructChange = await lookupDocuments({
      visaCategory: "tokutei_ginou_2",
      industry: "construction",
      procedure: "change",
      language: "ja",
    });
    expect(ssw2ConstructChange.map((d) => d.id)).toContain(
      "ssw2_skill_and_supervisory_experience_cert",
    );
    expect(ssw2ConstructChange.map((d) => d.id)).toContain("domestic_fee_payment_sheet");

    const constructionChange = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "construction",
      procedure: "change",
      language: "ja",
    });
    expect(constructionChange.map((d) => d.id)).toContain("construction_mlit_acceptance_plan_cert");

    const autoTransport = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "automobile_transportation",
      procedure: "coe",
      language: "ja",
    });
    expect(autoTransport.map((d) => d.id)).toContain("automobile_transport_license_and_training");

    const legacyMfg = await lookupDocuments({
      visaCategory: "tokutei_ginou_1",
      industry: "manufacturing",
      procedure: "coe",
      language: "ja",
    });
    expect(legacyMfg.map((d) => d.id)).toContain(
      "catalog:ssw1-industrial_products_manufacturing-table3",
    );
    expect(legacyMfg.map((d) => d.id)).toContain("industrial_manufacturing_council_registration");
  });

  it("returns structured tool error with disclaimer when catalog file is missing", async () => {
    const prevOverride = process.env["SSW_FORMS_CATALOG_PATH"];
    try {
      process.env["SSW_FORMS_CATALOG_PATH"] = "/nonexistent-ssw-path/forms-catalog.jsonl";
      __resetFormsCatalogCacheForTesting();
      const result = await listVisaDocumentsHandler({
        visaCategory: "tokutei_ginou_1",
        industry: "nursing_care",
        language: "ja",
      });
      expect(result.isError).toBe(true);
      expect((result.content[0] as { text: string }).text).toContain(DISCLAIMER_BY_LANG.ja);
      expect(result.structuredContent).toBeDefined();
    } finally {
      if (prevOverride === undefined) {
        delete process.env["SSW_FORMS_CATALOG_PATH"];
      } else {
        process.env["SSW_FORMS_CATALOG_PATH"] = prevOverride;
      }
      __resetFormsCatalogCacheForTesting();
    }
  });
});
