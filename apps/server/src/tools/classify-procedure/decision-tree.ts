import {
  type ClassifyProcedureInput,
  type ClassifyProcedureType,
  isSsw2EligibleIndustry,
  type SswIndustry,
} from "@ssw/shared-types";

/**
 * Rule-based procedure classifier (Sprint 2 Batch 2).
 *
 * Rules fire top-to-bottom; first match wins. Each rule restates a
 * well-publicised feature of the Japanese immigration procedure framework:
 *
 *   1. 国外からの新規取得は在留資格認定証明書交付申請。
 *   2-3. 技能実習 2号/3号 修了者が特定技能 1号 を目指す場合は特定活動
 *       (準備活動) に一旦移行する運用。
 *   4. 同一資格の継続は在留期間更新許可申請。
 *   5. 国内で異なる資格への切替えは在留資格変更許可申請。
 *   6. 国内で在留資格がない状態は本ツールの想定外 (不法残留等の個別相談は
 *      行政書士・弁護士が必要)。
 *
 * `industry` is carried into the result for downstream use (reference retrieval,
 * logging) but does NOT affect this decision in Sprint 2. Sprint 3+ will add
 * industry-sector branches to `rationale` / `nextSteps` based on each省庁の
 * 運用要領.
 */

export interface ClassifyDecision {
  type: ClassifyProcedureType;
  ruleId: string;
}

export function classifyProcedure(args: ClassifyProcedureInput): ClassifyDecision {
  const { currentStatus, targetStatus, location } = args;

  if (location === "overseas") {
    return { type: "ninte_shoumeisho_koufu", ruleId: "R1.overseas_new" };
  }

  if (
    (currentStatus === "ginou_jisshu_2" || currentStatus === "ginou_jisshu_3") &&
    targetStatus === "tokutei_ginou_1"
  ) {
    return { type: "tokutei_katsudo_bridge", ruleId: "R2.ginou_to_tg1" };
  }

  if (currentStatus === targetStatus) {
    return { type: "zairyu_kikan_koshin", ruleId: "R3.same_status_renewal" };
  }

  if (currentStatus === "no_status") {
    return { type: "not_applicable", ruleId: "R4.no_status_in_japan" };
  }

  return { type: "zairyu_shikaku_henko", ruleId: "R5.status_change" };
}

type Lang = "ja" | "en" | "id";

export const PROCEDURE_LABEL: Record<ClassifyProcedureType, Record<Lang, string>> = {
  ninte_shoumeisho_koufu: {
    ja: "在留資格認定証明書交付申請",
    en: "Certificate of Eligibility issuance application",
    id: "Permohonan penerbitan Certificate of Eligibility",
  },
  zairyu_shikaku_henko: {
    ja: "在留資格変更許可申請",
    en: "Status of residence change application",
    id: "Permohonan perubahan status tinggal",
  },
  zairyu_kikan_koshin: {
    ja: "在留期間更新許可申請",
    en: "Period of stay renewal application",
    id: "Permohonan perpanjangan masa tinggal",
  },
  tokutei_katsudo_bridge: {
    ja: "特定活動 (特定技能移行準備) への変更許可申請",
    en: "Designated Activities (bridge to Specified Skilled Worker) change application",
    id: "Permohonan perubahan ke Kegiatan Khusus (masa transisi SSW)",
  },
  not_applicable: {
    ja: "該当なし",
    en: "Not applicable",
    id: "Tidak berlaku",
  },
};

/**
 * Rationale text — published-fact level only. No individual-case judgement.
 * Sprint 2 Batch 6 will replace these with gyoseishoshi-reviewed wording.
 */
