/**
 * 制度変動カレンダー — Single Source of Truth (sprint-4-plan §3.5 / v4 §3.2 / v4 §6.1)
 * Law updates calendar — Single Source of Truth
 * Kalender pembaruan undang-undang — Sumber Kebenaran Tunggal
 *
 * §3.2 の ListLawUpdatesInput と §6.1 の KNOWN_LAW_UPDATES_FIXTURE は
 * 両方ともここから import する。
 * Both §3.2 ListLawUpdatesInput and §6.1 KNOWN_LAW_UPDATES_FIXTURE import from here.
 * Keduanya §3.2 ListLawUpdatesInput dan §6.1 KNOWN_LAW_UPDATES_FIXTURE diimpor dari sini.
 *
 * Interface Freeze (sprint-4-plan §3.5): LawUpdate shape と enum は Sprint 4 全期間不変。
 *
 * Sprint 4 は fixture ハードコード。Sprint 5 で Vertex AI Search ingestion に移行予定。
 * Sprint 4 uses hardcoded fixture. Sprint 5 migrates to Vertex AI Search ingestion.
 */

import { z } from "zod";

/**
 * 制度変動の種別
 * Law update category
 * Kategori pembaruan peraturan
 */
export const LawUpdateCategory = z.enum([
  "fee_revision", // 手数料改定
  "immigration_act", // 入管法改正
  "industry_pause", // 分野停止 (例: 外食業1号)
  "form_revision", // 様式改正
  "operational_guidance", // 運用要領変更
  "all", // フィルタ用 sentinel — fixture entry には使わない
]);
export type LawUpdateCategory = z.infer<typeof LawUpdateCategory>;

/**
 * 影響する役職種別
 * Affected role types
 * Jenis peran yang terdampak
 */
export const AffectingRole = z.enum([
  "host_company_hr", // 受入企業 HR
  "dispatch_company", // 派遣会社
  "support_org", // 登録支援機関
  "all", // フィルタ用 sentinel
]);
export type AffectingRole = z.infer<typeof AffectingRole>;

export const ImpactSeverity = z.enum(["info", "minor", "major", "critical"]);
export type ImpactSeverity = z.infer<typeof ImpactSeverity>;

/**
 * ステータス
 * - active: effective_date <= today
 * - pending: effective_date > today かつ一次ソース確認済み
 * - pending_verification: 施行日 or 内容が一次ソース未確認
 * - withdrawn: 後続事項で撤回
 */
export const LawUpdateStatus = z.enum(["active", "pending", "pending_verification", "withdrawn"]);
export type LawUpdateStatus = z.infer<typeof LawUpdateStatus>;

/**
 * 制度変動エントリ (Interface Freeze)
 * Law update entry
 * Entri pembaruan peraturan
 *
 * id: /^FY\d{4}-.+$/ — "FY年度-識別子" 形式
 * effective_date: "YYYY-MM-DD" or "TBD" (一次ソース未確認の場合)
 */
export const LawUpdate = z
  .object({
    id: z.string().regex(/^FY\d{4}-.+$/),
    effective_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("TBD")]),
    announced_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    title_ja: z.string().min(1).max(200),
    title_en: z.string().min(1).max(200).optional(),
    title_id: z.string().min(1).max(200).optional(),
    summary_ja: z.string().min(1).max(2000),
    summary_en: z.string().min(1).max(2000).optional(),
    summary_id: z.string().min(1).max(2000).optional(),
    /** LawUpdateCategory から "all" を除いた値 */
    category: LawUpdateCategory.exclude(["all"]),
    /** AffectingRole から "all" を除いた値、最低 1 件 */
    affecting_roles: z.array(AffectingRole.exclude(["all"])).min(1),
    impact_severity: ImpactSeverity,
    source_urls: z.array(z.string().url()).min(1),
    status: LawUpdateStatus,
  })
  .strict();
