import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { DISCLAIMER_BY_LANG, isVertexGrounded, SearchVisaInputV4 } from "@ssw/shared-types";
import { buildSearchVisaA2ui } from "../../a2ui/index.js";
import { CACHE_TIERS, withCacheMeta } from "../../cache.js";
import { routeForIndustry } from "../../industry-routing.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { sanitizeRetrievedSnippet } from "../../safety/output-sanitizer.js";
import { vertexSearch } from "../../vertex.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { toToolErrorResult } from "../tool-error.js";
import { buildQuery, SearchVisaOutput } from "./schema.js";

/**
 * 検索結果をタイトル + 一次ソースリンクの箇条書き Markdown に整形する。
 * スニペットは structuredContent 側にあるため、text content では省略し
 * トークンを節約する (Anthropic Software Directory Policy B: token-frugal)。
 * Formats search results as a bulleted Markdown list of title + primary-source
 * link. Snippets live in structuredContent; text content omits them to stay
 * token-frugal per the Anthropic Software Directory Policy (item B).
 * Memformat hasil pencarian sebagai daftar Markdown berupa judul + tautan
 * sumber utama, hemat token.
 */
function formatSearchResultsMarkdown(
  results: readonly { title: string; sourceUrl: string }[],
): string {
  return results.map((r) => `- [${r.title}](${r.sourceUrl})`).join("\n");
}

export const searchVisa = instrumentTool(
  "search_visa",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    // v4 schema (10言語 + response_style + enable_followup_suggestions)
    // extends v3 — backward compatible
    const args = SearchVisaInputV4.parse(rawArgs);

    const disclaimer = DISCLAIMER_BY_LANG[args.language];

    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "search_visa", reason: "pii_blocked", findings: piiCheck.types },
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
          "search_visa",
          disclaimer,
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    // ADR-018: Vertex grounding is fully supported for ja/en/id only in Sprint 4.
    // For the other 7 languages we still query (best-effort) but log a note.
    if (!isVertexGrounded(args.language)) {
      logger.info(
        { tool: "search_visa", language: args.language, event: "non_grounded_language" },
        "non_grounded_language_query",
      );
    }

    const t0 = performance.now();
    const route = routeForIndustry(args.industry);
    let grounded: Awaited<ReturnType<typeof vertexSearch>>;
    try {
      grounded = await vertexSearch({
        // buildQuery uses category/industry/yearMonth only — language field is irrelevant
        query: buildQuery({ ...args, language: "ja" as const }),
        datastore: "visa_legal",
        confidenceThreshold: 0.7,
        sourceAllowlist: route.sourceAllowlist,
        preferredMinistries: route.preferredMinistries,
        preferredTags: route.preferredTags,
        dataStoreGroup: route.dataStoreGroup,
        maxChunks: 5,
      });
    } catch (error) {
      // Vertex API 障害等を安全なエラー結果に変換 (未処理 rejection を防止)。
      return toToolErrorResult(error, "search_visa", args.language);
    }

    if (grounded.chunks.length === 0) {
      logger.info(
        { tool: "search_visa", duration_ms: performance.now() - t0, result_count: 0 },
        "search_visa_empty",
      );
      const emptyPayload = SearchVisaOutput.parse({
        results: [],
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
                "公式情報源で該当する内容が見つかりませんでした。" +
                "出入国在留管理庁公式サイト (https://www.moj.go.jp/isa/) をご確認ください。" +
                `\n\n${disclaimer}`,
            },
            ...tryBuildA2uiContent("search_visa", buildSearchVisaA2ui, emptyPayload, args.language),
          ],
          // outputSchema 検証 (SDK validateToolOutput) のため空結果でも structuredContent を返す。
          // Empty results still need structuredContent because the SDK validates it against outputSchema.
          // Hasil kosong tetap memerlukan structuredContent karena SDK memvalidasinya terhadap outputSchema.
          structuredContent: emptyPayload,
        },
        CACHE_TIERS.A_PUBLIC_DAY,
      );
    }

    const sanitizedChunks = grounded.chunks.map((c) => {
      const result = sanitizeRetrievedSnippet(c.snippet);
      if (result.flagged) {
        logger.warn(
          {
            tool: "search_visa",
            event: "retrieved_content_sanitized",
            doc_id: c.docId,
            reasons: result.reasons,
          },
          "retrieved_content_sanitized",
        );
      }
      return { ...c, snippet: result.safe };
    });

    const payload = SearchVisaOutput.parse({
      results: sanitizedChunks.slice(0, 5).map((c) => ({
        title: c.title,
        snippet: c.snippet,
        sourceUrl: c.uri,
        sourceType: "primary_source",
        sourceDate: c.publishedAt,
        confidence: c.confidence,
      })),
      disclaimer,
      asOf: new Date().toISOString().slice(0, 10),
    });

    logger.info(
      {
        tool: "search_visa",
        duration_ms: performance.now() - t0,
        result_count: payload.results.length,
        status: "ok",
      },
      "search_visa_ok",
    );

    return withCacheMeta(
      {
        content: [
          {
            type: "text",
            text:
              `### ${payload.results.length}件の公式情報源 (${payload.asOf}時点)\n\n` +
              `${formatSearchResultsMarkdown(payload.results)}\n\n${payload.disclaimer}`,
          },
          ...tryBuildA2uiContent("search_visa", buildSearchVisaA2ui, payload, args.language),
        ],
        structuredContent: payload,
      },
      CACHE_TIERS.A_PUBLIC_DAY,
    );
  },
);