export const PROCEDURE_RATIONALE: Record<ClassifyProcedureType, Record<Lang, string>> = {
  ninte_shoumeisho_koufu: {
    ja:
      "国外から新たに就労等の在留資格を取得する場合、原則として所属予定の機関を通じて在留資格認定証明書交付申請を行い、" +
      "交付後に在外公館で査証 (ビザ) を取得して入国する運用が基本です。",
    en:
      "When applying for a new work-based status of residence from overseas, the accepting organisation in Japan " +
      "generally files a Certificate of Eligibility application first; the applicant then obtains a visa at the Japanese " +
      "embassy/consulate before entering Japan.",
    id:
      "Untuk mengajukan status tinggal kerja baru dari luar negeri, biasanya organisasi penerima di Jepang " +
      "mengajukan permohonan Certificate of Eligibility terlebih dahulu; pemohon kemudian memperoleh visa di perwakilan " +
      "Jepang sebelum masuk Jepang.",
  },
  zairyu_shikaku_henko: {
    ja:
      "国内で現在の在留資格とは異なる資格での活動に切り替える場合、在留資格変更許可申請を行うのが原則です。" +
      "提出書類は資格ごとの標準様式に従います。",
    en:
      "When switching to a different status of residence while already in Japan, a status change application is filed in principle. " +
      "Required documents follow the official form set for the target status.",
    id:
      "Ketika beralih ke status tinggal yang berbeda sambil sudah berada di Jepang, pada prinsipnya diajukan permohonan perubahan status tinggal. " +
      "Dokumen yang diperlukan mengikuti formulir resmi untuk status tujuan.",
  },
  zairyu_kikan_koshin: {
    ja:
      "同一の在留資格で在留期間を延長する場合、在留期間更新許可申請を行います。" +
      "一般的に在留期限の約3ヶ月前から申請が可能です。",
    en:
      "When extending the period of stay under the same status of residence, a period-of-stay renewal application is filed. " +
      "In general, the application can be submitted from roughly three months before the current period expires.",
    id:
      "Untuk memperpanjang masa tinggal dengan status yang sama, diajukan permohonan perpanjangan masa tinggal. " +
      "Secara umum, permohonan dapat diajukan sekitar tiga bulan sebelum masa berlaku habis.",
  },
  tokutei_katsudo_bridge: {
    ja:
      "技能実習2号・3号を良好に修了した方が特定技能1号へ移行する場合、必要書類や分野別協議会の構成員証明書等が在留期限内に整えば直接『特定技能1号』への在留資格変更許可申請が可能であり、" +
      "申請準備に時間を要する場合には一時的に特定活動 (特定技能1号移行準備・就労可) への在留資格変更を行う運用が認められています。2024年1月9日以降、在留期間は原則「6月」とされ、この期間は特定技能1号の通算在留期間上限（5年）に算入されます。",
    en:
      "When a person who has successfully completed Technical Intern Training 2 or 3 transitions to Specified Skilled " +
      "Worker (i), they may file directly for a Change of Status to SSW(i) if all required documents and council certificates are ready before expiry, or temporarily change to Designated Activities (SSW(i) transition preparation, work permitted) while completing " +
      "filing preparations. Since January 9, 2024, the granted period is generally 6 months, and counts toward the 5-year cumulative SSW(i) cap.",
    id:
      "Ketika seseorang yang telah menyelesaikan Pemagangan Teknis 2 atau 3 beralih ke Specified Skilled Worker (i), " +
      "mereka dapat langsung mengajukan Perubahan Status ke SSW(i) bila dokumen dan sertifikat dewan sudah siap sebelum masa tinggal habis, atau beralih sementara ke Kegiatan Khusus (persiapan transisi SSW(i), diizinkan bekerja) selama menyiapkan dokumen permohonan. " +
      "Sejak 9 Januari 2024, masa tinggal yang diberikan umumnya 6 bulan dan dihitung dalam batas kumulatif 5 tahun SSW(i).",
  },
  not_applicable: {
    ja:
      "国内に在留資格のない状態での今後の手続きは個別事情に依存するため、行政書士または弁護士への相談が必要です。" +
      "本ツールでは判定を行いません。",
    en:
      "When a person is in Japan without a current status of residence, the appropriate next step depends on individual " +
      "circumstances and requires consultation with a gyoseishoshi or attorney. This tool does not make a determination.",
    id:
      "Ketika seseorang berada di Jepang tanpa status tinggal saat ini, langkah berikutnya tergantung pada keadaan " +
      "individu dan memerlukan konsultasi dengan gyoseishoshi atau pengacara. Alat ini tidak membuat penentuan.",
  },
};

/**
 * Next steps — general-public-level guidance. No individual-case judgement.
 * Sprint 2 Batch 6 will replace these with gyoseishoshi-reviewed wording.
 */
export const PROCEDURE_NEXT_STEPS: Record<
  ClassifyProcedureType,
  Record<Lang, readonly string[]>