export type LawUpdate = z.infer<typeof LawUpdate>;

// ─── Dataset freshness metadata ─────────────────────────────────────────────

/**
 * 制度変動データセット (KNOWN_LAW_UPDATES_FIXTURE) を一次ソースと突き合わせて
 * 確認した最終レビュー日 (YYYY-MM-DD)。
 * Last date the curated law-updates dataset was reviewed against primary sources.
 * Tanggal terakhir dataset pembaruan peraturan ditinjau terhadap sumber resmi.
 *
 * 更新手順: docs/law-updates-maintenance-runbook.md
 * 値を更新する際は、必ず一次ソース (moj.go.jp 等) を確認すること。
 */
export const LAW_UPDATES_DATASET_REVIEWED_DATE = "2026-07-22";

/**
 * データセットがこの日数を超えてレビューされていない場合、起動時に warning を出す。
 * Staleness threshold (days); a startup warning fires if the dataset is older.
 * Ambang basi (hari); peringatan startup muncul bila dataset lebih lama dari ini.
 */
export const LAW_UPDATES_STALE_AFTER_DAYS = 90;

// ─── Fixture (Sprint 4 hardcoded, Sprint 5 → Vertex AI Search) ──────────────

/**
 * Sprint 4 制度変動 fixture
 * Batch 1 で確認済みの施行日を使用。
 * Anti-Hallucination: すべての日付は一次ソース確認済み (docs/batch-1-preflight-report.md §4)。
 *
 * 日付は推測せず、入管庁が公表した施行日だけを記録する。
 * Dates are recorded only when confirmed by the ISA; no inferred effective dates.
 * Tanggal dicatat hanya setelah dikonfirmasi ISA; tanggal berlaku tidak diperkirakan.
 */
