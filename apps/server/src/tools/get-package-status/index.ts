/**
 * get_package_status ツール登録
 * Registration for the get_package_status tool
 * Pendaftaran alat get_package_status
 */

import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  GetPackageStatusInput,
  GetPackageStatusOutput,
  type SswCompassToolAnnotation,
} from "@ssw/shared-types";
import { SSW_COMPASS_TOOL_ICONS, toProtocolToolAnnotations } from "../metadata.js";
import { getPackageStatusHandler } from "./handler.js";

const UI_RESOURCE_URI = "ui://compass/package/1.0.0.html";

export const GET_PACKAGE_STATUS_ANNOTATION: SswCompassToolAnnotation = {
  // 状態照会と署名 URL 再発行のみ。GCS/Supabase の状態を変更しないため read-only。
  // Status read + signed-URL re-issue only; no state mutation, so read-only.
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: true,
  destructiveHint: false,
  title: "Get SSW document package status",
  legalLevel: "L2",
  requiresGyoseishoshiAuth: true,
  hitlControls: ["H01_DRAFT_LOCKGATE", "H04_AUDIT_LOG_7Y", "H07_PII_AUTO_MASKING"],
  tier: "pro",
};

export function registerGetPackageStatusTool(server: McpServer): void {
  registerAppTool(
    server,
    "get_package_status",
    {
      title: GET_PACKAGE_STATUS_ANNOTATION.title,
      description:
        "prepare_document_package で生成した書類パッケージの状態を idempotency_key で照会し、" +
        "queued/running/completed/failed を返し、完了済みなら新しい短期署名付き URL を返す。" +
        "Returns the status of a document package previously created with prepare_document_package, " +
        "re-issuing a fresh signed URL when completed. Use only with the same Pro principal and idempotency_key. " +
        "Do not use to upload, mutate, or file documents. Information only — does not constitute legal advice. " +
        "Does not accept personal identifiers.",
      inputSchema: GetPackageStatusInput.shape,
      outputSchema: GetPackageStatusOutput,
      annotations: toProtocolToolAnnotations(GET_PACKAGE_STATUS_ANNOTATION),
      _meta: {
        icons: SSW_COMPASS_TOOL_ICONS,
        securitySchemes: [{ type: "oauth2", scopes: ["compass:draft"] }],
        ui: {
          resourceUri: UI_RESOURCE_URI,
          visibility: ["model", "app"],
        },
        "openai/outputTemplate": UI_RESOURCE_URI,
        "openai/toolInvocation/invoking": "パッケージ状態を確認中…",
        "openai/toolInvocation/invoked": "パッケージ状態を表示しました",
        "openai/widgetAccessible": true,
        "openai/resultCanProduceWidget": true,
      },
    },
    getPackageStatusHandler,
  );
}
