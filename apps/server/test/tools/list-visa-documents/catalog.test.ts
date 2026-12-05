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
