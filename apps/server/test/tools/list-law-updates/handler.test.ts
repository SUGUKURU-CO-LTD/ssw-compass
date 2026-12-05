/**
 * list_law_updates handler tests (Batch 9 / sprint-4-plan §4 B.5)
 * fixture の entries がフィルタリングされて返ることを確認。
 */

import { describe, expect, it } from "vitest";
import { listLawUpdatesHandler } from "../../../src/tools/list-law-updates/handler.js";

describe("list_law_updates handler — basic", () => {
  it("returns active entries with default args", async () => {
    const result = await listLawUpdatesHandler({});
    expect(result.isError).toBeFalsy();
    const content = result.structuredContent as {
      updates: unknown[];
      asOf: string;
      disclaimer: string;
    };
    expect(Array.isArray(content.updates)).toBe(true);
    expect(content.updates.length).toBeGreaterThan(0);
    expect(typeof content.disclaimer).toBe("string");
  });

  it("filters by category immigration_act", async () => {
    const result = await listLawUpdatesHandler({ category: "immigration_act" });
    const content = result.structuredContent as { updates: { category: string }[] };
    for (const u of content.updates) {
      expect(u.category).toBe("immigration_act");
    }
  });

  it("respects limit=1", async () => {
    const result = await listLawUpdatesHandler({ limit: 1 });
    const content = result.structuredContent as { updates: unknown[] };
    expect(content.updates.length).toBeLessThanOrEqual(1);
  });

  it("returns disclaimer in Japanese by default", async () => {
    const result = await listLawUpdatesHandler({});
    const content = result.structuredContent as { disclaimer: string };
    expect(content.disclaimer).toContain("行政書士");
  });

  it("result text includes active entry titles and the Oct 1, 2026 fee overhaul", async () => {
    const result = await listLawUpdatesHandler({ category: "fee_revision" });
    expect(typeof result.content[0]?.text).toBe("string");
    expect((result.content[0] as { text: string }).text).toContain("手数料");
    const content = result.structuredContent as {
      updates: Array<{ id: string; source_urls: string[]; summary_ja: string }>;
    };
    const octFee = content.updates.find((u) => u.id === "FY2026-october-fee-overhaul");
    expect(octFee).toBeDefined();
    expect(octFee?.source_urls).toContain("https://www.moj.go.jp/isa/01_00644.html");
    expect(octFee?.summary_ja).toContain("33,000円");
    expect(octFee?.summary_ja).toContain("27,000円");
  });

  it("publishes active 2026 Gyoseishoshi Act 19 amendment but not future 2027 entries", async () => {
    const result = await listLawUpdatesHandler({ category: "immigration_act" });
    const content = result.structuredContent as { updates: { id: string }[] };
    const ids = content.updates.map((u) => u.id);
    expect(ids).toContain("FY2026-gyoseishoshi-act-19-amendment");
    expect(ids).not.toContain("FY2027-immigration-act-73-2-stricter");
    expect(ids).not.toContain("FY2027-ikusei-shuro-launch");
  });

  it("output shape matches ListLawUpdatesOutput structure", async () => {
    const result = await listLawUpdatesHandler({});
    const content = result.structuredContent as Record<string, unknown>;
    expect(content).toHaveProperty("updates");
    expect(content).toHaveProperty("asOf");
    expect(content).toHaveProperty("disclaimer");
  });

  it("adds public cache metadata with a law-update generation", async () => {
    const result = await listLawUpdatesHandler({});
    expect(result._meta?.["cacheScope"]).toBe("public");
    expect(result._meta?.["ttlMs"]).toBe(3_600_000);
    expect(result._meta?.["cacheGeneration"]).toBe("law-updates-2026-12-05");
  });

  it("rejects impossible calendar dates in since with isError + disclaimer", async () => {
    const result = await listLawUpdatesHandler({ since: "2026-99-99" });
    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain("行政書士");
  });
});