> = {
  ninte_shoumeisho_koufu: {
    ja: [
      "受入機関と雇用契約または受入条件を確認する。",
      "出入国在留管理庁の公式案内で申請書の様式と添付書類を確認する。",
      "受入機関または代理人を通じて在留資格認定証明書交付申請を提出する。",
      "交付後、本人が在外公館で査証を申請して入国する。",
    ],
    en: [
      "Confirm the employment contract or acceptance terms with the receiving organisation.",
      "Check the application form and required attachments on the Immigration Services Agency's official guidance.",
      "File the Certificate of Eligibility application via the receiving organisation or an agent.",
      "Once issued, apply for the visa at the Japanese embassy/consulate abroad before entering Japan.",
    ],
    id: [
      "Konfirmasikan kontrak kerja atau syarat penerimaan dengan organisasi penerima.",
      "Periksa formulir permohonan dan lampiran yang diperlukan pada panduan resmi Immigration Services Agency.",
      "Ajukan permohonan Certificate of Eligibility melalui organisasi penerima atau agen.",
      "Setelah diterbitkan, ajukan visa di kedutaan/konsulat Jepang di luar negeri sebelum masuk Jepang.",
    ],
  },
  zairyu_shikaku_henko: {
    ja: [
      "目的の在留資格について公式の必要書類リストを確認する。",
      "所属予定の機関に関する書類 (契約書、会社概要等) を準備する。",
      "地方出入国在留管理局で在留資格変更許可申請を行う。",
      "標準処理期間の目安は概ね2週間〜1ヶ月とされている。",
    ],
    en: [
      "Check the official required-documents list for the target status of residence.",
      "Prepare documents related to the receiving organisation (contract, company overview, etc.).",
      "File the status change application at the regional Immigration Services Bureau.",
      "The general standard processing period guideline is roughly two weeks to one month.",
    ],
    id: [
      "Periksa daftar dokumen resmi yang diperlukan untuk status tinggal tujuan.",
      "Siapkan dokumen terkait organisasi penerima (kontrak, profil perusahaan, dll.).",
      "Ajukan permohonan perubahan status di Biro Imigrasi regional.",
      "Pedoman masa proses standar umum adalah sekitar dua minggu hingga satu bulan.",
    ],
  },
  zairyu_kikan_koshin: {
    ja: [
      "現在の在留期限を確認し、3ヶ月前から申請可能であることを把握する。",
      "継続の雇用・在留活動を示す書類を整備する。",
      "地方出入国在留管理局で在留期間更新許可申請を行う。",
      "処理期間の目安は概ね2週間〜1ヶ月とされている。",
    ],
    en: [
      "Check the current period-of-stay expiry; applications are accepted from about three months before expiry.",
      "Prepare documents evidencing continued employment or residence activity.",
      "File the period-of-stay renewal application at the regional Immigration Services Bureau.",
      "The general standard processing period guideline is roughly two weeks to one month.",
    ],
    id: [
      "Periksa masa berlaku status tinggal saat ini; permohonan diterima sekitar tiga bulan sebelum masa berlaku habis.",
      "Siapkan dokumen yang membuktikan kelanjutan pekerjaan atau kegiatan tinggal.",
      "Ajukan permohonan perpanjangan masa tinggal di Biro Imigrasi regional.",
      "Pedoman masa proses standar umum adalah sekitar dua minggu hingga satu bulan.",
    ],
  },
  tokutei_katsudo_bridge: {
    ja: [
      "技能実習の修了証明書等を準備する。",
      "特定活動 (特定技能移行準備) の必要書類を公式案内で確認する。",
      "地方出入国在留管理局で在留資格変更許可申請を行う。",
      "必要な試験合格等の条件を整えた後、改めて特定技能1号への在留資格変更許可申請を行う。",
    ],
    en: [
      "Prepare Technical Intern Training completion certificates and related documents.",
      "Check the required documents for Designated Activities (bridge to SSW) on official guidance.",
      "File a status change application to Designated Activities at the regional Immigration Services Bureau.",
      "After meeting the required assessment conditions, file a further status change application to Specified Skilled Worker (i).",
    ],
    id: [
      "Siapkan sertifikat penyelesaian Pemagangan Teknis dan dokumen terkait.",
      "Periksa dokumen yang diperlukan untuk Kegiatan Khusus (masa transisi SSW) pada panduan resmi.",
      "Ajukan permohonan perubahan status ke Kegiatan Khusus di Biro Imigrasi regional.",
      "Setelah memenuhi syarat penilaian yang diperlukan, ajukan permohonan perubahan status lanjutan ke Specified Skilled Worker (i).",
    ],
  },
  not_applicable: {
    ja: [
      "本ツールでは判定できない状況です。",
      "行政書士または弁護士に個別の状況を相談してください。",
      "出入国在留管理庁の公式案内 (https://www.moj.go.jp/isa/) も参照してください。",
    ],
    en: [
      "This tool cannot make a determination for this situation.",
      "Please consult a gyoseishoshi or attorney about individual circumstances.",
      "Refer also to the Immigration Services Agency official guidance (https://www.moj.go.jp/isa/).",
    ],
    id: [
      "Alat ini tidak dapat membuat penentuan untuk situasi ini.",
      "Silakan konsultasikan keadaan individu dengan gyoseishoshi atau pengacara.",
      "Lihat juga panduan resmi Immigration Services Agency (https://www.moj.go.jp/isa/).",
    ],
  },
};

