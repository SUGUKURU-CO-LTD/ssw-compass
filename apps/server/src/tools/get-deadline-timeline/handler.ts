import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  type ComputedDeadlineCase,
  DISCLAIMER_BY_LANG,
  FREE_TIER_CASES_LIMIT,
  GetDeadlineTimelineInputV4,
  PRO_TIER_CASES_LIMIT,
  TierLimitError,
  toUILanguage,
} from "@ssw/shared-types";
import { buildDeadlineTimelineA2ui } from "../../a2ui/index.js";
import { getRequestAuthContext } from "../../auth/auth-store.js";
import { CACHE_TIERS, withCacheMeta } from "../../cache.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { sanitizeRetrievedSnippet } from "../../safety/output-sanitizer.js";
import { vertexSearch } from "../../vertex.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { toToolErrorResult } from "../tool-error.js";
import { computeTimeline } from "./deadline-calc.js";
import { buildTimelineQuery, GetDeadlineTimelineOutput } from "./schema.js";

type DeadlineForMarkdown = {
  label: Record<"ja" | "en" | "id", string>;
  relativeLabel: Record<"ja" | "en" | "id", string>;
  dueBy?: string | undefined;
  relatedForms?: readonly { title: string; sourceUrl: string }[] | undefined;
};

/**
 * 期限を時系列の箇条書き Markdown に整形する。期限年月 (dueBy) が計算できる
 * 場合は明示し、関連様式があればリンクを添える。
 * Formats deadlines as a chronological Markdown list, showing the computed
 * due year-month when available and linking related forms.
 * Memformat tenggat sebagai daftar Markdown kronologis, menampilkan
 * tahun-bulan tenggat bila tersedia dan tautan formulir terkait.
 */
function formatDeadlinesMarkdown(
  deadlines: readonly DeadlineForMarkdown[],
  labelLang: "ja" | "en" | "id",
): string {
  return deadlines
    .map((d) => {
      const due = d.dueBy !== undefined ? ` (${d.dueBy})` : "";
      const forms =
        d.relatedForms !== undefined && d.relatedForms.length > 0
          ? `\n  ${d.relatedForms.map((f) => `- [${f.title}](${f.sourceUrl})`).join("\n  ")}`
          : "";
      return `- **${d.label[labelLang]}**${due} — ${d.relativeLabel[labelLang]}${forms}`;
    })
    .join("\n");
}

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

function subtractThreeMonthsIsoDate(isoDate: string): string {
  const parts = isoDate.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const targetMonthIndex = year * 12 + (month - 1) - 3;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = (targetMonthIndex % 12) + 1;
  const maxDayInMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDayInMonth);
  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

function computeCaseDeadlines(
  cases: ReadonlyArray<{ case_id: string; expiry_date: string; application_type: string }>,
  thresholds: readonly number[],
  now: Date = new Date(),
): ComputedDeadlineCase[] {
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const sortedThresholds = [...thresholds].sort((a, b) => a - b);
  return cases.map((item) => {
    const expiryUtcMs = Date.parse(`${item.expiry_date}T00:00:00Z`);
    const daysRemaining = Math.floor((expiryUtcMs - todayUtcMs) / 86_400_000);
    const triggeredThresholds = sortedThresholds.filter((t) => daysRemaining <= t);
    const status: ComputedDeadlineCase["status"] =
      daysRemaining < 0
        ? "expired"
        : daysRemaining <= 14
          ? "urgent"
          : daysRemaining <= 90
            ? "window_open"
            : "upcoming";
    return {
      case_id: item.case_id,
      expiry_date: item.expiry_date,
      application_type: item.application_type,
      days_remaining: daysRemaining,
      renewal_earliest_date: subtractThreeMonthsIsoDate(item.expiry_date),
      triggered_thresholds: triggeredThresholds,
      status,
    };
  });
}

