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
      "2025年4月1日〜2026年9月30日に受け付けた在留資格変更許可・在留期間更新許可は、" +
      "窓口申請6,000円、オンライン申請5,500円に改定された" +
      "（2025年3月31日受付分までは4,000円、2026年10月1日以降の申請は在留期間別新料金体系へ再改定）。",
    summary_en:
      "For Change of Status and Period of Stay Extension applications accepted from April 1, 2025 through September 30, 2026, " +
      "the fee was revised to ¥6,000 at counter offices and ¥5,500 online " +
      "(applications accepted on or after October 1, 2026 follow the new period-tiered fee schedule).",
    summary_id:
      "Untuk permohonan perubahan status tinggal dan perpanjangan masa tinggal yang diterima antara 1 April 2025 hingga 30 September 2026, " +
      "biaya direvisi menjadi ¥6.000 di loket dan ¥5.500 secara daring " +
      "(permohonan mulai 1 Oktober 2026 mengikuti tarif berjenjang baru berdasarkan masa tinggal).",
    category: "fee_revision",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "major",
    source_urls: [
      "https://www.moj.go.jp/isa/01_00644.html",
      "https://www.moj.go.jp/isa/11_00107.html",
    ],
    status: "active",
  },
  {
    id: "FY2026-october-fee-overhaul",
    effective_date: "2026-10-01",
    announced_date: "2026-10-01",
    title_ja:
      "令和8年10月1日施行 在留許可手数料の在留期間別改定・オンライン申請の収入印紙廃止（コンビニ／銀行決済化）",
    title_en:
      "October 1, 2026 overhaul of residence permission fees by granted period & cashless online payment",
    title_id:
      "Revisi 1 Oktober 2026 biaya izin tinggal berdasarkan masa tinggal & penghapusan meterai untuk pengajuan daring",
    summary_ja:
      "改正入管法施行令・施行規則（2026年10月1日施行）により、2026年10月1日以降に申請する在留資格変更許可・在留期間更新許可の手数料が許可在留期間別の区分制に改定された。" +
      "窓口申請／オンライン申請（別途決済手数料330円又は550円）は、3月以下：10,000円／10,000円、3月超6月以下（4月・6月等）：18,000円／15,000円、6月超1年未満：25,000円／21,000円、" +
      "1年（特定技能1号で標準的）：33,000円／27,000円（支払総額27,330円）、1年超3年未満：48,000円／42,000円、3年以上5年未満：64,000円／56,000円、5年以上：75,000円／65,000円（永住許可は200,000円）。" +
      "またオンライン申請では収入印紙納付が廃止され、審査完了メール後に送付される案内メール（@service-dgft.com）からコンビニ決済又は銀行決済（Pay-easy／インターネットバンキング）で納付する方式へ変更された（海外からの在留資格認定証明書交付申請は引き続き無料、2026年9月30日までの受付分は旧料金適用）。",
    summary_en:
      "Effective October 1, 2026, Change of Status and Extension of Period of Stay fees for applications filed on or after October 1, 2026 are tiered by granted period of stay " +
      "(Counter / Online + ¥330 or ¥550 settlement fee: <=3m ¥10,000/¥10,000; >3m–6m ¥18,000/¥15,000; >6m–<1y ¥25,000/¥21,000; 1 year [typical for SSW(i)] ¥33,000/¥27,000 [¥27,330 total]; >1y–<3y ¥48,000/¥42,000; 3y–<5y ¥64,000/¥56,000; >=5y ¥75,000/¥65,000; Permanent Residence ¥200,000). " +
      "Online filings abolished revenue stamps in favor of convenience-store or bank/Pay-easy payment after screening completion. COE applications remain free.",
    summary_id:
      "Mulai 1 Oktober 2026, biaya Perubahan Status dan Perpanjangan Masa Tinggal ditetapkan berjenjang sesuai masa tinggal yang diberikan " +
      "(Loket / Daring + biaya transaksi ¥330 atau ¥550: <=3 bln ¥10.000/¥10.000; >3–6 bln ¥18.000/¥15.000; >6 bln–<1 thn ¥25.000/¥21.000; 1 tahun [umum untuk SSW(i)] ¥33.000/¥27.000 [total ¥27.330]; >1–<3 thn ¥48.000/¥42.000; 3–<5 thn ¥64.000/¥56.000; >=5 thn ¥75.000/¥65.000). " +
      "Pengajuan daring menghapus meterai pendapatan dan beralih ke pembayaran minimarket atau bank/Pay-easy setelah pemeriksaan selesai. Permohonan COE tetap gratis.",
    category: "fee_revision",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "critical",
    source_urls: [
      "https://www.moj.go.jp/isa/01_00644.html",
      "https://www.moj.go.jp/isa/11_00107.html",
      "https://www.moj.go.jp/isa/01_00646.html",
    ],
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
    source_urls: [
      "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri10_00002.html",
      "https://www.moj.go.jp/isa/content/001441278.pdf",
    ],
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
      "外食業分野の特定技能1号は受入上限（5万人）への到達が見込まれるため、2026年4月13日以降に受理された" +
      "在留資格認定証明書交付申請（海外新規）は不交付、国内からの在留資格変更許可申請および移行準備の特定活動への変更申請も" +
      "原則不許可となった（外食業1号からの転職、医療・福祉施設給食製造作業の技能実習修了者、既存の外食業移行準備特定活動からの移行を除く）。" +
      "在留期間更新許可申請および特定技能2号は通常どおり審査される。",
    summary_en:
      "Because SSW(i) in the food service sector is projected to reach its 50,000-person cap, applications accepted on or after April 13, 2026 " +
      "for Certificates of Eligibility are denied, and domestic Change of Status / SSW(i) bridge Designated Activities applications are also denied in principle " +
      "(except job changes within Food Service SSW(i), graduates of Technical Intern Training in medical/welfare facility meal preparation, or current Food Service bridge holders). " +
      "Period of Stay Extensions and SSW(ii) continue to be processed normally.",
    summary_id:
      "Karena kuota 50.000 pekerja untuk SSW(i) sektor layanan makanan diperkirakan tercapai, permohonan mulai 13 April 2026 untuk " +
      "Certificate of Eligibility (COE) ditolak, dan permohonan Perubahan Status / Kegiatan Khusus persiapan transisi di dalam negeri juga pada prinsipnya ditolak " +
      "(kecuali pindah kerja sesama SSW(i) layanan makanan, lulusan pemagangan penyediaan makanan fasilitas medis/kesejahteraan, atau pemegang Kegiatan Khusus transisi layanan makanan). " +
      "Perpanjangan masa tinggal dan SSW(ii) tetap diproses normal.",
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
    id: "FY2025-local-coexistence-cooperation",
    effective_date: "2025-04-01",
    announced_date: "2025-02-17",
    title_ja: "特定技能と地域の共生施策の連携（市区町村への「協力確認書」提出義務化）",
    title_en: "SSW local coexistence policy linkage ('Cooperation Confirmation' municipal filing)",
    title_id:
      "Keterkaitan kebijakan hidup berdampingan daerah SSW (kewajiban pengajuan 'Surat Konfirmasi Kerja Sama' ke pemerintah daerah)",
    summary_ja:
      "2025年4月1日より、特定技能所属機関は初回受入時に雇用契約締結後・在留資格認定証明書交付申請または変更許可申請の前に、" +
      "事業所所在地および住居地の市区町村へ「協力確認書」を提出し、在留諸申請書に提出年月日・提出先を記載する運用が開始された。" +
      "1号特定技能外国人支援計画書（参考様式第1-17号）も地方公共団体の共生施策を踏まえて作成する。",
    summary_en:
      "Effective April 1, 2025, SSW accepting organizations must submit a Cooperation Confirmation form to the municipality " +
      "where the workplace and residence are located before filing an initial COE or Change of Status application, and record the filing date and municipality on the application form.",
    summary_id:
      "Mulai 1 April 2025, organisasi penerima SSW wajib menyerahkan Surat Konfirmasi Kerja Sama kepada pemerintah kota/kabupaten lokasi tempat kerja dan tempat tinggal sebelum mengajukan permohonan COE atau Perubahan Status pertama, serta mencantumkan tanggal dan tujuan pengajuan pada formulir permohonan.",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "major",
    source_urls: [
      "https://www.moj.go.jp/isa/applications/ssw/01_00120.html",
      "https://www.moj.go.jp/isa/content/001435038.docx",
    ],
    status: "active",
  },
  {
    id: "FY2025-nursing-care-home-visit-expansion",
    effective_date: "2025-04-21",
    announced_date: "2025-04-15",
    title_ja: "特定技能「介護」分野における訪問系サービスへの従事解禁",
    title_en: "SSW Nursing Care sector: expansion to home-visit care services",
    title_id: "Sektor Perawatan Lansia (Kaigo) SSW: perluasan ke layanan kunjungan rumah",
    summary_ja:
      "介護分野の特定技能外国人について、介護職員初任者研修等の修了および介護事業所での実務経験1年以上等の要件を満たし、" +
      "巡回訪問等実施機関による事前確認を受けた受入事業所に限り、訪問介護等の訪問系サービスへの従事が認められるようになった。",
    summary_en:
      "SSW workers in the Nursing Care sector may now engage in home-visit care services when the accepting provider obtains prior verification from the designated monitoring body and the worker meets training and 1-year practical experience requirements.",
    summary_id:
      "Pekerja SSW di sektor Perawatan Lansia kini diizinkan bekerja pada layanan perawatan kunjungan rumah apabila lembaga penerima memperoleh konfirmasi terlebih dahulu dan pekerja memenuhi syarat pelatihan serta pengalaman kerja minimal 1 tahun.",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "support_org"],
    impact_severity: "major",
    source_urls: [
      "https://www.mhlw.go.jp/stf/newpage_000117702.html",
      "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri07_00201.html",
    ],
    status: "active",
  },
  {
    id: "FY2026-logistics-warehouse-activation",
    effective_date: "2026-10-01",
    announced_date: "2026-09-18",
    title_ja: "特定技能1号「物流倉庫」分野の受入れ開始・第3表及び分野参考様式の公開（18分野化）",
    title_en:
      "Logistics Warehouse sector activated for SSW(i) with Table 3 & sector forms (18 active fields)",
    title_id:
      "Sektor Gudang Logistik diaktifkan untuk SSW(i) beserta Tabel 3 & formulir sektor (18 bidang aktif)",
    summary_ja:
      "2026年1月23日閣議決定の物流倉庫分野について、2026年9月18日付で「特定の分野に係る要領別冊（物流倉庫分野）」並びに分野参考様式第20-1号・第20-2号が制定され、" +
      "2026年10月1日より受入れおよび第3表の10（認定 001471194.xlsx・変更 001471211.xlsx）による申請受付が開始された。これにより申請可能な対象分野は18分野となった。",
    summary_en:
      "Following the September 18, 2026 publication of the Logistics Warehouse operational guidelines supplement and Sector Reference Forms 20-1 and 20-2, " +
      "SSW(i) intake and Table 3-10 filings launched on October 1, 2026, bringing active SSW sectors to 18.",
    summary_id:
      "Setelah penerbitan pedoman operasional tambahan Gudang Logistik serta Formulir Referensi Sektor 20-1 dan 20-2 pada 18 September 2026, " +
      "penerimaan SSW(i) dan pengajuan Tabel 3-10 dimulai pada 1 Oktober 2026 sehingga total bidang aktif menjadi 18.",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "support_org"],
    impact_severity: "major",
    source_urls: [
      "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
      "https://www.moj.go.jp/isa/content/001470697.pdf",
    ],
    status: "active",
  },
  {
    id: "FY2026-october-forms-and-guidelines-revision",
    effective_date: "2026-10-09",
    announced_date: "2026-10-09",
    title_ja:
      "特定技能 提出書類一覧表（第1表・第2表・第3表）及び雇用条件書（参考様式第1-6号）等の令和8年10月改定",
    title_en:
      "October 2026 revision of SSW document checklists (Tables 1–3) and Employment Conditions form (1-6)",
    title_id:
      "Revisi Oktober 2026 daftar dokumen SSW (Tabel 1–3) dan formulir Ketentuan Kerja (1-6)",
    summary_ja:
      "2026年10月9日付で提出書類一覧表（第1表 認定 001472567.xlsx・変更 001472570.xlsx、第2表の2 001468651.xlsx、各分野第3表）および" +
      "参考様式第1-6号「雇用条件書」（001472154.docx）、自動車運送業・航空・外食業等の分野参考様式が改定された。",
    summary_en:
      "On October 9, 2026, the ISA updated the official SSW document checklists (Table 1 COE/Change, Table 2-2, sector Table 3 sheets), " +
      "Reference Form 1-6 (Employment Conditions, 001472154.docx), and sector reference forms including Automobile Transportation and Food Service.",
    summary_id:
      "Pada 9 Oktober 2026, ISA memperbarui daftar periksa dokumen resmi SSW (Tabel 1 COE/Perubahan, Tabel 2-2, Tabel 3 per sektor), " +
      "Formulir Referensi 1-6 (Ketentuan Kerja, 001472154.docx), serta formulir referensi sektor terkait.",
    category: "form_revision",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "minor",
    source_urls: [
      "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
      "https://www.moj.go.jp/isa/applications/ssw/10_00020.html",
    ],
    status: "active",
  },
  {
    id: "FY2026-resource-circulation-pending",
    effective_date: "TBD",
    announced_date: "2026-07-30",
    title_ja: "資源循環分野は上乗せ基準告示掲載済み・受入れ開始準備中",
    title_en: "Resource circulation awaits operational guidelines and Table 3 activation",
    title_id: "Sirkulasi sumber daya menunggu pedoman operasional dan aktivasi Tabel 3",
    summary_ja:
      "2026年1月23日に特定産業分野へ追加された資源循環分野は、2026年7月30日に上乗せ基準告示が掲載されたが、" +
      "2026年12月時点で分野別運用要領別冊および第3表の申請様式は未公開であり、受入れ開始準備中。",
    summary_en:
      "Added by the January 23, 2026 Cabinet Decision, the Resource Circulation sector had its supplementary standards notice posted on July 30, 2026, " +
      "and awaits publication of its operational guidelines supplement and Table 3 application forms.",
    summary_id:
      "Ditambahkan melalui Keputusan Kabinet 23 Januari 2026, sektor Sirkulasi Sumber Daya telah menerbitkan pemberitahuan standar tambahan pada 30 Juli 2026, " +
      "dan masih menunggu penerbitan pedoman operasional tambahan serta formulir Tabel 3.",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "support_org"],
    impact_severity: "info",
    source_urls: [
      "https://www.moj.go.jp/isa/content/001454707.pdf",
      "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
    ],
    status: "pending_verification",
  },
  {
    id: "FY2027-ssw-support-system-revision",
    effective_date: "2027-04-01",
    announced_date: "2026-10-01",
    title_ja:
      "1号特定技能外国人支援制度の見直し（継続的日本語学習支援・登録支援機関要件厳格化、2027年4月施行予定）",
    title_en:
      "SSW(i) support system overhaul (continuous Japanese learning toward A2/B1 & stricter RSO criteria)",
    title_id:
      "Peninjauan sistem dukungan SSW(i) (dukungan belajar bahasa Jepang berkelanjutan menuju A2/B1 & syarat RSO lebih ketat)",
    summary_ja:
      "育成就労制度の施行に合わせ、2027年4月より1号特定技能外国人支援制度が見直される予定。" +
      "日本語能力A2相当・特定技能2号移行を見据えたB1相当への到達に向けた継続的な日本語学習機会の提供や、登録支援機関の体制要件厳格化が盛り込まれている。",
    summary_en:
      "Aligned with the April 2027 launch of Ikusei-shuro, the SSW(i) support framework is scheduled for revision, " +
      "introducing continuous Japanese-language learning support toward CEFR A2/B1 proficiency and stricter Registered Support Organization requirements.",
    summary_id:
      "Sejalan dengan peluncuran Ikusei-shuro pada April 2027, kerangka dukungan SSW(i) dijadwalkan direvisi dengan " +
      "dukungan pembelajaran bahasa Jepang berkelanjutan menuju tingkat A2/B1 serta persyaratan Lembaga Pendukung Terdaftar (RSO) yang lebih ketat.",
    category: "operational_guidance",
    affecting_roles: ["host_company_hr", "dispatch_company", "support_org"],
    impact_severity: "major",
    source_urls: [
      "https://www.moj.go.jp/isa/applications/index_00005.html",
      "https://www.moj.go.jp/isa/03_00163.html",
    ],
    status: "pending",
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
    source_urls: [
      "https://www.moj.go.jp/isa/03_00163.html",
      "https://www.moj.go.jp/isa/content/001452485.pdf",
    ],
    status: "pending",
  },
];