function normalizeClassifyIndustry(
  industry: ClassifyProcedureInput["industry"],
): SswIndustry | undefined {
  if (industry === undefined || industry === "other") return undefined;
  if (industry === "manufacturing" || industry === "electronics") {
    return "industrial_products_manufacturing";
  }
  if (industry === "automobile_repair") return "automobile_maintenance";
  if (industry === "lodging") return "accommodation";
  return industry;
}

const SECTOR_GUIDANCE_JA: Readonly<Record<SswIndustry, string>> = {
  nursing_care:
    "【介護分野の重要ポイント】①特定技能は1号のみ設定（長期就労は国家資格『介護福祉士』取得により在留資格『介護』へ変更）、②試験ルートは介護技能評価試験＋介護日本語評価試験＋JFT-Basic/JLPT N4以上の3点が必須（介護職種の技能実習2号良好修了・介護福祉士養成施設修了・EPA介護福祉士候補者4年満了は全免除。他分野の技能実習2号修了者はJFT-Basic/N4のみ免除で介護技能・介護日本語は必須）、③初回受入企業も在留諸申請前に厚労省『介護分野における特定技能協議会』への入会・構成員証明書取得が必須、④直接雇用のみ（派遣不可）、⑤2025年4月より初任者研修等修了＋原則実務1年以上＋巡回訪問等実施機関（JICWELS等）の事前適合確認を受けた事業所で訪問系サービスへの従事が可能。",
  building_cleaning:
    "【ビルクリーニング分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ）。受入事業場は建築物衛生法に基づく建築物清掃業／建築物環境衛生総合管理業の登録、または建築物環境衛生管理技術者の選任が必要です。",
  linen_supply:
    "【リネンサプライ分野の重要ポイント】2026年6月1日運用開始（特定技能1号のみ・直接雇用のみ）。クリーニング業法届出および所定の衛生基準認定工場等の施設要件・分野参考様式第19-1号の確認が必要です。",
  industrial_products_manufacturing:
    "【工業製品製造業分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ）。在留諸申請の前に経済産業省『製造業特定技能外国人材受入協議・連絡会（特定技能外国人受入事業実施法人）』への登録確認が必要です。",
  construction:
    "【建設分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ）。在留諸申請の前に国土交通大臣による『建設特定技能受入計画』のオンライン認定、建設技能人材機構（JAC）等への加入、建設キャリアアップシステム（CCUS）の事業者・技能者登録および月給制等の報酬要件充足が必須です。",
  shipbuilding:
    "【造船・舶用工業分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ・6業務区分）。造船・舶用工業分野特定技能協議会への加入および分野参考様式第7-1号が必要です。",
  automobile_maintenance:
    "【自動車整備分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ）。地方運輸局長による自動車分解整備事業の認証を受けた事業場での受入れ・自動車整備分野特定技能協議会への加入が必要です。",
  aviation:
    "【航空分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ・空港グランドハンドリング／航空機整備）。航空分野特定技能協議会への加入および令和8年7月・10月改定の分野参考様式を確認してください。",
  accommodation:
    "【宿泊分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ）。旅館業法上の旅館・ホテル営業許可施設が対象（風俗営業関連施設は対象外）で、宿泊分野特定技能協議会への加入が必要です。",
  automobile_transportation:
    "【自動車運送業分野の重要ポイント】特定技能1号のみ・直接雇用のみ。トラック（第一種運転免許＋N4/JFT-Basic以上）、タクシー・バス（第二種運転免許＋新任運転者研修修了＋原則JLPT N3以上）の要件および働きやすい職場認証等の事業所要件が必要です（外免切替・研修準備には特定活動『特定自動車運送業準備』［トラック6月・バス/タクシー1年］あり）。",
  railway:
    "【鉄道分野の重要ポイント】特定技能1号のみ・直接雇用のみ。軌道整備・電気設備整備・車両整備・車両製造・運輸係員の5区分（運輸係員はJLPT N3以上必須）および鉄道分野特定技能協議会加入を確認してください。",
  logistics_warehouse:
    "【物流倉庫分野の重要ポイント】2026年10月1日受入開始（特定技能1号のみ・直接雇用のみ）。営業倉庫等における対象業務区分、物流倉庫分野特定技能協議会への加入、第3表の10および分野参考様式第20-1号／第20-2号を確認してください。",
  agriculture:
    "【農業分野の重要ポイント】特定技能1号・2号対応（耕種農業・畜産農業）。特定技能で労働者派遣形態が認められる2分野の1つであり、初回受入時も申請前に農林水産省『農業特定技能協議会』への加入・構成員証明書取得が必要です。",
  fishery:
    "【漁業分野の重要ポイント】特定技能1号・2号対応（漁業・養殖業）。特定技能で労働者派遣形態が認められる2分野の1つであり、申請前に水産庁『漁業特定技能協議会』への加入・構成員証明書取得が必要です。",
  food_manufacturing:
    "【飲食料品製造業分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ・酒類製造除く、一部スーパー惣菜製造を含む）。食品産業特定技能協議会への加入および分野参考様式第13-1号を確認してください。",
  food_service:
    "【外食業分野の重要ポイント】特定技能1号・2号対応（直接雇用のみ・風俗営業及び接待飲食業不可）。外食業1号は受入上限（5万人）到達見込みに伴い、2026年4月13日以降に受理された在留資格認定証明書交付申請（海外新規）は不交付、国内からの在留資格変更許可申請・移行準備特定活動も原則不許可（外食業1号からの転職、医療・福祉施設給食製造作業の技能実習修了者、既存の外食業移行準備特定活動からの移行を除く。在留期間更新・2号は通常審査：入管庁一次資料 03_00001.html 必読）。",
  forestry:
    "【林業分野の重要ポイント】特定技能1号のみ・直接雇用のみ（育林・素材生産等）。林業特定技能協議会への加入および分野参考様式第17-1号を確認してください。",
  wood_products:
    "【木材産業分野の重要ポイント】特定技能1号のみ・直接雇用のみ（製材・合板製造等の木材加工）。木材産業特定技能協議会への加入および分野参考様式第18-1号を確認してください。",
};