export const KNOWN_LAW_UPDATES_FIXTURE: readonly LawUpdate[] = [
  {
    id: "FY2025-Q1-fee-revision",
    effective_date: "2025-04-01",
    announced_date: "2025-02-15",
    title_ja: "在留資格関係手数料 省令改正",
    title_en: "Residence application fee revision",
    summary_ja:
      "2025年4月1日以降に受け付けた在留資格変更許可・在留期間更新許可は、" +
      "窓口申請6,000円、オンライン申請5,500円に改定された。" +
      "2025年3月31日までに受け付けた申請には改定前の4,000円が適用される。",
    category: "fee_revision",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "major",
    source_urls: ["https://www.moj.go.jp/isa/01_00518.html"],
    status: "active",
  },
  {
    id: "FY2025-periodic-report-annual",
    effective_date: "2025-04-01",
    announced_date: "2025-03-15",
    title_ja: "特定技能定期届出 四半期→年1回に変更 (新参考様式第3-6号)",
    title_en: "SSW periodic report changed from quarterly to annual (new form 3-6)",
    summary_ja:
      "特定技能所属機関による定期届出が四半期から年1回に変更された。" +
      "新参考様式第3-6号に一体化され、毎年4月1日〜5月31日の間に提出する。" +
      "2025年4月から適用。",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "major",
    source_urls: ["https://www.moj.go.jp/isa/content/001454527.pdf"],
    status: "active",
  },
  {
    id: "FY2027-immigration-act-73-2-stricter",
    effective_date: "2027-04-01",
    announced_date: "2024-06-21",
    title_ja: "入管法 §73-2 不法就労助長罪 厳罰化（2027年4月1日施行予定）",
    title_en: "Immigration Act §73-2 stricter penalties for illegal employment facilitation",
    summary_ja:
      "改正入管法（令和6年法律第60号）により、2027年4月1日から不法就労助長罪の" +
      "法定刑が3年以下の拘禁刑・300万円以下の罰金から、5年以下の拘禁刑・" +
      "500万円以下の罰金（併科可）へ引き上げられる。" +
      "施行前の現在は改正前の法定刑が適用され、過失がある場合は処罰を免れない。",
    summary_en:
      "From April 1, 2027, penalties for facilitating illegal employment rise from up to 3 years / ¥3M " +
      "to up to 5 years / ¥5M (both may apply). The current penalty remains in force until then.",
    category: "immigration_act",
    affecting_roles: ["host_company_hr", "dispatch_company"],
    impact_severity: "critical",
    source_urls: ["https://www.moj.go.jp/isa/content/001462229.pdf"],
    status: "pending",
  },
  {
    id: "FY2026-food-service-quota-cap",
    effective_date: "2026-04-13",
    announced_date: "2026-03-27",
    title_ja: "特定技能「外食業」分野 受入上限の運用制限",
    title_en: "SSW food service sector: intake quota restrictions",
    summary_ja:
      "外食業分野の特定技能1号は受入上限5万人への到達が見込まれるため、" +
      "2026年4月13日以降に受理した在留資格認定証明書交付申請は不交付となる。" +
      "在留資格変更・更新など他の申請には別の取扱いがあるため、一次ソース本文を確認すること。",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "support_org"],
    impact_severity: "major",
    source_urls: ["https://www.moj.go.jp/isa/applications/ssw/03_00001.html"],
    status: "active",
  },
  {
    id: "FY2026-linen-supply-activation",
    effective_date: "2026-06-01",
    announced_date: "2026-06-01",
    title_ja: "特定技能1号にリネンサプライ分野の申請様式・運用要領を追加",
    title_en: "Linen supply activated for SSW(i) applications",
    title_id: "Bidang pasokan linen diaktifkan untuk permohonan SSW(i)",
    summary_ja:
      "2026年1月23日の閣議決定で追加されたリネンサプライ分野について、" +
      "2026年6月1日に分野別運用要領と提出書類が掲載された。" +
      "受入施設には所定の衛生基準等の認定が必要。",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "major",
    source_urls: [
      "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri07_00201.html",
      "https://www.moj.go.jp/isa/content/001465359.pdf",
    ],
    status: "active",
  },
  {
    id: "FY2026-logistics-resource-pending",
    effective_date: "TBD",
    announced_date: "2026-01-23",
    title_ja: "物流倉庫・資源循環分野は受入れ開始準備中",
    title_en: "Logistics warehouse and resource circulation await activation",
    title_id: "Gudang logistik dan sirkulasi sumber daya menunggu aktivasi",
    summary_ja:
      "両分野は2026年1月23日に特定産業分野へ追加された。" +
      "入管庁資料では上乗せ基準告示の公布・施行と準備完了後に受入れ開始予定とされる。" +
      "物流倉庫の告示は2026年6月26日に掲載済みだが、2026年7月22日時点で分野別第3表は未掲載。" +
      "資源循環は上乗せ基準告示の公布・施行待ち。",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "info",
    source_urls: [
      "https://www.moj.go.jp/isa/content/001335263.pdf",
      "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
    ],
    status: "pending_verification",
  },
  {
    id: "FY2027-ikusei-shuro-launch",
    // Batch 1 D6 confirmed: 育成就労制度 2027年4月施行
    effective_date: "2027-04-01",
    announced_date: "2024-06-21",
    title_ja: "育成就労制度 開始 / 技能実習制度 廃止",
    title_en: "Ikusei-shuro (育成就労) system launch / Technical Intern Training abolished",
    summary_ja:
      "2027年4月より技能実習制度が廃止され、育成就労制度が開始される " +
      "(令和6年改正入管法・技能実習法)。" +
      "3年で特定技能1号へ移行するルートが基本。" +
      "本人意向による転籍 (同一業務・1〜2年超) が可能になる。" +
      "特定技能の分野・業務区分と原則同一。",
    category: "immigration_act",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "critical",
    source_urls: ["https://www.moj.go.jp/isa/nyuukokukanri01_00260.html"],
    status: "pending",
  },
];
