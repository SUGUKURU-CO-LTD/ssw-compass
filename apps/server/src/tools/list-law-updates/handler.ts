/**
 * list_law_updates handler (v4 §3.2 / Batch 7 SSOT / Batch 9 handler)
 * 制度変動カレンダーから active entries をフィルタして返す。
 * Batch 7 で確立した filterActiveLawUpdates + KNOWN_LAW_UPDATES_FIXTURE を使用。
 *
 * legalLevel: L0 (Free, anonymous OK)
 * PII: なし (制度情報のみ)
 */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  DISCLAIMER_BY_LANG,
  KNOWN_LAW_UPDATES_FIXTURE,
  LAW_UPDATES_DATASET_REVIEWED_DATE,
  ListLawUpdatesInput,
  type SupportedLanguage,
} from "@ssw/shared-types";
import { buildLawUpdatesA2ui } from "../../a2ui/index.js";
import { CACHE_TIERS, lawUpdatesCacheGeneration, withCacheMeta } from "../../cache.js";
import { filterActiveLawUpdates } from "../../law-updates/active-filter.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { toToolErrorResult } from "../tool-error.js";

function parseStrictIsoDateUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(isoDate);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMs;
}

export const listLawUpdatesHandler = instrumentTool(
  "list_law_updates",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    const args = ListLawUpdatesInput.parse(rawArgs);
    const lang = args.language as SupportedLanguage;
    const disclaimer = DISCLAIMER_BY_LANG[lang];
    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "list_law_updates", reason: "pii_blocked", findings: piiCheck.types },
        "pii_blocked",
      );
      return {
        isError: true,
        content: [
          {
            type: "text",
            // 全レスポンス (エラーパス含む) に免責を含める (.cursor/rules/tools.mdc)
            text:
              "個人情報 (在留番号・パスポート番号・マイナンバー等) は入力できません。" +
              `一般的な質問のみ受け付けます。\n\n${disclaimer}`,
          },
        ],
        structuredContent: errorStructuredContent(
          "list_law_updates",
          disclaimer,
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    const t0 = performance.now();

    // active entries のみ取得
    let entries = filterActiveLawUpdates(KNOWN_LAW_UPDATES_FIXTURE);

    // category フィルタ
    if (args.category !== "all") {
      entries = entries.filter((e) => e.category === args.category);
    }

    // affecting_role フィルタ
    if (args.affecting_role !== "all") {
      entries = entries.filter((e) =>
        e.affecting_roles.includes(
          args.affecting_role as Exclude<typeof args.affecting_role, "all">,
        ),
      );
    }

    // since フィルタ
    if (args.since !== undefined) {
      const sinceMs = parseStrictIsoDateUtcMs(args.since);
      if (sinceMs === null) {
        return toToolErrorResult(
          {
            userMessage: `指定日（since: "${args.since}"）が実在する暦日（YYYY-MM-DD）ではありません。`,
          },
          "list_law_updates",
          lang,
        );
      }
      entries = entries.filter((e) => {
        if (e.effective_date === "TBD") return false;
        return new Date(e.effective_date).getTime() >= sinceMs;
      });
    }

    // limit
    entries = entries.slice(0, args.limit);

    logger.info(
      {
        tool: "list_law_updates",
        duration_ms: performance.now() - t0,
        count: entries.length,
        category: args.category,
        lang: args.language,
      },
      "list_law_updates_ok",
    );

    const asOf = new Date().toISOString();

    const structured = {
      updates: entries,
      asOf,
      datasetReviewedDate: LAW_UPDATES_DATASET_REVIEWED_DATE,
      disclaimer,
    };

    return withCacheMeta(
      {
        content: [
          {
            type: "text",
            text:
              `${entries.length}件の制度変動情報 (${args.language})\n` +
              entries
                .map(
                  (e) =>
                    `・${e.title_ja} (${e.effective_date}) — ${e.impact_severity.toUpperCase()}`,
                )
                .join("\n") +
              // データの鮮度を利用者に明示する (社内運用時の判断材料)。
              // Surface dataset freshness so internal staff can judge recency.
              // Tampilkan kesegaran data agar staf dapat menilai kemutakhiran.
              `\n\nデータ最終確認日: ${LAW_UPDATES_DATASET_REVIEWED_DATE} (一次ソース突合)` +
              `\n\n${disclaimer}`,
          },
          ...tryBuildA2uiContent(
            "list_law_updates",
            buildLawUpdatesA2ui,
            structured,
            args.language,
          ),
        ],
        structuredContent: structured,
      },
      {
        ...CACHE_TIERS.B_PUBLIC_HOUR,
        cacheGeneration: lawUpdatesCacheGeneration(LAW_UPDATES_DATASET_REVIEWED_DATE),
      },
    );
  },
);