const SECTOR_GUIDANCE_EN: Readonly<Record<SswIndustry, string>> = {
  nursing_care:
    "[Nursing Care Key Rules] (1) SSW(i) only — long-term employment uses the separate 'Nursing Care' (介護) status via the national Certified Care Worker exam; (2) Exam route requires 3 passes: Nursing Care Skills + Nursing Care Japanese + JFT-Basic/JLPT N4+ (TITP II in nursing care, Care Worker Training Facility graduates, and 4-yr EPA candidates are fully exempt; TITP II from OTHER fields are exempt ONLY from JFT-Basic/N4 and MUST pass both Nursing Care Skills and Nursing Care Japanese); (3) MHLW Nursing Care SSW Council membership certificate is mandatory BEFORE visa filing even for first-time employers; (4) Direct hire only (dispatch prohibited); (5) Home-visit care (effective Apr 2025) requires initial care training + 1+ yr practical experience + prior JICWELS compliance verification.",
  building_cleaning:
    "[Building Cleaning Key Rules] SSW(i) & SSW(ii) eligible (direct hire only). Requires MHLW Building Cleaning SSW Council certificate before filing and statutory building-cleaning registration or licensed environmental sanitation engineer.",
  linen_supply:
    "[Linen Supply Key Rules] Activated Jun 1, 2026 — SSW(i) only, direct hire only. Requires Linen Supply SSW Council certificate before filing, Laundry Business Act inspection proof, and certified hygiene facility standards.",
  industrial_products_manufacturing:
    "[Industrial Products Manufacturing Key Rules] SSW(i) & SSW(ii) eligible (direct hire only). Prior registration with METI's Manufacturing SSW Council / Implementing Body is mandatory before filing.",
  construction:
    "[Construction Key Rules] SSW(i) & SSW(ii) eligible (direct hire only). Prior MLIT Construction SSW Acceptance Plan certification, JAC membership, CCUS company & worker registration, and monthly salary terms are mandatory before ISA filing.",
  shipbuilding:
    "[Shipbuilding & Marine Machinery Key Rules] SSW(i) & SSW(ii) eligible (direct hire only, 6 job categories). Requires MLIT Shipbuilding SSW Council membership certificate before filing.",
  automobile_maintenance:
    "[Automobile Maintenance Key Rules] SSW(i) & SSW(ii) eligible (direct hire only). Requires MLIT Auto Maintenance SSW Council certificate before filing and Regional Transport Bureau certified maintenance shop status.",
  aviation:
    "[Aviation Key Rules] SSW(i) & SSW(ii) eligible (direct hire only — ground handling & aircraft maintenance). Requires MLIT Aviation SSW Council certificate before filing.",
  accommodation:
    "[Accommodation Key Rules] SSW(i) & SSW(ii) eligible (direct hire only). Requires Tourism Agency Accommodation SSW Council certificate before filing and an Inns and Hotels Act hotel/ryokan operating permit.",
  automobile_transportation:
    "[Automobile Transportation Key Rules] SSW(i) only, direct hire only. Trucks require a Japanese Class 1 license + N4/JFT-Basic+; buses & taxis require a Japanese Class 2 license + newly appointed driver training + JLPT N3+ (Designated Activities prep stay available: 6m truck / 1y bus-taxi).",
  railway:
    "[Railway Key Rules] SSW(i) only, direct hire only (5 categories; Transport Staff requires JLPT N3+). Requires MLIT Railway SSW Council certificate before filing.",
  logistics_warehouse:
    "[Logistics Warehouse Key Rules] Launched Oct 1, 2026 — SSW(i) only, direct hire only. Requires MLIT Logistics Warehouse SSW Council certificate before filing, commercial warehouse proof, and Table 3-10 / Forms 20-1 & 20-2.",
  agriculture:
    "[Agriculture Key Rules] SSW(i) & SSW(ii) eligible (crop & livestock). One of ONLY two sectors permitting labor dispatch; MAFF Agriculture SSW Council certificate is mandatory before filing.",
  fishery:
    "[Fishery Key Rules] SSW(i) & SSW(ii) eligible (fishing & aquaculture). One of ONLY two sectors permitting labor dispatch; Fisheries Agency SSW Council certificate is mandatory before filing.",
  food_manufacturing:
    "[Food & Beverage Manufacturing Key Rules] SSW(i) & SSW(ii) eligible (direct hire only; excludes liquor, includes eligible supermarket delicatessen). Requires MAFF Food Industry SSW Council certificate before filing.",
  food_service:
    "[Food Service Key Rules] SSW(i) & SSW(ii) eligible (direct hire only; adult entertainment strictly prohibited). Due to the 50,000 SSW(i) cap, applications accepted on/after Apr 13, 2026 for COE are denied and domestic Change of Status / bridge Designated Activities are also denied in principle (except Food Service SSW(i) job transfers, medical/welfare meal-prep TIT graduates, or existing Food Service bridge holders; Extensions & SSW(ii) continue normally — see moj.go.jp/isa/applications/ssw/03_00001.html).",
  forestry:
    "[Forestry Key Rules] SSW(i) only, direct hire only. Requires Forestry Agency SSW Council membership certificate before filing and Form 17-1.",
  wood_products:
    "[Wood Industry Key Rules] SSW(i) only, direct hire only. Requires Wood Industry SSW Council membership certificate before filing and Form 18-1.",
};

