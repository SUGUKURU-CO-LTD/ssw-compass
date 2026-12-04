import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  DISCLAIMER_BY_LANG,
  type DocumentEntry,
  HTML_PREVIEW_WATERMARK,
  ListVisaDocumentsInputV4,
  type SupportedLanguage,
} from "@ssw/shared-types";
import { buildVisaDocumentsA2ui } from "../../a2ui/index.js";
import { CACHE_TIERS, withCacheMeta } from "../../cache.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { lookupDocuments } from "./document-catalog.js";
import { ListVisaDocumentsOutput } from "./schema.js";

type DocumentForMarkdown = Pick<DocumentEntry, "label" | "status" | "sourceUrl">;

/**
 * 書類一覧を「必要書類」「省略候補」に分けたチェックリスト Markdown に整形する。
 * 出典リンクがある書類は末尾に一次情報源へのリンクを付ける。
 * Formats the document list as a checklist Markdown split into "required" and
 * "omission candidate" sections, appending a primary-source link where
 * available.
 * Memformat daftar dokumen sebagai checklist Markdown yang dipisah menjadi
 * bagian "wajib" dan "kandidat dapat dihilangkan".
 */
function formatDocumentsMarkdown(
  documents: readonly DocumentForMarkdown[],
  labelLang: "ja" | "en" | "id",
): string {
  const line = (d: DocumentForMarkdown): string => {
    const sourceLink = d.sourceUrl !== undefined ? ` ([出典](${d.sourceUrl}))` : "";
    return `- [ ] ${d.label[labelLang]}${sourceLink}`;
  };
  const required = documents.filter((d) => d.status !== "omitted_due_to_category");
  const omitted = documents.filter((d) => d.status === "omitted_due_to_category");
  const sections: string[] = [];
  if (required.length > 0) {
    sections.push(`### 必要書類\n${required.map(line).join("\n")}`);
  }
  if (omitted.length > 0) {
    sections.push(`### 省略候補\n${omitted.map(line).join("\n")}`);
  }
  return sections.join("\n\n");
}

export const listVisaDocumentsHandler = instrumentTool(
  "list_visa_documents",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    // v4 schema: output_format + include_omission_conditions + 10言語 (extends v3)
    const args = ListVisaDocumentsInputV4.parse(rawArgs);
    const lang = args.language as SupportedLanguage;
    const disclaimer = DISCLAIMER_BY_LANG[lang];

    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "list_visa_documents", reason: "pii_blocked", findings: piiCheck.types },
        "pii_blocked",
      );
      return {
        isError: true,
        content: [
          {
            type: "text",
            // 全レスポンス (エラーパス含む) に免責を含める (.cursor/rules/tools.mdc)
            // Include the disclaimer on every response path, errors included.
            // Sertakan penafian pada setiap jalur respons, termasuk error.
            text:
              "個人情報 (在留番号・パスポート番号・マイナンバー等) は入力できません。" +
              `一般的な質問のみ受け付けます。\n\n${disclaimer}`,
          },
        ],
        structuredContent: errorStructuredContent(
          "list_visa_documents",
          disclaimer,
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    const t0 = performance.now();
    const documents = [
      ...(await lookupDocuments({
        visaCategory: args.visaCategory,
        industry: args.industry,
        language: lang,
        ...(args.employment_arrangement === undefined
          ? {}
          : { employment_arrangement: args.employment_arrangement }),
        ...(args.procedure === undefined ? {} : { procedure: args.procedure }),
        ...(args.include_omission_conditions && args.receiving_organization_profile !== undefined
          ? { receiving_organization_profile: args.receiving_organization_profile }
          : {}),
        ...(args.applicant_profile === undefined
          ? {}
          : { applicant_profile: args.applicant_profile }),
      })),
    ];

    if (documents.length === 0) {
      logger.info(
        { tool: "list_visa_documents", visa_category: args.visaCategory, result: "empty" },
        "list_visa_documents_empty",
      );
      const emptyPayload = ListVisaDocumentsOutput.parse({
        documents: [],
        disclaimer,
        asOf: new Date().toISOString().slice(0, 10),
      });
      return withCacheMeta(
        {
          content: [
            {
              type: "text",
              // 空結果でも免責を必ず含める (.cursor/rules/tools.mdc)
              // Always include the disclaimer even when there are no results.
              // Selalu sertakan penafian meskipun tidak ada hasil.
              text:
                "該当の在留資格についての書類一覧は本ツールでは提供していません。" +
                "出入国在留管理庁公式サイト (https://www.moj.go.jp/isa/) をご確認ください。" +
                `\n\n${disclaimer}`,
            },
            ...tryBuildA2uiContent(
              "list_visa_documents",
              buildVisaDocumentsA2ui,
              emptyPayload,
              args.language,
            ),
          ],
          // outputSchema 検証 (SDK validateToolOutput) のため空結果でも structuredContent を返す。
          // Empty results still need structuredContent because the SDK validates it against outputSchema.
          // Hasil kosong tetap memerlukan structuredContent karena SDK memvalidasinya terhadap outputSchema.
          structuredContent: emptyPayload,
        },
        args.industry === undefined ? CACHE_TIERS.A_PUBLIC_DAY : CACHE_TIERS.B_PUBLIC_HOUR,
      );
    }

    const payload = ListVisaDocumentsOutput.parse({
      documents,
      disclaimer,
      asOf: new Date().toISOString().slice(0, 10),
    });

    logger.info(
      {
        tool: "list_visa_documents",
        duration_ms: performance.now() - t0,
        visa_category: args.visaCategory,
        industry: args.industry,
        document_count: payload.documents.length,
        output_format: args.output_format,
        status: "ok",
      },
      "list_visa_documents_ok",
    );

    // label は ja/en/id のみ対応 → UILanguage fallback
    const labelLang = (["ja", "en", "id"] as const).includes(args.language as "ja" | "en" | "id")
      ? (args.language as "ja" | "en" | "id")
      : "en";
    const summary = formatDocumentsMarkdown(payload.documents, labelLang);

    // output_format に応じた付加情報
    const extraContent: Record<string, unknown> = {};
    if (args.output_format === "html_preview") {
      extraContent["html_preview"] =
        `<ul>${documents.map((d) => `<li>${d.label[labelLang]}</li>`).join("")}</ul>`;
      extraContent["watermark"] = HTML_PREVIEW_WATERMARK;
    }

    return withCacheMeta(
      {
        content: [
          {
            type: "text",
            text: `${summary}\n\n${payload.disclaimer}`,
          },
          ...tryBuildA2uiContent(
            "list_visa_documents",
            buildVisaDocumentsA2ui,
            payload,
            args.language,
          ),
        ],
        structuredContent: { ...payload, ...extraContent },
      },
      args.industry === undefined ? CACHE_TIERS.A_PUBLIC_DAY : CACHE_TIERS.B_PUBLIC_HOUR,
    );
  },
);
