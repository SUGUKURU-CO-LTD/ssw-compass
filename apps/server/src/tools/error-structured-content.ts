import {
  ClassifyProcedureOutput,
  GetDeadlineTimelineOutput,
  GetPackageStatusOutput,
  ListLawUpdatesOutput,
  ListVisaDocumentsOutput,
  PrepareDocumentPackageOutput,
  SearchVisaOutput,
  SubmitGyoseishoshiApprovalOutput,
  ValidateZairyuCompatibilityOutput,
} from "@ssw/shared-types";

export type OutputSchemaToolId =
  | "search_visa"
  | "classify_procedure"
  | "get_deadline_timeline"
  | "list_visa_documents"
  | "validate_zairyu_compatibility"
  | "list_law_updates"
  | "submit_gyoseishoshi_approval"
  | "prepare_document_package"
  | "get_package_status";

/**
 * outputSchema を宣言するツールのエラー結果にも、各スキーマへ適合する安全な
 * structuredContent を付与する。
 * Supplies safe schema-valid structuredContent for error results from tools
 * that declare outputSchema.
 * Menyediakan structuredContent aman dan valid terhadap skema untuk hasil error.
 */
export function errorStructuredContent(
  toolId: OutputSchemaToolId,
  disclaimer: string,
  message: string,
): Record<string, unknown> {
  const date = new Date().toISOString().slice(0, 10);
  switch (toolId) {
    case "search_visa":
      return SearchVisaOutput.parse({ results: [], disclaimer, asOf: date });
    case "classify_procedure":
      return ClassifyProcedureOutput.parse({
        procedureType: "not_applicable",
        procedureLabel: {
          ja: "判定不能",
          en: "Unable to classify",
          id: "Tidak dapat diklasifikasikan",
        },
        rationale: message,
        nextSteps: [],
        confidence: 0,
        assumptions: [],
        references: [],
        disclaimer,
        asOf: date,
      });
    case "get_deadline_timeline":
      return GetDeadlineTimelineOutput.parse({
        deadlines: [],
        references: [],
        disclaimer,
        asOf: date,
      });
    case "list_visa_documents":
      return ListVisaDocumentsOutput.parse({ documents: [], disclaimer, asOf: date });
    case "validate_zairyu_compatibility":
      return ValidateZairyuCompatibilityOutput.parse({
        compatibility: "WARNING",
        legal_basis: [],
        recommended_action: message,
        escalate_to_professional: true,
        disclaimer,
      });
    case "list_law_updates":
      return ListLawUpdatesOutput.parse({
        updates: [],
        asOf: new Date().toISOString(),
        datasetReviewedDate: date,
        disclaimer,
      });
    case "submit_gyoseishoshi_approval":
      return SubmitGyoseishoshiApprovalOutput.parse({
        approved: false,
        case_id: "case_0000000000000000",
        draft_document_id: "doc_0000000000000000",
        status: "error",
        reason: message,
        disclaimer,
      });
    case "prepare_document_package":
      return PrepareDocumentPackageOutput.parse({ status: "failed", disclaimer });
    case "get_package_status":
      return GetPackageStatusOutput.parse({ found: false, status: "failed", disclaimer });
  }
}