const SECTOR_GUIDANCE_ID: Readonly<Record<SswIndustry, string>> = {
  nursing_care:
    "[Poin Penting Perawatan Lansia] (1) Hanya SSW(i) — jalur jangka panjang beralih ke status tinggal 'Perawatan Lansia' (介護) melalui ujian nasional Kaigo Fukushishi; (2) Jalur ujian wajib lulus 3 tes: Keterampilan Kaigo + Bahasa Jepang Kaigo + JFT-Basic/JLPT N4+ (lulusan TITP II bidang lain HANYA bebas JFT-Basic/N4 dan tetap wajib tes Keterampilan Kaigo & Bahasa Jepang Kaigo); (3) Sertifikat keanggotaan Dewan SSW Kaigo wajib SEBELUM pengajuan visa; (4) Hanya kontrak langsung (dispatch dilarang); (5) Layanan kunjungan rumah (mulai Apr 2025) wajib pelatihan awal + pengalaman >=1 thn + konfirmasi JICWELS.",
  building_cleaning:
    "[Poin Penting Pembersihan Gedung] SSW(i) & SSW(ii) (hanya kontrak langsung). Wajib sertifikat Dewan SSW sebelum pengajuan dan registrasi usaha pembersihan gedung.",
  linen_supply:
    "[Poin Penting Linen Supply] Mulai 1 Jun 2026 — hanya SSW(i) & kontrak langsung. Wajib sertifikat Dewan SSW sebelum pengajuan dan sertifikasi standar higienis pabrik.",
  industrial_products_manufacturing:
    "[Poin Penting Manufaktur Industri] SSW(i) & SSW(ii) (hanya kontrak langsung). Wajib registrasi Dewan SSW Manufaktur METI sebelum pengajuan.",
  construction:
    "[Poin Penting Konstruksi] SSW(i) & SSW(ii) (hanya kontrak langsung). Wajib sertifikasi Rencana Penerimaan MLIT, keanggotaan JAC, registrasi CCUS, dan gaji bulanan sebelum pengajuan imigrasi.",
  shipbuilding:
    "[Poin Penting Perkapalan] SSW(i) & SSW(ii) (hanya kontrak langsung, 6 kategori). Wajib sertifikat Dewan SSW Perkapalan sebelum pengajuan.",
  automobile_maintenance:
    "[Poin Penting Perawatan Mobil] SSW(i) & SSW(ii) (hanya kontrak langsung). Wajib sertifikat Dewan SSW dan sertifikasi bengkel resmi Biro Transportasi Regional.",
  aviation:
    "[Poin Penting Penerbangan] SSW(i) & SSW(ii) (hanya kontrak langsung — ground handling & perawatan pesawat). Wajib sertifikat Dewan SSW sebelum pengajuan.",
  accommodation:
    "[Poin Penting Akomodasi] SSW(i) & SSW(ii) (hanya kontrak langsung). Wajib sertifikat Dewan SSW dan izin usaha hotel/ryokan.",
  automobile_transportation:
    "[Poin Penting Transportasi Mobil] Hanya SSW(i) & kontrak langsung. Truk: SIM Kelas 1 + N4+; Bus/Taksi: SIM Kelas 2 + pelatihan pengemudi baru + JLPT N3+.",
  railway:
    "[Poin Penting Perkeretaapian] Hanya SSW(i) & kontrak langsung (5 kategori; Staf Transportasi wajib JLPT N3+). Wajib sertifikat Dewan SSW sebelum pengajuan.",
  logistics_warehouse:
    "[Poin Penting Gudang Logistik] Mulai 1 Okt 2026 — hanya SSW(i) & kontrak langsung. Wajib sertifikat Dewan SSW Gudang Logistik, bukti gudang komersial, serta Tabel 3-10.",
  agriculture:
    "[Poin Penting Pertanian] SSW(i) & SSW(ii). Salah satu dari 2 sektor yang mengizinkan penyaluran (dispatch); wajib sertifikat Dewan SSW Pertanian sebelum pengajuan.",
  fishery:
    "[Poin Penting Perikanan] SSW(i) & SSW(ii). Salah satu dari 2 sektor yang mengizinkan penyaluran (dispatch); wajib sertifikat Dewan SSW Perikanan sebelum pengajuan.",
  food_manufacturing:
    "[Poin Penting Manufaktur Makanan] SSW(i) & SSW(ii) (hanya kontrak langsung). Wajib sertifikat Dewan SSW Industri Pangan sebelum pengajuan.",
  food_service:
    "[Poin Penting Layanan Makanan] SSW(i) & SSW(ii) (hanya kontrak langsung). Akibat batas kuota 50.000 SSW(i), mulai 13 Apr 2026 permohonan COE ditolak dan Perubahan Status domestik juga pada prinsipnya ditolak (kecuali pindah kerja sesama SSW(i) layanan makanan, lulusan pemagangan makanan medis/kesejahteraan, atau pemegang Kegiatan Khusus transisi; Perpanjangan & SSW(ii) tetap normal).",
  forestry:
    "[Poin Penting Kehutanan] Hanya SSW(i) & kontrak langsung. Wajib sertifikat Dewan SSW Kehutanan sebelum pengajuan.",
  wood_products:
    "[Poin Penting Industri Kayu] Hanya SSW(i) & kontrak langsung. Wajib sertifikat Dewan SSW Industri Kayu sebelum pengajuan.",
};

