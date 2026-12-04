/**
 * prepare_document_package ツール登録
 * Registration for the prepare_document_package tool
 * Pendaftaran alat prepare_document_package
 */

import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  PrepareDocumentPackageInput,
  PrepareDocumentPackageOutput,
  type SswCompassToolAnnotation,
} from "@ssw/shared-types";
import { SSW_COMPASS_TOOL_ICONS, toProtocolToolAnnotations } from "../metadata.js";
import { prepareDocumentPackageHandler } from "./handler.js";

const UI_RESOURCE_URI = "ui://compass/package/1.0.0.html";

export const PREPARE_DOCUMENT_PACKAGE_ANNOTATION: SswCompassToolAnnotation = {
  readOnlyHint: false,
  idempotentHint: true,
  openWorldHint: true,
  destructiveHint: false,
  title: "Prepare SSW document package",
  legalLevel: "L2",
  requiresGyoseishoshiAuth: true,
  hitlControls: ["H01_DRAFT_LOCKGATE", "H04_AUDIT_LOG_7Y", "H07_PII_AUTO_MASKING"],
  tier: "pro",
};

export function registerPrepareDocumentPackageTool(server: McpServer): void {
  registerAppTool(
    server,
    "prepare_document_package",
    {
      title: PREPARE_DOCUMENT_PACKAGE_ANNOTATION.title,
      description:
        "Pro の行政書士認証済みユーザー向けに、申請区分・分野別の入管参考様式リンク集と記入値 CSV を含む書類パッケージを生成し、短期署名 URL を返す。" +
        "Use when a contracted Pro reviewer asks to prepare SSW document package values for a non-PII case_handle. " +
        "Do not use for anonymous Free users, direct filing, or modified immigration PDFs. " +
        "Information only — does not constitute legal advice. Does not accept personal identifiers.",
      inputSchema: PrepareDocumentPackageInput.shape,
      outputSchema: PrepareDocumentPackageOutput,
      annotations: toProtocolToolAnnotations(PREPARE_DOCUMENT_PACKAGE_ANNOTATION),
      _meta: {
        icons: SSW_COMPASS_TOOL_ICONS,
        securitySchemes: [{ type: "oauth2", scopes: ["compass:draft"] }],
        ui: {
          resourceUri: UI_RESOURCE_URI,
          visibility: ["model", "app"],
        },
        "openai/outputTemplate": UI_RESOURCE_URI,
        "openai/toolInvocation/invoking": "書類パッケージを生成中…",
        "openai/toolInvocation/invoked": "書類パッケージを用意しました",
        "openai/widgetAccessible": true,
        "openai/resultCanProduceWidget": true,
      },
    },
    prepareDocumentPackageHandler,
  );
}
