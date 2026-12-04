/**
 * prepare_document_package handler
 * 書類パッケージを生成し GCS 署名 URL を返す
 * Membuat paket dokumen dan mengembalikan URL bertanda tangan GCS
 */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  CASE_ID_PATTERN,
  DISCLAIMER_BY_LANG,
  PrepareDocumentPackageInput,
  PrepareDocumentPackageOutput,
  type SupportedLanguage,
} from "@ssw/shared-types";
import { buildDocumentPackageA2ui } from "../../a2ui/index.js";
import { emitAuditEvent, sha256Hex } from "../../audit/writer.js";
import { getRequestAuthContext } from "../../auth/auth-store.js";
import { assertHitlGate } from "../../hitl/lockgate.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { toToolErrorResult } from "../tool-error.js";
import {
  buildDocumentPackageArtifact,
  buildDocumentPackageRequestFingerprint,
  enqueuePackageTask,
  findSavedPackageArtifact,
  resolvePackageIdempotency,
  type SavedPackageArtifact,
  savePackageArtifact,
} from "./service.js";

function toCompletedPackageResult(input: {
  taskId: string;
  caseHandle: string;
  artifact: SavedPackageArtifact;
  disclaimer: string;
  message: string;
  lang: SupportedLanguage;
}): CallToolResult {
  const payload = PrepareDocumentPackageOutput.parse({
    task_id: input.taskId,
    status: "completed",
    result: {
      signed_url: input.artifact.signedUrl,
      expires_at: input.artifact.signedUrlExpiresAt,
    },
    disclaimer: input.disclaimer,
  });
  return {
    content: [
      {
        type: "text",
        text:
          `${input.message}\n` +
          `task_id: ${input.taskId}\n` +
          `署名付きURLの有効期限: ${input.artifact.signedUrlExpiresAt}\n\n${input.disclaimer}`,
      },
      ...tryBuildA2uiContent(
        "prepare_document_package",
        buildDocumentPackageA2ui,
        { ...payload, case_handle: input.caseHandle },
        input.lang,
      ),
      // resource_link: ホストがダウンロードリンクとして描画できるようにする
      // (テキストから署名 URL をコピペする必要がなくなる)。structuredContent /
      // annotations / HITL ゲート / 監査は変更しない (Part B3)。
      // Lets hosts render this as a download link instead of requiring the
      // caller to copy-paste the signed URL out of the text content.
      {
        type: "resource_link",
        uri: input.artifact.signedUrl,
        name: `${input.caseHandle} document package`,
        mimeType: "application/json",
      },
    ],
    structuredContent: payload,
  };
}

export const prepareDocumentPackageHandler = instrumentTool(
  "prepare_document_package",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    const args = PrepareDocumentPackageInput.parse(rawArgs);
    const lang = args.language as SupportedLanguage;
    const disclaimer = DISCLAIMER_BY_LANG[lang];

    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "prepare_document_package", reason: "pii_blocked", findings: piiCheck.types },
        "pii_blocked",
      );
      return {
        isError: true,
        content: [
          {
            type: "text",
            text:
              "個人情報 (在留番号・パスポート番号・マイナンバー等) は入力できません。" +
              `一般的なケースハンドルのみ受け付けます。\n\n${disclaimer}`,
          },
        ],
        structuredContent: errorStructuredContent(
          "prepare_document_package",
          disclaimer,
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    const authContext = getRequestAuthContext();

    try {
      assertHitlGate(authContext, "prepare_document_package", "L2");
      const caseIdForAudit = CASE_ID_PATTERN.test(args.case_handle) ? args.case_handle : undefined;
      const recordExportAudit = (status: string, taskId: string): void => {
        emitAuditEvent({
          timestamp: new Date().toISOString(),
          actor: {
            user_id_hash: sha256Hex(authContext.user_id),
            tier: authContext.tier,
            gyoseishoshi_number: authContext.gyoseishoshi_number,
          },
          action: "document_exported",
          ...(caseIdForAudit === undefined ? {} : { case_id: caseIdForAudit }),
          tool_id: "prepare_document_package",
          legal_level: "L2",
          input_hash: sha256Hex({
            case_handle: args.case_handle,
            procedure_type: args.procedure_type,
            visa_category: args.visa_category,
            industry: args.industry,
          }),
          output_hash: sha256Hex({ task_id: taskId, status }),
          schema_version: "v1",
        });
      };

      const requestFingerprint = buildDocumentPackageRequestFingerprint(args);
      const idempotency = await resolvePackageIdempotency({
        authSubject: authContext.user_id,
        idempotencyKey: args.idempotency_key,
        requestFingerprint,
      });
      const taskId = idempotency.record.task_id;
      const existing = await findSavedPackageArtifact({ taskId, requestFingerprint });
      if (existing !== null) {
        recordExportAudit("completed", taskId);
        return toCompletedPackageResult({
          taskId,
          caseHandle: args.case_handle,
          artifact: existing,
          disclaimer,
          message: "既存の書類パッケージを返します。",
          lang,
        });
      }

      const enqueueResult = await enqueuePackageTask({ taskId, payload: args });
      if (enqueueResult === "queued") {
        recordExportAudit("queued", taskId);
        const payload = PrepareDocumentPackageOutput.parse({
          task_id: taskId,
          status: "queued",
          disclaimer,
        });
        return {
          content: [
            {
              type: "text",
              text: `書類パッケージ生成をキューに登録しました。\ntask_id: ${taskId}\n\n${disclaimer}`,
            },
            ...tryBuildA2uiContent(
              "prepare_document_package",
              buildDocumentPackageA2ui,
              { ...payload, case_handle: args.case_handle },
              lang,
            ),
          ],
          structuredContent: payload,
        };
      }
      if (enqueueResult === "already_exists") {
        const completedByExecutor = await findSavedPackageArtifact({ taskId, requestFingerprint });
        if (completedByExecutor !== null) {
          recordExportAudit("completed", taskId);
          return toCompletedPackageResult({
            taskId,
            caseHandle: args.case_handle,
            artifact: completedByExecutor,
            disclaimer,
            message: "既存の書類パッケージを返します。",
            lang,
          });
        }
        logger.warn(
          {
            tool: "prepare_document_package",
            task_id: taskId,
            case_handle: args.case_handle,
            status: "sync_fallback",
          },
          "prepare_document_package_async_task_duplicate_sync_fallback",
        );
      }

      const artifact = await buildDocumentPackageArtifact(args);
      const saved = await savePackageArtifact({ taskId, artifact, requestFingerprint });
      recordExportAudit("completed", taskId);

      logger.info(
        {
          tool: "prepare_document_package",
          task_id: taskId,
          case_handle: args.case_handle,
          storage_uri: saved.storageUri,
          status: "completed",
        },
        "prepare_document_package_completed",
      );

      return toCompletedPackageResult({
        taskId,
        caseHandle: args.case_handle,
        artifact: saved,
        disclaimer,
        message: "書類パッケージを生成しました。",
        lang,
      });
    } catch (error) {
      return toToolErrorResult(error, "prepare_document_package", args.language);
    }
  },
);
