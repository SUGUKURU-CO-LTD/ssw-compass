import { EXTENSION_ID, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { validateToolAnnotations } from "./hitl/validate-annotations.js";
import { registerWorkflowPrompts } from "./prompts/workflows.js";
import { registerCatalogResources } from "./resources/catalogs.js";
import {
  CLASSIFY_PROCEDURE_ANNOTATION,
  registerClassifyProcedureTool,
} from "./tools/classify-procedure/index.js";
import { registerClassifyProcedureUiResource } from "./tools/classify-procedure/ui.js";
import {
  GET_DEADLINE_TIMELINE_ANNOTATION,
  registerGetDeadlineTimelineTool,
} from "./tools/get-deadline-timeline/index.js";
import { registerGetDeadlineTimelineUiResource } from "./tools/get-deadline-timeline/ui.js";
import {
  GET_PACKAGE_STATUS_ANNOTATION,
  registerGetPackageStatusTool,
} from "./tools/get-package-status/index.js";
import {
  LIST_LAW_UPDATES_ANNOTATION,
  registerListLawUpdatesTool,
} from "./tools/list-law-updates/index.js";
import { registerListLawUpdatesUiResource } from "./tools/list-law-updates/ui.js";
import {
  LIST_VISA_DOCUMENTS_ANNOTATION,
  registerListVisaDocumentsTool,
} from "./tools/list-visa-documents/index.js";
import { registerListVisaDocumentsUiResource } from "./tools/list-visa-documents/ui.js";
import {
  PREPARE_DOCUMENT_PACKAGE_ANNOTATION,
  registerPrepareDocumentPackageTool,
} from "./tools/prepare-document-package/index.js";
import { registerPrepareDocumentPackageUiResource } from "./tools/prepare-document-package/ui.js";
import { registerSearchVisaTool, SEARCH_VISA_ANNOTATION } from "./tools/search-visa/index.js";
import { registerSearchVisaUiResource } from "./tools/search-visa/ui.js";
import {
  registerSubmitGyoseishoshiApprovalTool,
  SUBMIT_GYOSEISHOSHI_APPROVAL_ANNOTATION,
} from "./tools/submit-gyoseishoshi-approval/index.js";
import { registerSubmitGyoseishoshiApprovalUiResource } from "./tools/submit-gyoseishoshi-approval/ui.js";
import {
  registerValidateZairyuCompatibilityTool,
  VALIDATE_ZAIRYU_COMPATIBILITY_ANNOTATION,
} from "./tools/validate-zairyu-compatibility/index.js";
import { registerValidateZairyuCompatibilityUiResource } from "./tools/validate-zairyu-compatibility/ui.js";

// T10 ③: serverInfo.version を Server Card の `version` (2.2.0) に統一する。
// クライアントによっては initialize の serverInfo.version と Server Card version の
// 不一致を検証エラー扱いにするため、製品現行版 2.2.0 に揃える
// (apps/server/package.json と server/discover の serverInfo も同値)。
// openapi.json の info.version (4.0.0) は OpenAPI ドキュメント版として別管理 (役割が異なる)。
// T10 ③: unify serverInfo.version with the Server Card `version` (2.2.0).
// T10 ③: samakan serverInfo.version dengan `version` Server Card (2.2.0).
const SERVER_INFO = {
  name: "ssw-mcp",
  version: "2.2.0",
} as const;

/**
 * 接続先 LLM クライアントへ提供する非操作的・事実ベースのサーバー利用案内。
 * Concise, policy-compliant server instructions helping host models choose the right
 * read-only SSW tool instead of relying on pre-2026 training cutoffs.
 */
export const SSW_SERVER_INSTRUCTIONS =
  "SSW Compass provides official-source-grounded (*.go.jp: ISA/MOJ, MHLW, MLIT, MAFF, METI) " +
  "procedural information for Japanese Specified Skilled Worker (特定技能 1号・2号) and related " +
  "statuses across all 18 active sectors (including 2026 additions linen_supply / リネンサプライ " +
  "and logistics_warehouse / 物流倉庫), the Oct 1, 2026 residence permission fee schedule " +
  "(e.g. 1-year change/renewal: ¥33,000 counter / ¥27,000 + ¥330 online; COE: ¥0), Oct 9, 2026 " +
  "form revisions, Apr 2026 food_service SSW(i) quota restrictions, and Apr 2027 ikusei_shuro " +
  "(育成就労) transition rules.\n" +
  "Tool selection guide:\n" +
  "- classify_procedure: Determine COE (認定) vs Change (変更) vs Renewal (更新) vs 6-month bridge (特定活動), Table 1-3 scope, and TITP/exam exemptions (supports ryugaku / 留学, ginou_jisshu_1..3, ikusei_shuro, etc.).\n" +
  "- list_visa_documents: Get grouped Table 1/2/3 checklists, Listed Company (listed_company) omissions, and 10-language official form URLs.\n" +
  "- validate_zairyu_compatibility: Check work compatibility, Student/Dependent (留学・家族滞在) 28h/week vs full-time limits, 2-sector dispatch limit (agriculture & fishery only), and §20-6 grace period (expiry_date is optional if unknown).\n" +
  "- get_deadline_timeline: Compute 14-day ad-hoc notifications (随時届出), annual Form 3-6 periodic reports (Apr 1–May 31), 3-month renewal windows, and 5-year SSW(i) cap using YYYY-MM.\n" +
  "- list_law_updates: Query newest-first immigration law, fee, sector, and form revisions.\n" +
  "- search_visa: Search primary *.go.jp guidance.\n" +
  "Response style (Progressive Disclosure): When explaining documents or multiple steps, do not dump every fine-grained form rule at once. Lead with the concise conclusion, top 3 gatekeeper/long-lead bottlenecks (exams, sector council, local coexistence cooperation), and owner counts (applicant vs. employer), point users to the interactive checklist/classifier UI for item-level details, and offer clear follow-up options.\n" +
  "Guardrails: Information only (Administrative Scrivener Act §19 — not legal advice). Never pass personal identifiers (names, residence card / passport / My Number, or dates of birth). Preserve *.go.jp source URLs and the tool disclaimer in responses.";

export interface CreateMcpServerOptions {
  includeProTools?: boolean;
}

export function createMcpServer(options: CreateMcpServerOptions = {}): McpServer {
  const server = new McpServer(SERVER_INFO, {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {},
      extensions: {
        [EXTENSION_ID]: {
          mimeTypes: [RESOURCE_MIME_TYPE],
        },
      },
    },
    instructions: SSW_SERVER_INSTRUCTIONS,
  });
  registerSearchVisaTool(server);
  registerSearchVisaUiResource(server);
  registerClassifyProcedureTool(server);
  registerClassifyProcedureUiResource(server);
  registerGetDeadlineTimelineTool(server);
  registerGetDeadlineTimelineUiResource(server);
  registerListVisaDocumentsTool(server);
  registerListVisaDocumentsUiResource(server);
  registerValidateZairyuCompatibilityTool(server);
  registerValidateZairyuCompatibilityUiResource(server);

  registerListLawUpdatesTool(server);
  registerListLawUpdatesUiResource(server);
  if (options.includeProTools === true) {
    registerSubmitGyoseishoshiApprovalTool(server);
    registerSubmitGyoseishoshiApprovalUiResource(server);
    registerPrepareDocumentPackageTool(server);
    registerPrepareDocumentPackageUiResource(server);
    registerGetPackageStatusTool(server);
  }
  registerWorkflowPrompts(server);
  registerCatalogResources(server);

  // ADR-014 §5: validate all registered tool annotations at startup.
  // The annotation objects are exported from each tool registration file
  // (SEARCH_VISA_ANNOTATION etc.) so we can validate without calling
  // a non-existent server.listTools(). Any L2/L3 mis-configuration
  // throws ToolAnnotationConfigError → server fails to start.
  validateToolAnnotations([
    { name: "search_visa", annotations: SEARCH_VISA_ANNOTATION },
    { name: "classify_procedure", annotations: CLASSIFY_PROCEDURE_ANNOTATION },
    { name: "get_deadline_timeline", annotations: GET_DEADLINE_TIMELINE_ANNOTATION },
    { name: "list_visa_documents", annotations: LIST_VISA_DOCUMENTS_ANNOTATION },
    { name: "list_law_updates", annotations: LIST_LAW_UPDATES_ANNOTATION },
    {
      name: "validate_zairyu_compatibility",
      annotations: VALIDATE_ZAIRYU_COMPATIBILITY_ANNOTATION,
    },
    {
      name: "submit_gyoseishoshi_approval",
      annotations: SUBMIT_GYOSEISHOSHI_APPROVAL_ANNOTATION,
    },
    {
      name: "prepare_document_package",
      annotations: PREPARE_DOCUMENT_PACKAGE_ANNOTATION,
    },
    {
      name: "get_package_status",
      annotations: GET_PACKAGE_STATUS_ANNOTATION,
    },
  ]);

  return server;
}
