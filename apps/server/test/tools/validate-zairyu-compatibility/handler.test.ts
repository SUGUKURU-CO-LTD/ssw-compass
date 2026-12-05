/**
 * validate_zairyu_compatibility tests (ADR-014 H06 / sprint-4-plan §4 B.5)
 */

import { describe, expect, it } from "vitest";
import { validateZairyuCompatibilityHandler } from "../../../src/tools/validate-zairyu-compatibility/handler.js";

const FUTURE_DATE = new Date();
FUTURE_DATE.setFullYear(FUTURE_DATE.getFullYear() + 2);
const FUTURE = FUTURE_DATE.toISOString().slice(0, 10);

const PAST_DATE = new Date();
PAST_DATE.setDate(PAST_DATE.getDate() - 1);
const PAST = PAST_DATE.toISOString().slice(0, 10);

describe("validate_zairyu_compatibility", () => {
  it("tokutei_ginou_1 + agriculture + valid expiry → OK", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "agriculture",
      intended_task: "野菜の栽培・収穫",
      expiry_date: FUTURE,
    });
    const sc = result.structuredContent as {
      compatibility: string;
      escalate_to_professional: boolean;
    };
    expect(sc.compatibility).toBe("OK");
    expect(sc.escalate_to_professional).toBe(false);
  });

  it("ryugaku + agriculture → ILLEGAL (就労不可)", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "ryugaku",
      intended_industry: "agriculture",
      intended_task: "農業",
      expiry_date: FUTURE,
    });
    const sc = result.structuredContent as {
      compatibility: string;
      escalate_to_professional: boolean;
      legal_basis: string[];
    };
    expect(sc.compatibility).toBe("ILLEGAL");
    expect(sc.escalate_to_professional).toBe(true);
    expect(sc.legal_basis).toContain("入管法 §73-2");
  });

  it("kazoku_taizai + construction → ILLEGAL", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "kazoku_taizai",
      intended_industry: "construction",
      intended_task: "建設作業",
      expiry_date: FUTURE,
    });
    const sc = result.structuredContent as { compatibility: string };
    expect(sc.compatibility).toBe("ILLEGAL");
  });

  it("expired expiry_date → ILLEGAL (オーバーステイ)", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "agriculture",
      intended_task: "農業",
      expiry_date: PAST,
    });
    const sc = result.structuredContent as { compatibility: string };
    expect(sc.compatibility).toBe("ILLEGAL");
  });

  it("ILLEGAL output includes escalate_to_professional=true", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "ryugaku",
      intended_industry: "agriculture",
      intended_task: "農業",
      expiry_date: FUTURE,
    });
    const sc = result.structuredContent as { escalate_to_professional: boolean };
    expect(sc.escalate_to_professional).toBe(true);
  });

  it("result includes disclaimer", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "fishery",
      intended_task: "漁業",
      expiry_date: FUTURE,
    });
    const sc = result.structuredContent as { disclaimer: string };
    expect(sc.disclaimer).toContain("moj.go.jp/isa");
  });

  it("response content text includes compatibility result and A2UI EmbeddedResource", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "agriculture",
      intended_task: "農業",
      expiry_date: FUTURE,
    });
    expect((result.content[0] as { text: string }).text).toContain("OK");
    expect(result.content[1]).toMatchObject({
      type: "resource",
      resource: { mimeType: "application/a2ui+json" },
      annotations: { audience: ["user"] },
    });
  });

  it("matches Japanese subcategory hints like 農業/耕種 without false-positive warning", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      zairyu_status_subcategory: "農業/耕種",
      intended_industry: "agriculture",
      intended_task: "野菜の栽培",
      expiry_date: FUTURE,
    });
    const sc = result.structuredContent as { compatibility: string };
    expect(sc.compatibility).toBe("OK");
  });

  it("treats past expiry_date with renewal_application_accepted=true as WARNING (特例期間 §20-6)", async () => {
    const result = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "agriculture",
      intended_task: "農業",
      expiry_date: PAST,
      renewal_application_accepted: true,
    });
    const sc = result.structuredContent as {
      compatibility: string;
      legal_basis: string[];
      escalate_to_professional: boolean;
    };
    expect(sc.compatibility).toBe("WARNING");
    expect(sc.escalate_to_professional).toBe(true);
    expect(sc.legal_basis).toContain("入管法 §20-6（特例期間）");
  });

  it("flags dispatch employment in non-agriculture/fishery industries as ILLEGAL", async () => {
    const okDispatch = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "agriculture",
      intended_task: "農作業",
      expiry_date: FUTURE,
      employment_type: "dispatch",
    });
    expect((okDispatch.structuredContent as { compatibility: string }).compatibility).toBe("OK");

    const badDispatch = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "construction",
      intended_task: "建設作業",
      expiry_date: FUTURE,
      employment_type: "dispatch",
    });
    const sc = badDispatch.structuredContent as {
      compatibility: string;
      legal_basis: string[];
      escalate_to_professional: boolean;
    };
    expect(sc.compatibility).toBe("ILLEGAL");
    expect(sc.escalate_to_professional).toBe(true);
    expect(sc.legal_basis).toContain("入管法 §73-2");
  });

  it("flags tokutei_ginou_2 in SSW-1-only sectors (nursing_care, logistics_warehouse) and home-visit nursing care or gijinkoku/ginou_jisshu mismatches as WARNING", async () => {
    const ssw2Nursing = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_2",
      intended_industry: "nursing_care",
      intended_task: "身体介護",
      expiry_date: FUTURE,
    });
    expect((ssw2Nursing.structuredContent as { compatibility: string }).compatibility).toBe(
      "WARNING",
    );
    expect((ssw2Nursing.content[0] as { text: string }).text).toContain("介護福祉士");

    const visitCare = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "nursing_care",
      intended_task: "訪問介護サービス",
      expiry_date: FUTURE,
    });
    expect((visitCare.structuredContent as { compatibility: string }).compatibility).toBe(
      "WARNING",
    );
    expect((visitCare.content[0] as { text: string }).text).toContain("適合確認書");

    const gijinkokuFactory = await validateZairyuCompatibilityHandler({
      zairyu_status: "gijinkoku",
      intended_industry: "food_manufacturing",
      intended_task: "弁当製造ライン作業",
      expiry_date: FUTURE,
    });
    expect((gijinkokuFactory.structuredContent as { compatibility: string }).compatibility).toBe(
      "WARNING",
    );
  });

  it("rejects impossible calendar dates (e.g. 2026-99-99 or 2026-02-31) with isError + disclaimer instead of returning OK", async () => {
    for (const badDate of ["2026-99-99", "2026-02-31"]) {
      const res = await validateZairyuCompatibilityHandler({
        zairyu_status: "tokutei_ginou_1",
        intended_industry: "agriculture",
        intended_task: "耕種農業",
        expiry_date: badDate,
      });
      expect(res.isError, badDate).toBe(true);
      expect((res.content[0] as { text: string }).text, badDate).toContain("moj.go.jp/isa");
    }
  });

  it("flags shokuro_taishi, other statuses, adult entertainment tasks, and N3/Class-2 transport tasks", async () => {
    const designated = await validateZairyuCompatibilityHandler({
      zairyu_status: "shokuro_taishi",
      intended_industry: "nursing_care",
      intended_task: "介護業務",
      expiry_date: FUTURE,
    });
    expect((designated.structuredContent as { compatibility: string }).compatibility).toBe(
      "WARNING",
    );
    expect(
      (designated.structuredContent as { escalate_to_professional: boolean })
        .escalate_to_professional,
    ).toBe(true);

    const otherStatus = await validateZairyuCompatibilityHandler({
      zairyu_status: "other",
      intended_industry: "nursing_care",
      intended_task: "介護業務",
      expiry_date: FUTURE,
    });
    expect((otherStatus.structuredContent as { compatibility: string }).compatibility).toBe(
      "WARNING",
    );

    const adultEnt = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "food_service",
      intended_task: "キャバクラでの接待飲食接客",
      expiry_date: FUTURE,
    });
    expect((adultEnt.structuredContent as { compatibility: string }).compatibility).toBe("ILLEGAL");

    const railwayStaff = await validateZairyuCompatibilityHandler({
      zairyu_status: "tokutei_ginou_1",
      intended_industry: "railway",
      intended_task: "駅の運輸係員業務",
      expiry_date: FUTURE,
    });
    expect((railwayStaff.structuredContent as { compatibility: string }).compatibility).toBe(
      "WARNING",
    );
    expect((railwayStaff.content[0] as { text: string }).text).toContain("N3");
  });
});
