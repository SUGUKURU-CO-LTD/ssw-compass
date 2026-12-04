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
export const LAW_UPDATES_DATASET_REVIEWED_DATE = "2026-12-05";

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
    title_id: "Revisi biaya permohonan izin tinggal",
    summary_ja:
      "2025年4月1日以降に受け付けた在留資格変更許可・在留期間更新許可は、" +
      "窓口申請6,000円、オンライン申請5,500円に改定された。" +
      "2025年3月31日までに受け付けた申請には改定前の4,000円が適用される。",
    summary_en:
      "For Change of Status and Period of Stay Extension applications accepted on or after April 1, 2025, " +
      "the fee was revised to ¥6,000 at counter offices and ¥5,500 online. " +
      "Applications accepted through March 31, 2025 remain subject to the prior ¥4,000 fee.",
    summary_id:
      "Untuk permohonan perubahan status tinggal dan perpanjangan masa tinggal yang diterima mulai 1 April 2025, " +
      "biaya direvisi menjadi ¥6.000 di loket dan ¥5.500 secara daring. " +
      "Permohonan yang diterima hingga 31 Maret 2025 tetap dikenakan tarif sebelumnya sebesar ¥4.000.",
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
    title_id: "Laporan berkala SSW diubah dari triwulanan menjadi tahunan (formulir baru 3-6)",
    summary_ja:
      "特定技能所属機関による定期届出が四半期から年1回に変更された。" +
      "新参考様式第3-6号に一体化され、毎年4月1日〜5月31日の間に提出する。" +
      "2025年4月から適用。",
    summary_en:
      "Periodic reporting by SSW accepting organizations changed from quarterly to once a year. " +
      "Consolidated into Reference Form 3-6 and submitted annually between April 1 and May 31, effective April 2025.",
    summary_id:
      "Pelaporan berkala oleh organisasi penerima SSW diubah dari setiap kuartal menjadi setahun sekali. " +
      "Digabungkan ke dalam Formulir Referensi 3-6 dan diajukan setiap tahun antara 1 April dan 31 Mei, berlaku mulai April 2025.",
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
    title_id:
      "UU Imigrasi §73-2 memperberat sanksi fasilitasi pekerja ilegal (berlaku 1 April 2027)",
    summary_ja:
      "改正入管法（令和6年法律第60号）により、2027年4月1日から不法就労助長罪の" +
      "法定刑が3年以下の拘禁刑・300万円以下の罰金から、5年以下の拘禁刑・" +
      "500万円以下の罰金（併科可）へ引き上げられる。" +
      "施行前の現在は改正前の法定刑が適用され、過失がある場合は処罰を免れない。",
    summary_en:
      "From April 1, 2027, penalties for facilitating illegal employment rise from up to 3 years / ¥3M " +
      "to up to 5 years / ¥5M (both may apply). The current penalty remains in force until then.",
    summary_id:
      "Mulai 1 April 2027, sanksi tindak pidana memfasilitasi pekerja ilegal meningkat dari maksimal 3 tahun penjara / denda ¥3 juta " +
      "menjadi maksimal 5 tahun penjara / denda ¥5 juta (dapat dijatuhkan bersamaan). Sebelum tanggal berlaku, ketentuan lama tetap diterapkan dan kelalaian tetap dapat dipidana.",
    category: "immigration_act",
    affecting_roles: ["host_company_hr", "dispatch_company"],
    impact_severity: "critical",
    source_urls: ["https://www.moj.go.jp/isa/content/001462229.pdf"],
    status: "pending",
  },
  {
    id: "FY2026-gyoseishoshi-act-19-amendment",
    effective_date: "2026-01-01",
    announced_date: "2025-06-13",
    title_ja:
      "改正行政書士法第19条 施行（「いかなる名目によるかを問わず」無資格有償作成の禁止明確化・両罰規定）",
    title_en:
      "Amended Gyoseishoshi Act Art. 19 enforced (prohibiting unlicensed paid document preparation under any nominal fee + dual corporate liability)",
    title_id:
      "UU Gyoseishoshi Pasal 19 hasil revisi berlaku (larangan pembuatan dokumen berbayar tanpa izin dengan dalih biaya apa pun + sanksi korporasi)",
    summary_ja:
      "令和7年法律第65号（2026年1月1日施行）により、行政書士法第19条に「他人の依頼を受けいかなる名目によるかを問わず報酬を得て」と明記され、" +
      "登録支援費・コンサルティング費等の名目による無資格の官公署提出書類作成代行が明確に禁止されるとともに、両罰規定（法人処罰）が整備された。",
    summary_en:
      "Under Act No. 65 of 2025 (effective January 1, 2026), Article 19 of the Gyoseishoshi Act explicitly prohibits unlicensed preparation of government filings " +
      "'under any nominal fee' (closing consulting/support-fee loopholes) and establishes dual liability for corporate entities.",
    summary_id:
      "Berdasarkan UU No. 65 Tahun 2025 (berlaku 1 Januari 2026), Pasal 19 UU Gyoseishoshi secara tegas melarang pembuatan dokumen instansi pemerintah secara berbayar tanpa izin " +
      "dengan dalih biaya apa pun (seperti biaya konsultasi atau dukungan) serta menetapkan ketentuan pertanggungjawaban ganda bagi korporasi.",
    category: "immigration_act",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "critical",
    source_urls: [
      "https://www.soumu.go.jp/main_sosiki/jichi_gyousei/gyouseishoshi/index.html",
      "https://laws.e-gov.go.jp/law/326AC1000000004",
    ],
    status: "active",
  },
  {
    id: "FY2026-food-service-quota-cap",
    effective_date: "2026-04-13",
    announced_date: "2026-03-27",
    title_ja: "特定技能「外食業」分野 受入上限の運用制限",
    title_en: "SSW food service sector: intake quota restrictions",
    title_id: "Pembatasan kuota penerimaan SSW sektor layanan makanan (gaishoku)",
    summary_ja:
      "外食業分野の特定技能1号は受入上限5万人への到達が見込まれるため、" +
      "2026年4月13日以降に受理した在留資格認定証明書交付申請は不交付となる。" +
      "在留資格変更・更新など他の申請には別の取扱いがあるため、一次ソース本文を確認すること。",
    summary_en:
      "Because SSW(i) in the food service sector is projected to reach its 50,000-person cap, " +
      "Certificate of Eligibility applications accepted on or after April 13, 2026 are denied. " +
      "Different rules apply to Change of Status and Extension applications; consult the primary source.",
    summary_id:
      "Karena kuota 50.000 pekerja untuk SSW(i) sektor layanan makanan diperkirakan tercapai, " +
      "permohonan Certificate of Eligibility (COE) yang diterima mulai 13 April 2026 tidak disetujui. " +
      "Ketentuan berbeda berlaku untuk perubahan status atau perpanjangan; periksa sumber resmi.",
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
    summary_en:
      "For the linen supply sector added by the January 23, 2026 Cabinet Decision, " +
      "sector operational guidelines and required application forms were published on June 1, 2026. " +
      "Accepting facilities must satisfy designated hygiene certification standards.",
    summary_id:
      "Untuk bidang pasokan linen yang ditambahkan oleh Keputusan Kabinet 23 Januari 2026, " +
      "pedoman operasional dan formulir permohonan sektor dipublikasikan pada 1 Juni 2026. " +
      "Fasilitas penerima wajib memenuhi standar sertifikasi kebersihan yang ditetapkan.",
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
      "物流倉庫分野は上乗せ基準告示（2026年6月26日掲載）に続き、2026年9月18日に法務省・国土交通省より「物流倉庫分野の基準について 運用要領別冊」が公表されたが、第3表の分野別申請様式カタログ反映は引き続き確認中。" +
      "資源循環分野は上乗せ基準告示・運用要領の公布・施行待ち。",
    summary_en:
      "Both fields were added on January 23, 2026. Following the supplementary standards notice (June 26, 2026), MOJ/MLIT published the Logistics Warehouse operational guidelines supplement ('物流倉庫分野の基準について 運用要領別冊') on September 18, 2026, while full Table-3 form catalog activation remains pending verification. " +
      "Resource circulation still awaits promulgation and enforcement of its supplementary standards notice.",
    summary_id:
      "Kedua bidang ditambahkan pada 23 Januari 2026. Setelah pemberitahuan standar tambahan (26 Juni 2026), MOJ/MLIT menerbitkan suplemen pedoman operasional Gudang Logistik ('物流倉庫分野の基準について 運用要領別冊') pada 18 September 2026, namun aktivasi penuh katalog formulir Tabel 3 masih dalam verifikasi. " +
      "Sirkulasi sumber daya masih menunggu pengundangan dan pemberlakuan standar tambahannya.",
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
    title_id: "Peluncuran sistem Ikusei-shuro (育成就労) / Penghapusan Pemagangan Teknis",
    summary_ja:
      "2027年4月より技能実習制度が廃止され、育成就労制度が開始される " +
      "(令和6年改正入管法・技能実習法)。" +
      "3年で特定技能1号へ移行するルートが基本。" +
      "本人意向による転籍 (同一業務・1〜2年超) が可能になる。" +
      "特定技能の分野・業務区分と原則同一。",
    summary_en:
      "Starting April 2027, Technical Intern Training will be abolished and replaced by the Ikusei-shuro system (2024 amended Immigration Control Act / Technical Intern Training Act). " +
      "The standard pathway transitions to SSW(i) after 3 years, allows worker-initiated employer transfers within the same job category after 1–2 years, and aligns sectors with SSW.",
    summary_id:
      "Mulai April 2027, sistem Pemagangan Teknis dihapus dan digantikan oleh sistem Ikusei-shuro (Revisi UU Imigrasi & UU Pemagangan Teknis 2024). " +
      "Jalur standar beralih ke SSW(i) setelah 3 tahun, memungkinkan perpindahan pemberi kerja atas kehendak pekerja di bidang yang sama setelah 1–2 tahun, serta menyelaraskan sektor dengan SSW.",
    category: "immigration_act",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "critical",
    source_urls: ["https://www.moj.go.jp/isa/nyuukokukanri01_00260.html"],
    status: "pending",
  },
];
