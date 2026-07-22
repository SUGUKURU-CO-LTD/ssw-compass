/**
 * outputSchema 宣言ツールのエラー structuredContent 回帰テスト。
 * Regression tests for schema-valid error structuredContent.
 * Tes regresi structuredContent error yang valid terhadap outputSchema.
 */
import { describe, expect, it } from "vitest";
import {
  errorStructuredContent,
  type OutputSchemaToolId,
} from "../../src/tools/error-structured-content.js";

const TOOL_IDS: readonly OutputSchemaToolId[] = [
  "search_visa",
  "classify_procedure",
  "get_deadline_timeline",
  "list_visa_documents",
  "validate_zairyu_compatibility",
  "list_law_updates",
  "submit_gyoseishoshi_approval",
  "prepare_document_package",
  "get_package_status",
];

describe("errorStructuredContent", () => {
  it("returns a structured object for every outputSchema tool", () => {
    for (const toolId of TOOL_IDS) {
      const content = errorStructuredContent(toolId, "disclaimer", "safe error");
      expect(content, toolId).toBeTypeOf("object");
      expect(content["disclaimer"], toolId).toBe("disclaimer");
    }
  });
});
