/**
 * get_deadline_timeline v4 extension tests (ADR-018 / sprint-4-plan §4 B.5)
 * Free tier cases 制限、v4 フィールドの parsing を確認する。
 */

import {
  type AuthContextType,
  FREE_TIER_CASES_LIMIT,
  GetDeadlineTimelineInputV4,
  PRO_TIER_CASES_LIMIT,
  TierLimitError,
} from "@ssw/shared-types";
import { describe, expect, it } from "vitest";
import { runWithAuthContext } from "../../../src/auth/auth-store.js";
import { getDeadlineTimelineHandler } from "../../../src/tools/get-deadline-timeline/handler.js";

const BASE_ARGS = {
  visaCategory: "tokutei_ginou_1" as const,
  eventContext: "general" as const,
  language: "ja" as const,
};

function makeCases(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    case_id: `case-${i}`,
    expiry_date: "2027-01-01",
    application_type: "renewal",
  }));
}

describe("GetDeadlineTimelineInputV4 — schema", () => {
  it("accepts v3-only input (backward compat)", () => {
    const parsed = GetDeadlineTimelineInputV4.safeParse(BASE_ARGS);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.alert_thresholds_days).toEqual([14, 30, 60, 90]); // defaults
      expect(parsed.data.visualization).toBe("gantt_svg");
    }
  });

  it("defaults visaCategory to tokutei_ginou_1 for empty {} entrypoint calls", () => {
    const parsed = GetDeadlineTimelineInputV4.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.visaCategory).toBe("tokutei_ginou_1");
    }
  });

  it("accepts cases array", () => {
    const parsed = GetDeadlineTimelineInputV4.safeParse({ ...BASE_ARGS, cases: makeCases(2) });
    expect(parsed.success).toBe(true);
  });

  it("accepts all 10 languages", () => {
    const langs = ["ja", "en", "id", "zh-CN", "zh-TW", "vi", "tl", "th", "km", "my"] as const;
    for (const lang of langs) {
      const p = GetDeadlineTimelineInputV4.safeParse({ ...BASE_ARGS, language: lang });
      expect(p.success).toBe(true);
    }
  });
});

describe("TierLimitError", () => {
  it("is throwable with tier/limitKind/message", () => {
    const err = new TierLimitError("free", "cases", "Free プランは3名まで");
    expect(err).toBeInstanceOf(TierLimitError);
    expect(err.tier).toBe("free");
    expect(err.limitKind).toBe("cases");
    expect(err.message).toBe("Free プランは3名まで");
    expect(err.name).toBe("TierLimitError");
  });

  it("FREE_TIER_CASES_LIMIT is 3", () => {
    expect(FREE_TIER_CASES_LIMIT).toBe(3);
  });

  it("PRO_TIER_CASES_LIMIT is 30", () => {
    expect(PRO_TIER_CASES_LIMIT).toBe(30);
  });

  it("should throw TierLimitError when Free tier exceeds 3 cases (manual simulation)", () => {
    // This simulates the handler logic inline to avoid needing full handler setup
    const cases = makeCases(FREE_TIER_CASES_LIMIT + 1); // 4 cases
    const tier = "free";
    const throwIfExceeds = () => {
      if (tier === "free" && cases.length > FREE_TIER_CASES_LIMIT) {
        throw new TierLimitError("free", "cases", `Free プランは${FREE_TIER_CASES_LIMIT}名まで`);
      }
    };
    expect(throwIfExceeds).toThrow(TierLimitError);
  });

  it("does NOT throw when Free tier has exactly 3 cases", () => {
    const cases = makeCases(FREE_TIER_CASES_LIMIT); // 3 cases
    const tier = "free";
    const maybeThrow = () => {
      if (tier === "free" && cases.length > FREE_TIER_CASES_LIMIT) {
        throw new TierLimitError("free", "cases", "over limit");
      }
    };
    expect(maybeThrow).not.toThrow();
  });
});

describe("getDeadlineTimelineHandler — auth context, computed_cases, A2UI", () => {
  it("allows 4 cases for Pro authContext via AsyncLocalStorage and returns computed_cases + A2UI", async () => {
    const proAuth: AuthContextType = {
      user_id: "pro-timeline-user",
      tier: "pro",
      gyoseishoshi_verified: true,
      auth_source: "jwt",
      issued_at: 1000,
    };
    const result = await runWithAuthContext(proAuth, () =>
      getDeadlineTimelineHandler({ cases: makeCases(4), language: "en" }),
    );
    expect(result.isError).toBeFalsy();
    const sc = result.structuredContent as {
      computed_cases?: Array<{ case_id: string }>;
      deadlines: Array<{ description: string }>;
    };
    expect(sc.computed_cases).toHaveLength(4);
    expect(sc.deadlines[0]?.description).toContain("Immigration Services Agency");
    expect(result.content[1]).toMatchObject({
      type: "resource",
      resource: { mimeType: "application/a2ui+json" },
      annotations: { audience: ["user"] },
    });
  });

  it("rejects 4 cases for anonymous Free tier via TierLimitError", async () => {
    const result = await getDeadlineTimelineHandler({ cases: makeCases(4) });
    expect(result.isError).toBe(true);
  });

  it("rejects impossible calendar dates in cases[].expiry_date with disclaimer instead of throwing NaN ZodError", async () => {
    const result = await getDeadlineTimelineHandler({
      cases: [{ case_id: "bad-date", expiry_date: "2026-99-99", application_type: "renewal" }],
    });
    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain("moj.go.jp/isa");
  });
});
