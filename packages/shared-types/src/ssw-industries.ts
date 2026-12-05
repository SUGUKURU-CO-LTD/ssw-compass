/**
 * 特定技能の対象分野定数
 * SSW industry constants for specified skilled worker (特定技能) program
 * Konstanta industri untuk program pekerja berketerampilan khusus (特定技能)
 *
 * Source: 出入国在留管理庁 moj.go.jp/isa/applications/ssw/
 * Confirmed: 2026-12-05 against specifiedskilledworker.html, nyuukokukanri07_00201.html,
 * and the 2026-01-23 Cabinet Decision.
 * Active application forms: 18 fields (including linen supply [2026-06-01] and logistics warehouse [2026-10-01]).
 * Designated but pending activation: resource circulation (supplementary standards notice published 2026-07-30; awaiting Table 3 forms).
 *
 * Naming: Does NOT embed the count in the constant name (SSW_INDUSTRIES_ACTIVE,
 * not SSW_16_INDUSTRIES). Count-free name is resilient to future field additions.
 * See ADR-017 for expansion policy.
 *
 * 命名規則: 分野数を定数名に含めない (SSW_INDUSTRIES_ACTIVE / SSW_16_INDUSTRIES 不可)
 * 将来の分野追加時に rename 不要。ADR-017 を参照。
 */

export const SSW_INDUSTRIES_ACTIVE = [
  // ── 2019年度 創設時の 12 分野 ──────────────────────────────────────────
  "nursing_care", // 介護
  "building_cleaning", // ビルクリーニング
  "linen_supply", // リネンサプライ (2026-06-01 提出書類・運用要領反映)
  "industrial_products_manufacturing", // 工業製品製造業 (旧:素形材・産業機械・電気電子情報関連の3分野を2022年統合)
  "construction", // 建設
  "shipbuilding", // 造船・舶用工業
  "automobile_maintenance", // 自動車整備
  "aviation", // 航空
  "accommodation", // 宿泊
  "agriculture", // 農業
  "fishery", // 漁業
  "food_manufacturing", // 飲食料品製造業
  "food_service", // 外食業
  // ── 2024年3月29日 閣議決定 追加 4 分野 ─────────────────────────────────
  "automobile_transportation", // 自動車運送業 (トラック・バス・タクシー)
  "railway", // 鉄道
  "forestry", // 林業
  "wood_products", // 木材産業
  // ── 2026年1月23日 閣議決定 追加分野（申請様式・運用要領公開済み） ──────
  "logistics_warehouse", // 物流倉庫 (2026-09-18 要領別冊制定・2026-10-01 受入開始・第3表の10掲載)
] as const;

export type SswIndustry = (typeof SSW_INDUSTRIES_ACTIVE)[number];

/**
 * 閣議決定済みだが、入管庁の分野別申請様式への反映を待つ分野。
 * Cabinet-designated fields awaiting activation in the ISA application-form catalog.
 * Bidang yang telah ditetapkan kabinet tetapi masih menunggu aktivasi pada katalog formulir ISA.
 *
 * 資源循環は上乗せ基準告示が 2026-07-30 に掲載済みだが、2026-12-05 時点で
 * 運用要領別冊および第3表の分野別申請様式一覧には未掲載。
 */
export const SSW_INDUSTRIES_PENDING_ACTIVATION = ["resource_circulation"] as const;

export type PendingSswIndustry = (typeof SSW_INDUSTRIES_PENDING_ACTIVATION)[number];

/** 2026-01-23 閣議決定による特定産業分野19分野。 */
export const SSW_INDUSTRIES_DESIGNATED = [
  ...SSW_INDUSTRIES_ACTIVE,
  ...SSW_INDUSTRIES_PENDING_ACTIVATION,
] as const;

export type DesignatedSswIndustry = (typeof SSW_INDUSTRIES_DESIGNATED)[number];

/**
 * 労働者派遣形態が認められる分野 (2分野のみ)
 * Industries where staff dispatch (労働者派遣) is permitted
 * Industri yang mengizinkan penyaluran tenaga kerja (haken)
 *
 * Basis: 特定技能制度 派遣形態容認は農業・漁業の2分野のみ (v4 §0 判断 E / v4 §5.1)
 * All other active industries: 直接雇用のみ (direct employment only)
 * Expansion requires new ADR superseding ADR-017.
 */
export const DISPATCH_ALLOWED_INDUSTRIES = [
  "agriculture",
  "fishery",
] as const satisfies readonly SswIndustry[];

export type DispatchAllowedIndustry = (typeof DISPATCH_ALLOWED_INDUSTRIES)[number];

/**
 * 特定技能2号が設定されている特定産業分野（11分野）
 * Industries where Specified Skilled Worker (ii) (特定技能2号) is established (11 fields)
 *
 * Basis: 出入国在留管理庁 moj.go.jp/isa/applications/status/specifiedskilledworker.html
 * - 介護（nursing_care）は専門的・技術的分野の在留資格「介護」（介護福祉士国家資格取得）が
 *   独立して存在するため特定技能2号の対象外。
 * - 2024年追加4分野（自動車運送業・鉄道・林業・木材産業）および2026年追加2分野
 *   （リネンサプライ・物流倉庫）は特定技能1号のみ対象。
 */
export const SSW2_ELIGIBLE_INDUSTRIES = [
  "building_cleaning",
  "industrial_products_manufacturing",
  "construction",
  "shipbuilding",
  "automobile_maintenance",
  "aviation",
  "accommodation",
  "agriculture",
  "fishery",
  "food_manufacturing",
  "food_service",
] as const satisfies readonly SswIndustry[];

export type Ssw2EligibleIndustry = (typeof SSW2_ELIGIBLE_INDUSTRIES)[number];

/**
 * 特定技能1号のみが設定されている分野（特定技能2号の対象外・7分野）
 * Industries limited to Specified Skilled Worker (i) only (7 active fields)
 */
export const SSW1_ONLY_INDUSTRIES = [
  "nursing_care",
  "linen_supply",
  "automobile_transportation",
  "railway",
  "logistics_warehouse",
  "forestry",
  "wood_products",
] as const satisfies readonly SswIndustry[];

export type Ssw1OnlyIndustry = (typeof SSW1_ONLY_INDUSTRIES)[number];

const SSW2_ELIGIBLE_SET: ReadonlySet<string> = new Set<string>(SSW2_ELIGIBLE_INDUSTRIES);

export function isSsw2EligibleIndustry(industry: string): industry is Ssw2EligibleIndustry {
  return SSW2_ELIGIBLE_SET.has(industry);
}
