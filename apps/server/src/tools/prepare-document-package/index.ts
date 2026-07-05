/**
 * prepare_document_package ツール登録
 * Registration for the prepare_document_package tool
 * Pendaftaran alat prepare_document_package
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  PrepareDocumentPackageInput,
  PrepareDocumentPackageOutput,
  type SswCompassToolAnnotation,
} from "@ssw/shared-types";
import { prepareDocumentPackageHandler } from "./handler.js";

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
  server.registerTool(
    "prepare_document_package",
    {
      title: PREPARE_DOCUMENT_PACKAGE_ANNOTATION.title,
      description:
        "Pro の行政書士認証済みユーザー向けに、申請区分・分野別の入管参考様式リンク集と記入値 CSV を含む書類パッケージを生成し、短期署名 URL を返す。" +
        "Use when a contracted Pro reviewer asks to prepare SSW document package values for a non-PII case_handle. " +
        "Do not use for anonymous Free users, direct filing, or modified immigration PDFs. " +
        "Information only — does not constitute legal advice. Does not accept personal identifiers.",
      inputSchema: PrepareDocumentPackageInput,
      outputSchema: PrepareDocumentPackageOutput,
      annotations: {
        readOnlyHint: false,
        idempotentHint: true,
        openWorldHint: true,
        destructiveHint: false,
      },
      _meta: {
        icons: [
          {
            src: "https://mcp.ssw-compass.jp/.well-known/icon-192.png",
            mimeType: "image/png",
            sizes: ["192x192"],
          },
        ],
      },
    },
    prepareDocumentPackageHandler,
  );
}