export interface SectorClassifyGuidance {
  rationaleSuffix?: string;
  extraNextSteps: string[];
  extraAssumptions: string[];
}

export function buildSectorClassifyGuidance(
  args: ClassifyProcedureInput,
  decision: ClassifyDecision,
  lang: Lang,
): SectorClassifyGuidance {
  const sector = normalizeClassifyIndustry(args.industry);
  const extraNextSteps: string[] = [];
  const extraAssumptions: string[] = [];
  const rationaleNotes: string[] = [];

  if (
    args.targetStatus === "tokutei_ginou_2" &&
    sector !== undefined &&
    !isSsw2EligibleIndustry(sector)
  ) {
    if (sector === "nursing_care") {
      rationaleNotes.push(
        lang === "ja"
          ? "【重要注意：介護分野には特定技能2号はありません】介護分野は特定技能2号の対象外であり、国家資格『介護福祉士』を取得して専門的・技術的分野の在留資格『介護』（更新回数制限なし・家族帯同可）へ在留資格変更許可申請を行う制度設計となっています。"
          : lang === "id"
            ? "[Penting] Bidang Perawatan Lansia (Kaigo) tidak memiliki SSW (ii); jalur jangka panjangnya adalah memperoleh kualifikasi nasional Kaigo Fukushishi lalu beralih ke status tinggal 'Perawatan Lansia' (介護)."
            : "[Important] Nursing Care is not covered by Specified Skilled Worker (ii); the official long-term pathway is obtaining the national Certified Care Worker (介護福祉士) qualification and changing to the 'Nursing Care' (介護) status of residence.",
      );
      extraAssumptions.push(
        "Nursing Care (nursing_care) is SSW(i)-only; long-term transition uses the separate 'Nursing Care' (介護) status via Certified Care Worker qualification rather than SSW(ii).",
      );
    } else {
      rationaleNotes.push(
        lang === "ja"
          ? `【重要注意：特定技能2号対象外分野】指定された分野（${sector}）は現在『特定技能1号』のみが対象であり、『特定技能2号』の対象11分野には含まれていません。`
          : lang === "id"
            ? `[Penting] Sektor '${sector}' saat ini hanya mencakup SSW (i) dan belum termasuk dalam 11 sektor SSW (ii).`
            : `[Important] The '${sector}' sector currently covers Specified Skilled Worker (i) only and is not among the 11 sectors eligible for SSW (ii).`,
      );
      extraAssumptions.push(
        `Sector '${sector}' is currently eligible for SSW(i) only, not SSW(ii).`,
      );
    }
  }

  if (sector !== undefined) {
    rationaleNotes.push(
      lang === "ja"
        ? SECTOR_GUIDANCE_JA[sector]
        : lang === "id"
          ? SECTOR_GUIDANCE_ID[sector]
          : SECTOR_GUIDANCE_EN[sector],
    );
  }

  if (decision.type !== "not_applicable") {
    if (decision.type === "ninte_shoumeisho_koufu") {
      extraNextSteps.push(
        lang === "ja"
          ? "初回受入時は申請前に事業所・住居地の市区町村へ『協力確認書』を提出し、在留資格認定証明書交付申請書（手数料無料）に提出日・提出先を記載する。"
          : lang === "id"
            ? "Untuk penerimaan pertama, ajukan 'Surat Konfirmasi Kerja Sama' ke pemerintah daerah sebelum permohonan COE (bebas biaya imigrasi)."
            : "For first-time acceptance, file the municipal 'Cooperation Confirmation' before the COE application (immigration fee: ¥0) and record the filing date on the form.",
      );
    } else {
      extraNextSteps.push(
        lang === "ja"
          ? "2026年10月1日以降の国内変更・更新申請では在留期間別新料金（例：1年許可は窓口33,000円［印紙］／オンライン27,000円＋決済手数料330円［コンビニ・銀行決済］、6月許可は18,000円／15,000円＋330円）を確認する。"
          : lang === "id"
            ? "Untuk permohonan perubahan/perpanjangan mulai 1 Oktober 2026, periksa tarif berjenjang baru (mis. izin 1 tahun: ¥33.000 loket / ¥27.000 + ¥330 daring; 6 bulan: ¥18.000 / ¥15.000 + ¥330)."
            : "For domestic Change/Extension filings on or after October 1, 2026, verify the period-tiered fee schedule (e.g., 1-year grant: ¥33,000 counter / ¥27,000 + ¥330 fee online; 6-month grant: ¥18,000 / ¥15,000 + ¥330).",
      );
    }
  }

  return {
    ...(rationaleNotes.length > 0 ? { rationaleSuffix: rationaleNotes.join(" ") } : {}),
    extraNextSteps,
    extraAssumptions,
  };
}
