/**
 * submit_gyoseishoshi_approval ツール登録 (v4 §3.4 / ADR-014 L2 / GAT-6)
 * Registration of submit_gyoseishoshi_approval tool
 * Pendaftaran alat submit_gyoseishoshi_approval
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  type SswCompassToolAnnotation,
  SubmitGyoseishoshiApprovalInput,
  SubmitGyoseishoshiApprovalOutput,
} from "@ssw/shared-types";
import { SSW_COMPASS_TOOL_ICONS } from "../metadata.js";
import { submitGyoseishoshiApprovalHandler } from "./handler.js";

export const SUBMIT_GYOSEISHOSHI_APPROVAL_ANNOTATION: SswCompassToolAnnotation = {
  readOnlyHint: false,
  idempotentHint: false,
  openWorldHint: false,
  destructiveHint: false,
  title: "Submit gyoseishoshi approval for drafted documents",
  legalLevel: "L2",
  requiresGyoseishoshiAuth: true,
  hitlControls: ["H01_DRAFT_LOCKGATE", "H04_AUDIT_LOG_7Y", "H07_PII_AUTO_MASKING"],
  tier: "pro",
};

export function registerSubmitGyoseishoshiApprovalTool(server: McpServer): void {
  server.registerTool(
    "submit_gyoseishoshi_approval",
    {
      title: SUBMIT_GYOSEISHOSHI_APPROVAL_ANNOTATION.title,
      description:
        "行政書士による書類承認または MRTR 承認応答を記録し、監査証跡を保存する。改正行政書士法§19 に基づき Pro tier かつ gyoseishoshi_verified=true のユーザーのみ利用可能 (L2)。" +
        "Use when a verified gyoseishoshi reviews a draft hash and explicitly approves, requests edits, or rejects. " +
        "Do not use for anonymous users, legal advice, or filing with authorities. Does not accept personal identifiers.",
      inputSchema: SubmitGyoseishoshiApprovalInput,
      outputSchema: SubmitGyoseishoshiApprovalOutput,
      annotations: {
        readOnlyHint: false,
        idempotentHint: false,
        openWorldHint: false,
        destructiveHint: false,
      },
      _meta: { icons: SSW_COMPASS_TOOL_ICONS },
    },
    submitGyoseishoshiApprovalHandler,
  );
}