export const getDeadlineTimelineHandler = instrumentTool(
  "get_deadline_timeline",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    // v4 schema (10言語 + cases + alert_thresholds_days + visualization)
    const args = GetDeadlineTimelineInputV4.parse(rawArgs);

    // ADR-014 §Per-call escalation: legalLevel stays L1 (no escalation needed here)
    // Free tier: cases.length <= FREE_TIER_CASES_LIMIT (3)
    // Pro tier:  cases.length <= PRO_TIER_CASES_LIMIT (30)
    // Business:  unlimited
    if (args.cases !== undefined && args.cases.length > 0) {
      const invalidCase = args.cases.find((c) => parseStrictIsoDateUtcMs(c.expiry_date) === null);
      if (invalidCase !== undefined) {
        return toToolErrorResult(
          {
            userMessage: `ケース「${invalidCase.case_id}」の expiry_date（"${invalidCase.expiry_date}"）が実在する暦日（YYYY-MM-DD）ではありません。`,
          },
          "get_deadline_timeline",
          args.language,
        );
      }
      // auth from AsyncLocalStorage request context — anonymous = free tier
      const authContext = getRequestAuthContext();
      const tier = authContext.tier;

      if (tier === "free" && args.cases.length > FREE_TIER_CASES_LIMIT) {
        // Tier 制限は想定済みの制御エラー: 利用者向けメッセージ + 免責を返す。
        return toToolErrorResult(
          new TierLimitError(
            "free",
            "cases",
            `Free プランでは在留期限ダッシュボードは${FREE_TIER_CASES_LIMIT}名までです。Pro なら${PRO_TIER_CASES_LIMIT}名まで管理できます。`,
          ),
          "get_deadline_timeline",
          args.language,
        );
      }
      if (tier === "pro" && args.cases.length > PRO_TIER_CASES_LIMIT) {
        return toToolErrorResult(
          new TierLimitError(
            "pro",
            "cases",
            `Pro プランでは在留期限ダッシュボードは${PRO_TIER_CASES_LIMIT}名までです。Business なら無制限です。`,
          ),
          "get_deadline_timeline",
          args.language,
        );
      }
    }

    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "get_deadline_timeline", reason: "pii_blocked", findings: piiCheck.types },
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
              `一般的な質問のみ受け付けます。\n\n${DISCLAIMER_BY_LANG[args.language]}`,
          },
        ],
        structuredContent: errorStructuredContent(
          "get_deadline_timeline",
          DISCLAIMER_BY_LANG[args.language],
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    const t0 = performance.now();
    const uiLang = toUILanguage(args.language);
    // computeTimeline / buildTimelineQuery use visaCategory/eventContext/referenceYearMonth
    const v3Args = { ...args, language: uiLang };
    const deadlines = computeTimeline(v3Args);
    const computedCases =
      args.cases !== undefined && args.cases.length > 0
        ? computeCaseDeadlines(args.cases, args.alert_thresholds_days)
        : undefined;

    let grounded: Awaited<ReturnType<typeof vertexSearch>>;
    try {
      grounded = await vertexSearch({
        query: buildTimelineQuery(v3Args),
        datastore: "visa_legal",
        confidenceThreshold: 0.7,
        sourceAllowlist: ["*.go.jp"],
        dataStoreGroup: "visa_legal_core",
      });
    } catch (error) {
      // Vertex API 障害等を安全なエラー結果に変換 (未処理 rejection を防止)。
      return toToolErrorResult(error, "get_deadline_timeline", args.language);
    }

    const sanitizedReferences = grounded.chunks.map((c) => {
      const result = sanitizeRetrievedSnippet(c.snippet);
      if (result.flagged) {
        logger.warn(
          {
            tool: "get_deadline_timeline",
            event: "retrieved_content_sanitized",
            doc_id: c.docId,
            reasons: result.reasons,
          },
          "retrieved_content_sanitized",
        );
      }
      return {
        title: c.title,
        sourceUrl: c.uri,
        sourceType: "primary_source" as const,
        sourceDate: c.publishedAt,
        confidence: c.confidence,
      };
    });

    const payload = GetDeadlineTimelineOutput.parse({
      deadlines,
      ...(computedCases === undefined ? {} : { computed_cases: computedCases }),
      references: sanitizedReferences,
      disclaimer: DISCLAIMER_BY_LANG[args.language],
      asOf: new Date().toISOString().slice(0, 10),
    });

    logger.info(
      {
        tool: "get_deadline_timeline",
        duration_ms: performance.now() - t0,
        visa_category: args.visaCategory,
        event_context: args.eventContext,
        deadline_count: payload.deadlines.length,
        status: "ok",
      },
      "get_deadline_timeline_ok",
    );

    // DeadlineEntry.label has ja/en/id keys only; fall back to "en" for new languages
    const labelLang = (["ja", "en", "id"] as const).includes(args.language as "ja" | "en" | "id")
      ? (args.language as "ja" | "en" | "id")
      : "en";

    const summaryLines = formatDeadlinesMarkdown(payload.deadlines, labelLang);
    const casesMarkdown =
      computedCases !== undefined && computedCases.length > 0
        ? `\n\n### ケース別在留期限サマリー\n${computedCases
            .map(
              (c) =>
                `- **${c.case_id}** (${c.application_type}): 期限 ${c.expiry_date} (残${c.days_remaining}日 / 更新開始目安 ${c.renewal_earliest_date} / ${c.status})`,
            )
            .join("\n")}`
        : "";

    return withCacheMeta(
      {
        content: [
          {
            type: "text",
            text: `### 期限タイムライン (${payload.asOf}時点)\n\n${summaryLines}${casesMarkdown}\n\n${payload.disclaimer}`,
          },
          ...tryBuildA2uiContent(
            "get_deadline_timeline",
            buildDeadlineTimelineA2ui,
            payload,
            args.language,
          ),
        ],
        structuredContent: payload,
      },
      CACHE_TIERS.C_PRIVATE_NO_STORE,
    );
  },
);
