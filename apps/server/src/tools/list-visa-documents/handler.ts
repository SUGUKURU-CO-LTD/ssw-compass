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
import { toToolErrorResult } from "../tool-error.js";
import { lookupDocuments } from "./document-catalog.js";
import { ListVisaDocumentsOutput } from "./schema.js";

type DocumentForMarkdown = Pick<
  DocumentEntry,
  "label" | "description" | "status" | "group" | "sourceUrl" | "multilingualSourceUrl"
>;

const STATUS_TAG_JA: Record<NonNullable<DocumentEntry["status"]>, string> = {
  required: "必須",
  applicant_specific: "条件付・該当者のみ",
  sector_specific: "分野固有",
  omitted_due_to_category: "省略可",
};

/**
 * 書類一覧を「第1表（申請人・契約・支援）」「第2表（所属機関）」「第3表（分野別）」「省略候補」に
 * 整理したチェックリスト Markdown に整形する。
 * Formats the document list into Table 1 / Table 2 / Table 3 / Omission-candidate sections
 * with primary-source links and operational notes.
 */
function formatDocumentsMarkdown(
  documents: readonly DocumentForMarkdown[],
  labelLang: "ja" | "en" | "id",
): string {
  const line = (d: DocumentForMarkdown): string => {
    const links: string[] = [];
    if (d.sourceUrl !== undefined) {
      links.push(`[出典](${d.sourceUrl})`);
    }
    if (d.multilingualSourceUrl !== undefined && d.multilingualSourceUrl !== d.sourceUrl) {
      links.push(`[多言語様式](${d.multilingualSourceUrl})`);
    }
    const linkSuffix = links.length > 0 ? ` (${links.join(" / ")})` : "";
    const badge = labelLang === "ja" ? `〔${STATUS_TAG_JA[d.status ?? "required"]}〕 ` : "";
    const note =
      labelLang === "ja" && d.description.trim().length > 0 ? `\n  - 補足: ${d.description}` : "";
    return `- [ ] ${badge}**${d.label[labelLang]}**${linkSuffix}${note}`;
  };

  const active = documents.filter((d) => d.status !== "omitted_due_to_category");
  const omitted = documents.filter((d) => d.status === "omitted_due_to_category");

  const table1AndRefs = active.filter(
    (d) => d.group === "table1" || d.group === "reference_form" || d.group === undefined,
  );
  const table2 = active.filter((d) => d.group === "table2");
  const table3 = active.filter((d) => d.group === "table3");

  const requiredCount = active.filter((d) => (d.status ?? "required") === "required").length;
  const conditionalCount = active.length - requiredCount;
  const quickSummaryLine =
    labelLang === "ja"
      ? `**全体像サマリー**: 対象 ${documents.length} 件（必須 ${requiredCount} 件・条件付/申請人等 ${conditionalCount} 件・省略候補 ${omitted.length} 件）`
      : labelLang === "id"
        ? `**Ringkasan Cepat**: Total ${documents.length} dokumen (Wajib ${requiredCount}, Bersyarat ${conditionalCount}, Dapat dihilangkan ${omitted.length})`
        : `**Quick Summary**: ${documents.length} total (${requiredCount} required, ${conditionalCount} conditional/applicant-specific, ${omitted.length} omission candidates)`;

  const sections: string[] = [];
  if (documents.length > 0) {
    sections.push(quickSummaryLine);
  }
  if (labelLang === "ja" && active.length > 0) {
    sections.push(
      "> **申請人側と受入企業側の役割分担**: 各項目の補足欄に `【申請人側】` `【受入企業側】` `【受入企業作成・申請人母国語確認＆署名】` を明記しています。契約・支援関連書類（参考様式第1-3号別紙・第1-5号・第1-6号・第1-17号）は申請人本人が理解できる言語で確認・署名が必要です。",
    );
  }
  if (table1AndRefs.length > 0) {
    sections.push(
      `### 必要書類 — 第1表・共通（申請人・雇用契約・支援計画）\n${table1AndRefs.map(line).join("\n")}`,
    );
  }
  if (table2.length > 0) {
    sections.push(
      `### 必要書類 — 第2表（特定技能所属機関・受入企業側）\n${table2.map(line).join("\n")}`,
    );
  }
  if (table3.length > 0) {
    sections.push(`### 必要書類 — 第3表・分野別固有書類\n${table3.map(line).join("\n")}`);
  }
  if (omitted.length > 0) {
    sections.push(
      `### 省略候補（区分・試験免除条件により提出省略可）\n${omitted.map(line).join("\n")}`,
    );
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

    try {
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
    } catch (error) {
      return toToolErrorResult(error, "list_visa_documents", lang);
    }
  },
);
