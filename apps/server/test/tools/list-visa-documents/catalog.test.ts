import type { ListVisaDocumentsInput } from "@ssw/shared-types";
import { describe, expect, it } from "vitest";
import { lookupDocuments } from "../../../src/tools/list-visa-documents/document-catalog.js";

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
});
