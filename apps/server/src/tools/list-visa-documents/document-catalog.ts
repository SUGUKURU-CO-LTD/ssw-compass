import {
  type ApplicantProfileType,
  type DocumentEntry,
  type FormProcedureType,
  type FormSectionType,
  type FormsCatalogEntryType,
  isSsw2EligibleIndustry,
  type ListVisaDocumentsInput,
  type ReceivingOrganizationProfileType,
  type SupportedLanguage,
} from "@ssw/shared-types";
import { loadFormsCatalog } from "../../forms-catalog.js";

/**
 * Document catalog grounded in 出入国在留管理庁 official checklists (令和8年10月9日改定版:
 * 第1表 001472567.xlsx / 001472570.xlsx, 第2表の1 001446501.xlsx, 第2表の2 001468651.xlsx,
 * 第3表の1〜18 及び参考様式一覧 10_00020.html / nyuukokukanri07_00201.html).
 */

type Lang = "ja" | "en" | "id";

function label(ja: string, en: string, id: string): Record<Lang, string> {
  return { ja, en, id };
}

function isTable21EligibleProfile(profile: ReceivingOrganizationProfileType | undefined): boolean {
  return (
    profile === "table2_1_eligible" ||
    profile === "listed_company" ||
    profile === "mutual_company" ||
    profile === "innovation_company" ||
    profile === "withholding_tax_10m" ||
    profile === "continuous_acceptance_3y"
  );
}

function isOmissionEligibleProfile(profile: ReceivingOrganizationProfileType | undefined): boolean {
  return profile === "same_fiscal_year_repeat" || isTable21EligibleProfile(profile);
}

function computeRequiredAndOmittedSections(
  procedure: Exclude<FormProcedureType, "all"> | undefined,
  profile: ReceivingOrganizationProfileType | undefined,
): {
  requiredSections: ReadonlySet<FormSectionType> | undefined;
  omittedSections: ReadonlySet<FormSectionType>;
} {
  if (procedure === "renewal") {
    return {
      requiredSections: new Set<FormSectionType>(["table1", "table3"]),
      omittedSections: new Set<FormSectionType>(["table2_1", "table2_2", "table2_3"]),
    };
  }
  if (profile === undefined) {
    return { requiredSections: undefined, omittedSections: new Set<FormSectionType>() };
  }
  if (profile === "not_applicable" || profile === "same_fiscal_year_repeat") {
    return {
      requiredSections: new Set<FormSectionType>(["table1", "table3"]),
      omittedSections: new Set<FormSectionType>(["table2_1", "table2_2", "table2_3"]),
    };
  }
  if (isTable21EligibleProfile(profile)) {
    return {
      requiredSections: new Set<FormSectionType>(["table1", "table2_1", "table3"]),
      omittedSections: new Set<FormSectionType>(["table2_2", "table2_3"]),
    };
  }
  if (profile === "corporation") {
    return {
      requiredSections: new Set<FormSectionType>(["table1", "table2_2", "table3"]),
      omittedSections: new Set<FormSectionType>(["table2_1", "table2_3"]),
    };
  }
  return {
    requiredSections: new Set<FormSectionType>(["table1", "table2_3", "table3"]),
    omittedSections: new Set<FormSectionType>(["table2_1", "table2_2"]),
  };
}

const DOC_EMPLOYMENT_CONTRACT: DocumentEntry = {
  id: "employment_contract",
  label: label(
    "特定技能雇用契約書の写し（参考様式第1-5号）",
    "Copy of SSW employment contract (Ref. Form 1-5)",
    "Salinan kontrak kerja SSW (Formulir Ref. 1-5)",
  ),
  description:
    "【受入企業作成・申請人母国語確認＆双方署名】受入機関と申請人との間で締結された特定技能雇用契約書の写し（参考様式第1-5号）。申請人本人が十分に理解できる言語（英語及び9か国語併記版あり）で内容を確認した上で署名する必要があります。",
  category: "required",
  status: "required",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001338975.docx",
  applicantUnderstandingRequired: true,
  multilingualTemplateAvailable: true,
  multilingualSourceUrl: "https://www.moj.go.jp/isa/applications/ssw/10_00020.html",
};

function buildApplicationFormDoc(
  procedure: Exclude<FormProcedureType, "all"> | undefined,
): DocumentEntry {
  if (procedure === "coe") {
    return {
      id: "zairyu_application_form",
      label: label(
        "在留資格認定証明書交付申請書（別記第6号の3様式）＋規格写真1葉（縦4cm×横3cm）",
        "Certificate of Eligibility application form (Form 6-3) + 1 photo (4cm×3cm)",
        "Formulir permohonan Certificate of Eligibility (Formulir 6-3) + 1 pasfoto (4cm×3cm)",
      ),
      description:
        "【申請人側（規格写真・本人署名）＋受入企業側（所属機関作成欄）】海外にいる申請人を新たに呼び寄せる場合の公式申請書（別記第6号の3様式）。申請前6か月以内に撮影された無帽・無背景の規格写真1葉を添えます。初回受入時は市区町村へ事前提出した『協力確認書』の提出年月日・提出先を申請書に記載します。",
      category: "required",
      status: "required",
      group: "table1",
      ministry: "出入国在留管理庁",
      trustLevel: "primary_source",
      sourceUrl: "https://www.moj.go.jp/isa/content/930003863.xlsx",
    };
  }
  if (procedure === "change") {
    return {
      id: "zairyu_application_form",
      label: label(
        "在留資格変更許可申請書（別記第30号様式）＋規格写真1葉＋旅券・在留カードの提示",
        "Change of Status application form (Form 30) + 1 photo + travel document & zairyu card presentation",
        "Formulir Perubahan Status Tinggal (Formulir 30) + 1 pasfoto + penunjukan dokumen perjalanan & kartu zairyu",
      ),
      description:
        "【申請人側（規格写真・旅券／在留カード提示・本人署名）＋受入企業側（所属機関作成欄）】日本国内に在留中の申請人が特定技能へ切り替える場合の公式申請書（別記第30号様式）。規格写真1葉（縦4cm×横3cm）の添付およびパスポート・在留カードの提示が必要です。初回受入時は市区町村へ事前提出した『協力確認書』の提出年月日・提出先を申請書に記載します。",
      category: "required",
      status: "required",
      group: "table1",
      ministry: "出入国在留管理庁",
      trustLevel: "primary_source",
      sourceUrl: "https://www.moj.go.jp/isa/content/930003860.xlsx",
    };
  }
  if (procedure === "renewal") {
    return {
      id: "zairyu_application_form",
      label: label(
        "在留期間更新許可申請書（別記第30号の2様式）＋規格写真1葉＋旅券・在留カードの提示",
        "Extension of Period of Stay application form (Form 30-2) + 1 photo + travel document & zairyu card presentation",
        "Formulir Perpanjangan Masa Tinggal (Formulir 30-2) + 1 pasfoto + dokumen perjalanan & kartu zairyu",
      ),
      description:
        "【申請人側＋受入企業側】特定技能の在留期間を更新する場合の公式申請書（別記第30号の2様式）。原則として在留期限の約3か月前から申請可能です。",
      category: "required",
      status: "required",
      group: "table1",
      ministry: "出入国在留管理庁",
      trustLevel: "primary_source",
      sourceUrl: "https://www.moj.go.jp/isa/content/930003861.xlsx",
    };
  }
  return {
    id: "zairyu_application_form",
    label: label(
      "在留資格認定証明書交付申請書（別記第6号の3） / 在留資格変更許可申請書（別記第30号）＋規格写真1葉",
      "Certificate of Eligibility (Form 6-3) / Change of Status (Form 30) application form + 1 photo",
      "Formulir Certificate of Eligibility (Formulir 6-3) / Perubahan Status (Formulir 30) + 1 pasfoto",
    ),
    description:
      "【申請人側＋受入企業側】海外からの新規呼寄せは別記第6号の3様式（認定）、国内在留からの切替えは別記第30号様式（変更）、期間更新は別記第30号の2様式を使用します。初回受入時は市区町村へ事前提出した『協力確認書』の提出日・提出先を記載します。",
    category: "required",
    status: "required",
    group: "table1",
    ministry: "出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
  };
}

const DOC_RESUME_REQUIRED: DocumentEntry = {
  id: "resume",
  label: label("履歴書", "Résumé", "Daftar riwayat hidup"),
  description:
    "【申請人側】学歴・職歴を時系列で記載した書類（特定技能2号や技術・人文知識・国際業務等で確認対象。なお特定技能1号の第1表では令和8年10月改定時点で参考様式第1-1号は廃止）。",
  category: "required",
  status: "required",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/10_00020.html",
};

const DOC_SUPPORT_PLAN: DocumentEntry = {
  id: "support_plan",
  label: label(
    "1号特定技能外国人支援計画書の写し（参考様式第1-17号）",
    "Support plan for SSW (i) foreign nationals (Ref. Form 1-17)",
    "Rencana dukungan untuk pekerja asing SSW (i) (Formulir Ref. 1-17)",
  ),
  description:
    "【受入企業作成・申請人母国語確認＆署名】特定技能1号の受入機関が地方公共団体の共生施策も踏まえて作成する支援計画書（参考様式第1-17号）。申請人本人が理解できる言語併記版で確認・署名が必要です（登録支援機関へ全部委託する場合は参考様式第1-25号も添付、自社支援時は第1-25号不要）。",
  category: "required",
  status: "required",
  group: "reference_form",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001459168.xlsx",
  applicantUnderstandingRequired: true,
  multilingualTemplateAvailable: true,
  multilingualSourceUrl: "https://www.moj.go.jp/isa/applications/ssw/10_00020.html",
};

const DOC_PLEDGE: DocumentEntry = {
  id: "pledge",
  label: label(
    "提出書類一覧表・確認表（表紙）及び受入機関誓約書",
    "Official document checklist cover sheet & receiving organisation pledge",
    "Lembar sampul daftar periksa dokumen resmi & surat pernyataan organisasi penerima",
  ),
  description:
    "【受入企業側】出入国在留管理庁が定める提出書類一覧表・確認表（表紙）および各分野の誓約書により、法令遵守・支援体制・分野別協議会加入等を誓約します。",
  category: "required",
  status: "required",
  group: "table2",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
};

const DOC_SKILL_TEST: DocumentEntry = {
  id: "skill_test_certificate",
  label: label(
    "分野別技能評価試験の合格証明書の写し",
    "Skills evaluation test pass certificate (sector-specific)",
    "Salinan sertifikat lulus ujian evaluasi keterampilan (khusus sektor)",
  ),
  description:
    "【申請人側】希望する特定産業分野の技能評価試験に合格したことを証する書類（同一対応職種の技能実習2号良好修了等の免除ルートに該当する場合は省略可）。",
  category: "conditional",
  status: "applicant_specific",
  group: "table3",
  ministry: "所管省庁・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri01_00135.html",
};

const DOC_JLPT_CERT: DocumentEntry = {
  id: "japanese_test_certificate",
  label: label(
    "日本語能力試験合格証明書の写し（JFT-Basic 判定結果通知書 又は JLPT N4以上）",
    "Japanese-language test certificate (JFT-Basic pass notice or JLPT N4+)",
    "Salinan sertifikat ujian bahasa Jepang (JFT-Basic atau JLPT N4 ke atas)",
  ),
  description:
    "【申請人側】国際交流基金日本語基礎テスト（JFT-Basic）の判定結果通知書写し、または日本語能力試験（JLPT）N4以上の合格証写し（職種を問わず技能実習2号良好修了者は免除可）。",
  category: "conditional",
  status: "applicant_specific",
  group: "table3",
  ministry: "国際交流基金・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri01_00135.html",
};

const DOC_NURSING_CARE_JP_TEST: DocumentEntry = {
  id: "nursing_care_japanese_test_certificate",
  label: label(
    "介護日本語評価試験の合格証明書の写し（介護分野固有・JFT-Basic／JLPT N4に加えて必須）",
    "Nursing Care Japanese Language Evaluation Test pass certificate (mandatory in addition to JFT-Basic/JLPT N4)",
    "Salinan sertifikat lulus Ujian Evaluasi Bahasa Jepang Perawatan Lansia (wajib selain JFT-Basic/JLPT N4)",
  ),
  description:
    "【申請人側】介護分野の特定技能1号（試験ルート）では、介護技能評価試験およびJFT-Basic／JLPT N4以上に加えて『介護日本語評価試験』の合格証明書写しが必須です（介護職種の技能実習2号良好修了者・介護福祉士養成施設修了者・EPA介護福祉士候補者4年満了者［直近の国家試験で合格基準点5割以上等の要件充足］は全試験免除。なお農業・製造等の他分野の技能実習2号良好修了者はJFT-Basic／JLPT N4のみ免除となり、介護技能評価試験と介護日本語評価試験の2つは免除されず受験必須です）。",
  category: "conditional",
  status: "applicant_specific",
  group: "table3",
  ministry: "厚生労働省",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001446507.xlsx",
};

const DOC_NURSING_CARE_COUNCIL_CERT: DocumentEntry = {
  id: "nursing_care_council_certificate",
  label: label(
    "介護分野における特定技能協議会の構成員証明書（特定技能所属機関・初回受入時も申請前入会必須）",
    "Nursing Care SSW Council membership certificate (mandatory BEFORE visa filing even for first-time employers)",
    "Sertifikat keanggotaan Dewan SSW Perawatan Lansia (wajib SEBELUM pengajuan visa termasuk perusahaan pertama kali)",
  ),
  description:
    "【受入企業側（申請前入会必須）】令和6年6月15日以降の申請では、初めて特定技能外国人を受け入れる企業も在留諸申請の前に厚生労働省『介護分野における特定技能協議会』へ入会し、構成員証明書（裏面に実際に就労させる事業所名・サービス種別コード等の記載があるもの）を取得・添付することが必須です。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "厚生労働省・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001446507.xlsx",
};

const DOC_NURSING_CARE_HOME_VISIT: DocumentEntry = {
  id: "nursing_care_home_visit_verification",
  label: label(
    "訪問系サービス従事に関する適合確認書等の写し（2025年4月施行・訪問介護等に従事させる事業所のみ必須）",
    "Home-visit care compliance verification certificate (effective Apr 2025 — required ONLY when assigning home-visit care)",
    "Salinan surat konfirmasi kepatuhan layanan kunjungan rumah (berlaku Apr 2025 — wajib HANYA bila ditugaskan pada kunjungan rumah)",
  ),
  description:
    "【受入企業側＋申請人要件（訪問系サービス従事時のみ・施設系のみは不要）】2025年4月施行。訪問介護等の訪問系サービスに従事させる場合、外国人本人の介護職員初任者研修課程等の修了および原則介護事業所での実務経験1年以上に加え、受入事業所が5つの遵守事項（研修・同行OJT・キャリアアップ計画・ハラスメント対策・ICT等環境整備）を満たすことについて巡回訪問等実施機関（国際厚生事業団 JICWELS等）の事前審査を受け、『適合確認書』の交付を受けていることが必要です。",
  category: "conditional",
  status: "sector_specific",
  group: "table3",
  ministry: "厚生労働省",
  trustLevel: "primary_source",
  sourceUrl: "https://www.mhlw.go.jp/stf/newpage_000117702.html",
};

const DOC_CONSTRUCTION_MLIT_PLAN: DocumentEntry = {
  id: "construction_mlit_acceptance_plan_cert",
  label: label(
    "建設特定技能受入計画の認定証の写し（国土交通大臣事前認定・JAC加入・CCUS登録必須）",
    "Copy of MLIT Construction SSW Acceptance Plan certification (prior MLIT approval, JAC membership & CCUS registration required)",
    "Salinan sertifikat Rencana Penerimaan SSW Konstruksi MLIT (wajib persetujuan awal MLIT, keanggotaan JAC & registrasi CCUS)",
  ),
  description:
    "【受入企業側（在留諸申請前の事前認定必須）】建設分野では、出入国在留管理庁への申請前に国土交通省オンライン申請システムで『建設特定技能受入計画』の認定を受ける必要があります。建設技能人材機構（JAC）または正会員団体への加入、建設キャリアアップシステム（CCUS）への事業者・技能者登録、および月給制による安定的な報酬要件の充足が必須です。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "国土交通省・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001471187.xlsx",
};

const DOC_MANUFACTURING_COUNCIL_CERT: DocumentEntry = {
  id: "industrial_manufacturing_council_registration",
  label: label(
    "製造業特定技能外国人材受入協議・連絡会（特定技能外国人受入事業実施法人）の登録確認書類",
    "METI Manufacturing SSW Council / Implementing Body registration confirmation",
    "Bukti registrasi Dewan / Badan Pelaksana Penerimaan SSW Manufaktur METI",
  ),
  description:
    "【受入企業側】工業製品製造業分野（旧素形材・産業機械・電気電子情報関連の3分野統合）では、在留諸申請に当たり経済産業省『特定技能外国人受入事業実施法人（製造業特定技能外国人材受入協議・連絡会）』への加入・登録手続きと分野参考様式第3-1号・第3-3号・第3-4号の確認が必要です。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "経済産業省・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.meti.go.jp/policy/mono_info_service/gaikokujinzai/index.html",
};

const DOC_AUTO_TRANSPORT_LICENSE: DocumentEntry = {
  id: "automobile_transport_license_and_training",
  label: label(
    "日本の自動車運転免許証の写し・新任運転者研修修了証等（バス・タクシーは第二種免許＋原則JLPT N3以上必須）",
    "Copy of Japanese driver's license & newly appointed driver training certificate (Class 2 license + JLPT N3+ required for bus/taxi)",
    "Salinan SIM Jepang & sertifikat pelatihan pengemudi baru (SIM Kelas 2 + JLPT N3+ wajib untuk bus/taksi)",
  ),
  description:
    "【申請人側＋受入企業側】自動車運送業分野では、トラック区分は日本の第一種運転免許＋JFT-Basic又はJLPT N4以上、タクシー・バス区分は日本の第二種運転免許＋新任運転者研修修了＋原則JLPT N3以上が必須です（外免切替や新任運転者研修を日本国内で行うための在留資格『特定活動（特定自動車運送業準備）』［トラック6月・バス/タクシー1年］からの切替ルートあり）。受入企業には運転者職場環境良好度認証（働きやすい職場認証制度）等の要件があります。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "国土交通省・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001472534.pdf",
};

const DOC_FOOD_SERVICE_COE_CAP_WARNING: DocumentEntry = {
  id: "food_service_coe_quota_restriction_notice",
  label: label(
    "【最重要運用制限】外食業分野（特定技能1号）5万人受入上限に伴う認定『不交付』・国内変更『原則不許可』措置の確認",
    "[Critical Notice] Food Service SSW(i) 50,000-cap suspension: COE denied & domestic Change denied in principle (from Apr 13, 2026)",
    "[Penting] Pembatasan kuota 50.000 SSW(i) Layanan Makanan: COE ditolak & Perubahan Status domestik pada prinsipnya ditolak (mulai 13 Apr 2026)",
  ),
  description:
    "【申請前の最重要確認（2026年4月13日施行）】外食業分野の特定技能1号は受入上限（5万人）到達見込みに伴い、2026年4月13日以降に受理された①在留資格認定証明書交付申請（海外からの新規呼寄せ）は『不交付』、②国内からの在留資格変更許可申請および特定活動（移行準備）への変更申請も『原則不許可』（例：留学生等からの新規変更は不許可）とされています。国内変更で審査対象となる例外は、ⓐ既に外食業1号で在留中の方の転職、ⓑ技能実習『医療・福祉施設給食製造作業』修了者の移行、ⓒ既に外食業の特定活動（特定技能1号移行準備）を受けている方の移行のみです（在留期間更新許可申請および特定技能2号は通常どおり審査）。必ず出入国在留管理庁一次資料（03_00001.html）を確認してください。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "出入国在留管理庁・農林水産省",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/03_00001.html",
};

const DOC_SECTOR_PREREQ_BY_INDUSTRY: Partial<
  Readonly<Record<NonNullable<DocumentLookupInput["industry"]>, DocumentEntry>>
> = {
  building_cleaning: {
    id: "building_cleaning_registration_and_council_cert",
    label: label(
      "ビルクリーニング分野特定技能協議会の構成員証明書（申請前入会必須）＋建築物清掃業登録証明書又は環境衛生管理技術者免状等の写し",
      "Building Cleaning SSW Council certificate (prior membership required) + building cleaning registration / engineer license copy",
      "Sertifikat Dewan SSW Pembersihan Gedung (wajib sebelum pengajuan) + bukti registrasi usaha / lisensi teknisi sanitasi",
    ),
    description:
      "【受入企業側（申請前入会必須）】厚生労働省『ビルクリーニング分野特定技能協議会』の構成員証明書（初回受入時も申請前加入必須）に加え、就労事業場が建築物衛生法に基づく建築物清掃業・建築物環境衛生総合管理業の登録を受けていること、または建築物環境衛生管理技術者が選任されていることを証する書類が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "厚生労働省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001446508.xlsx",
  },
  linen_supply: {
    id: "linen_supply_hygiene_and_council_cert",
    label: label(
      "リネンサプライ分野特定技能協議会の構成員証明書（申請前入会必須）＋クリーニング所検査確認済証・衛生基準認定証等の写し",
      "Linen Supply SSW Council certificate (prior membership required) + laundry facility inspection & hygiene certification copy",
      "Sertifikat Dewan SSW Linen Supply (wajib sebelum pengajuan) + sertifikasi inspeksi fasilitas & standar higienis",
    ),
    description:
      "【受入企業側（2026年6月1日運用開始・申請前入会必須）】厚生労働省『リネンサプライ分野特定技能協議会』の構成員証明書、クリーニング業法に基づくクリーニング所開設検査確認済証等の写し、および医療関連サービスマークまたはリネンサプライ衛生基準認定工場等の施設要件立証資料が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "厚生労働省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471185.xlsx",
  },
  shipbuilding: {
    id: "shipbuilding_council_certificate",
    label: label(
      "造船・舶用工業分野特定技能協議会の構成員証明書（初回受入時も申請前入会必須）",
      "Shipbuilding & Marine Machinery SSW Council membership certificate (mandatory before filing)",
      "Sertifikat keanggotaan Dewan SSW Perkapalan & Mesin Kelautan (wajib sebelum pengajuan)",
    ),
    description:
      "【受入企業側（申請前入会必須）】国土交通省『造船・舶用工業分野特定技能協議会』の構成員証明書および6業務区分に応じた事業該当確認資料が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "国土交通省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471188.xlsx",
  },
  automobile_maintenance: {
    id: "automobile_maintenance_certified_shop_and_council_cert",
    label: label(
      "自動車整備分野特定技能協議会の構成員証明書（申請前入会必須）＋地方運輸局長の自動車分解整備事業認証書等の写し",
      "Auto Maintenance SSW Council certificate + Regional Transport Bureau certified maintenance shop proof",
      "Sertifikat Dewan SSW Perawatan Mobil + bukti bengkel resmi tersertifikasi Biro Transportasi Regional",
    ),
    description:
      "【受入企業側（申請前入会必須）】国土交通省『自動車整備分野特定技能協議会』の構成員証明書に加え、就労事業場が道路運送車両法に基づく地方運輸局長の『自動車分解整備事業（特定整備事業）』認証を受けていること（認証工場）を証する書類が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "国土交通省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471189.xlsx",
  },
  aviation: {
    id: "aviation_council_certificate",
    label: label(
      "航空分野特定技能協議会の構成員証明書（申請前入会必須・空港グランドハンドリング／航空機整備）",
      "Aviation SSW Council membership certificate (mandatory before filing — ground handling / aircraft maintenance)",
      "Sertifikat keanggotaan Dewan SSW Penerbangan (wajib sebelum pengajuan — ground handling / perawatan pesawat)",
    ),
    description:
      "【受入企業側（申請前入会必須）】国土交通省『航空分野特定技能協議会』の構成員証明書および空港グランドハンドリングまたは航空機整備事業の対象確認書類が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "国土交通省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001472569.xlsx",
  },
  accommodation: {
    id: "accommodation_inn_license_and_council_cert",
    label: label(
      "宿泊分野特定技能協議会の構成員証明書（申請前入会必須）＋旅館業法に基づく『旅館・ホテル営業』許可証の写し",
      "Accommodation SSW Council certificate + Inns and Hotels Act operating permit copy",
      "Sertifikat Dewan SSW Akomodasi + salinan izin operasional hotel/penginapan resmi",
    ),
    description:
      "【受入企業側（申請前入会必須）】観光庁『宿泊分野特定技能協議会』の構成員証明書および旅館業法に基づく『旅館・ホテル営業』許可証の写し（簡易宿所・下宿営業や風俗営業関連施設は対象外）が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "観光庁・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471191.xlsx",
  },
  railway: {
    id: "railway_council_and_jlpt_n3_notice",
    label: label(
      "鉄道分野特定技能協議会の構成員証明書（申請前入会必須）＋業務区分別要件（『運輸係員』はJLPT N3以上必須）",
      "Railway SSW Council certificate (prior membership required) + category criteria (JLPT N3+ mandatory for Transport Staff)",
      "Sertifikat Dewan SSW Perkeretaapian (wajib sebelum pengajuan) + syarat kategori (JLPT N3+ wajib untuk Staf Transportasi)",
    ),
    description:
      "【受入企業側＋申請人側】国土交通省『鉄道分野特定技能協議会』への事前加入・構成員証明書が必須です。5業務区分（軌道整備・電気設備整備・車両整備・車両製造・運輸係員）のうち、『運輸係員（駅係員・車掌・運転士等）』区分はJFT-Basic／JLPT N4ではなく日本語能力試験（JLPT）N3以上が必須です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "国土交通省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471193.xlsx",
  },
  logistics_warehouse: {
    id: "logistics_warehouse_council_and_facility_cert",
    label: label(
      "物流倉庫分野特定技能協議会の構成員証明書（申請前入会必須）＋営業倉庫登録通知書等の対象事業者証明",
      "Logistics Warehouse SSW Council certificate (prior membership required) + commercial warehouse registration proof",
      "Sertifikat Dewan SSW Gudang Logistik (wajib sebelum pengajuan) + bukti registrasi gudang komersial",
    ),
    description:
      "【受入企業側（2026年10月1日受入開始・申請前入会必須）】国土交通省『物流倉庫分野特定技能協議会』の構成員証明書および倉庫業法に基づく営業倉庫登録通知書写し等の対象事業所確認書類が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "国土交通省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471194.xlsx",
  },
  fishery: {
    id: "fishery_council_certificate",
    label: label(
      "漁業特定技能協議会の構成員証明書（初回受入時も申請前入会必須・直接雇用／派遣対応）",
      "Fishery SSW Council membership certificate (mandatory before filing — direct or dispatch)",
      "Sertifikat keanggotaan Dewan SSW Perikanan (wajib sebelum pengajuan — langsung atau penyaluran)",
    ),
    description:
      "【受入企業側（申請前入会必須）】水産庁『漁業特定技能協議会』の構成員証明書（漁業・養殖業区分）が必要です。農業と並び労働者派遣形態が認められる2分野の1つです。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "水産庁・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471196.xlsx",
  },
  food_manufacturing: {
    id: "food_manufacturing_council_certificate",
    label: label(
      "食品産業特定技能協議会の構成員証明書（飲食料品製造業・初回受入時も申請前入会必須）",
      "Food Industry SSW Council membership certificate (Food & Beverage Manufacturing — mandatory before filing)",
      "Sertifikat keanggotaan Dewan SSW Industri Pangan (Manufaktur Makanan & Minuman — wajib sebelum pengajuan)",
    ),
    description:
      "【受入企業側（申請前入会必須）】農林水産省『食品産業特定技能協議会』の構成員証明書および飲食料品製造業（酒類製造を除く、スーパーマーケットの惣菜製造を含む場合は該当確認資料）の対象施設証明が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "農林水産省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471197.xlsx",
  },
  food_service: {
    id: "food_service_council_certificate",
    label: label(
      "食品産業特定技能協議会の構成員証明書（外食業・申請前入会必須）＋飲食店営業許可証写し（風俗営業不可）",
      "Food Industry SSW Council certificate (Food Service — prior membership required) + restaurant permit copy",
      "Sertifikat Dewan SSW Industri Pangan (Layanan Makanan — wajib sebelum pengajuan) + salinan izin usaha restoran",
    ),
    description:
      "【受入企業側（申請前入会必須）】農林水産省『食品産業特定技能協議会』の構成員証明書および食品衛生法に基づく飲食店営業許可証等の写しが必要です（風俗営業及び接待飲食業は全面不可）。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "農林水産省・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471198.xlsx",
  },
  forestry: {
    id: "forestry_council_certificate",
    label: label(
      "林業特定技能協議会の構成員証明書（初回受入時も申請前入会必須・育林／素材生産）",
      "Forestry SSW Council membership certificate (mandatory before filing)",
      "Sertifikat keanggotaan Dewan SSW Kehutanan (wajib sebelum pengajuan)",
    ),
    description:
      "【受入企業側（申請前入会必須）】林野庁『林業特定技能協議会』の構成員証明書および林業事業体としての安全衛生・研修体制要件の確認が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "林野庁・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471199.xlsx",
  },
  wood_products: {
    id: "wood_products_council_certificate",
    label: label(
      "木材産業特定技能協議会の構成員証明書（初回受入時も申請前入会必須・製材／合板製造等）",
      "Wood Industry SSW Council membership certificate (mandatory before filing)",
      "Sertifikat keanggotaan Dewan SSW Industri Kayu (wajib sebelum pengajuan)",
    ),
    description:
      "【受入企業側（申請前入会必須）】林野庁『木材産業特定技能協議会』の構成員証明書および製材業・合板製造業等の対象事業確認資料が必要です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "林野庁・出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/content/001471200.xlsx",
  },
};

const DOC_SSW2_SKILL_AND_EXPERIENCE: DocumentEntry = {
  id: "ssw2_skill_and_supervisory_experience_cert",
  label: label(
    "特定技能2号技能評価試験（又は技能検定1級等）の合格証明書＋実務経験証明書（班長・現場監督等の指導・管理経験）",
    "SSW (ii) skills evaluation test (or Grade 1 National Trade Skill Test) pass certificate + supervisory practical-experience proof",
    "Sertifikat lulus ujian keterampilan SSW (ii) + surat bukti pengalaman kerja supervisi/kepemimpinan lapangan",
  ),
  description:
    "【申請人側＋証明機関】特定技能2号（対象11分野）では、熟練した技能を証する2号技能評価試験（または対応する技能検定1級・自動車整備士技能検定2級等）の合格証明書に加え、各分野別運用要領が定める一定年数以上の指導・管理・統括実務経験証明書（自動車整備分野等の一部例外を除く）が必須です（日本語試験の追加受験は原則不要、1号支援計画書も不要）。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "所管省庁・出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
};

const DOC_DISPATCH_PROHIBITED_WARNING: DocumentEntry = {
  id: "dispatch_prohibited_sector_notice",
  label: label(
    "【重要注意：派遣不可分野】当該分野は直接雇用（direct）のみ認められており労働者派遣（dispatch）での受入れは不可",
    "[Critical Warning] Staff dispatch is prohibited in this sector — direct employment (direct) is mandatory",
    "[Peringatan Penting] Penyaluran tenaga kerja (dispatch) dilarang di sektor ini — wajib hubungan kerja langsung (direct)",
  ),
  description:
    "【法令遵守注意】特定技能制度において労働者派遣形態が認められるのは『農業（agriculture）』と『漁業（fishery）』の2分野のみです。介護・建設・工業製品製造業・外食業・飲食料品製造業・物流倉庫等の他分野では受入企業による直接雇用（direct）が必須であり、労働者派遣は不法就労助長リスクとなります。",
  category: "required",
  status: "sector_specific",
  group: "table3",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
};

const DOC_MAFF_AGRI_PLAN: DocumentEntry = {
  id: "maff_agriculture_plan",
  label: label(
    "農業分野特有の運用要領に基づく書類一式（農業特定技能協議会加入証明等）",
    "Agriculture-sector operational-guidelines documents (Agriculture SSW Council certificate, etc.)",
    "Dokumen pedoman operasional khusus sektor pertanian (sertifikat Dewan SSW Pertanian, dll.)",
  ),
  description:
    "【受入企業側】農業分野の特定技能1号では、農林水産省の農業特定技能協議会の構成員証明書（初回受入時も申請前加入が必要）および直接雇用／派遣形態に応じた分野参考様式が必要です。",
  category: "conditional",
  status: "sector_specific",
  group: "table3",
  ministry: "農林水産省",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001440511.pdf",
};

const DOC_MOC_BILATERAL: DocumentEntry = {
  id: "moc_bilateral_procedure_docs",
  label: label(
    "二国間取決（MOC）遵守手続書類（特定国籍のみ：カンボジア・ベトナム、国内変更時はタイも含む）",
    "Bilateral MOC compliance documents (specific nationalities only: Cambodia, Vietnam; plus Thailand for domestic change)",
    "Dokumen prosedur kerja sama bilateral MOC (khusus kewarganegaraan tertentu: Kamboja, Vietnam; serta Thailand untuk perubahan domestik)",
  ),
  description:
    "【申請人側・送出機関／本国機関手続】令和8年10月改定の提出書類一覧表に基づき、認定申請ではカンボジア・ベトナム国籍、国内変更申請ではカンボジア・タイ・ベトナム国籍の場合に相手国政府所定の手続書類が必要です（他国籍は入管提出上は原則不要ですが、ミャンマー・フィリピン等の本国海外雇用手続は別途確認してください）。",
  category: "conditional",
  status: "applicant_specific",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri05_00021.html",
};

const DOC_COE_RETURN_ENVELOPE: DocumentEntry = {
  id: "coe_return_envelope_and_travel_doc_copy",
  label: label(
    "返信用封筒（簡易書留切手貼付）又はレターパックプラス［窓口申請時］・旅券写し（提出可能な場合）",
    "Return envelope (registered mail postage) or Letter Pack Plus [counter filing] & travel-document copy (if available)",
    "Amplop balasan (perangko tercatat) atau Letter Pack Plus [pengajuan loket] & salinan dokumen perjalanan (bila tersedia)",
  ),
  description:
    "【申請人側（旅券写し）＋受入企業側（窓口時の返信用封筒）】海外からの在留資格認定証明書交付申請（認定・手数料無料）固有の書類。オンライン申請で電子メール受領を選択する場合は返信用封筒は不要です。海外新規呼寄せでは国内在留者向けの住民税課税・納税証明書や国保・国民年金納付証明は不要です。",
  category: "conditional",
  status: "applicant_specific",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001472567.xlsx",
};

const DOC_CHANGE_RESIDENT_TAX: DocumentEntry = {
  id: "domestic_applicant_resident_tax_docs",
  label: label(
    "申請人の個人住民税の課税証明書及び納税証明書（直近1年度分）＋源泉徴収票の写し",
    "Applicant's municipal resident tax assessment & payment certificates (latest year) + withholding slip copy",
    "Sertifikat penetapan & pembayaran pajak penduduk pemohon (1 tahun terakhir) + salinan bukti potong pajak",
  ),
  description:
    "【申請人側】日本国内から在留資格変更許可申請（変更）または期間更新を行う場合の申請人側書類。1月1日現在居住の市区町村が発行する1年間の総所得及び納税状況（未納がないこと）が記載された証明書、ならびに変更前の所属機関が発行した源泉徴収票等の写しを提出します。",
  category: "conditional",
  status: "applicant_specific",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001472570.xlsx",
};

const DOC_CHANGE_NHI_PENSION: DocumentEntry = {
  id: "domestic_applicant_nhi_pension_docs",
  label: label(
    "申請人の国民健康保険・国民年金の加入及び納付証明書類（該当期間がある者のみ・記号番号／基礎年金番号はマスキング必須）",
    "Applicant's National Health Insurance & National Pension payment proof (if applicable — mask ID numbers)",
    "Bukti pembayaran Asuransi Kesehatan Nasional & Pensiun Nasional pemohon (bila berlaku — sensor nomor ID)",
  ),
  description:
    "【申請人側（該当期間がある者のみ）】国内在留中に国民健康保険・国民年金の被保険者期間がある申請人のみ必要（社会保険［健康保険・厚生年金］のみ加入していた場合は不要）。医療保険の被保険者記号・番号および基礎年金番号は提出前に必ず黒塗り（マスキング）してください。",
  category: "conditional",
  status: "applicant_specific",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001472570.xlsx",
};

const DOC_CHANGE_FEE_SHEET: DocumentEntry = {
  id: "domestic_fee_payment_sheet",
  label: label(
    "手数料納付書・在留許可手数料（令和8年10月1日改定：1年許可は窓口33,000円／オンライン27,000円＋決済手数料330円）",
    "Permission fee payment (Oct 1, 2026 schedule: 1-yr stay ¥33,000 counter / ¥27,000 + ¥330 fee online)",
    "Pembayaran biaya izin tinggal (tarif 1 Okt 2026: izin 1 thn ¥33.000 loket / ¥27.000 + ¥330 daring)",
  ),
  description:
    "【許可時納付（2026年10月1日施行の新料金体系）】2026年10月1日以降に申請する変更・更新許可の手数料は在留期間別区分制です（3月以下：窓口10,000円／オンライン10,000円＋330円、4月・6月等の3月超6月以下：18,000円／15,000円＋330円、6月超1年未満：25,000円／21,000円＋330円、1年［特定技能1号で標準的］：33,000円／27,000円＋決済手数料330円＝計27,330円、1年超3年未満：48,000円／42,000円＋330円、3年以上5年未満：64,000円／56,000円＋550円、5年以上：75,000円／65,000円＋550円）。窓口申請は別記第83号の2様式（001472149.docx）＋収入印紙、オンライン申請は収入印紙廃止に伴い審査完了メール後の案内（@service-dgft.com）からコンビニ決済又は銀行決済で納付します（海外からの認定申請は無料）。",
  category: "required",
  status: "required",
  group: "table1",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/01_00644.html",
};

const DOC_LISTED_COMPANY_PROOF: DocumentEntry = {
  id: "listed_company_proof",
  label: label(
    "四季報の写し 又は 日本の証券取引所に上場していることを証明する文書の写し（第2表の1・上場企業証明）",
    "Copy of Japan Company Handbook (Shikiho) or Japanese stock-exchange listing proof (Table 2-1)",
    "Salinan Shikiho atau dokumen bukti pencatatan di bursa efek Jepang (Tabel 2-1)",
  ),
  description:
    "【受入企業側】日本の証券取引所に上場している企業（旧東証一部＝現プライム市場、スタンダード市場、グロース市場、各地方証券取引所上場企業を含む）は第2表の1対象となり、本書類と『書類省略に当たっての誓約書（参考様式第1-29号）』の2点のみで、第2表の2（登記事項証明書・決算書・納税証明・社会保険／労働保険納付証明・所属機関概要書等）および第1表の報酬説明書（1-4）・雇用の経緯説明書（1-16）を省略できます。【重要前提】過去3年以内に指導勧告書・改善命令を受けておらず、かつ在留諸申請を『オンライン申請』、各種届出を『電子届出』で行うことが必須要件です（初回受入で窓口紙申請を行う場合は第2表の2一式の提出が必要）。",
  category: "required",
  status: "required",
  group: "table2",
  ministry: "出入国在留管理庁",
  trustLevel: "primary_source",
  sourceUrl: "https://www.moj.go.jp/isa/content/001446501.xlsx",
};

function normalizeDocumentsIndustry(
  industry: DocumentLookupInput["industry"],
): DocumentLookupInput["industry"] {
  if (industry === "manufacturing" || industry === "electronics") {
    return "industrial_products_manufacturing";
  }
  if (industry === "automobile_repair") return "automobile_maintenance";
  if (industry === "lodging") return "accommodation";
  return industry;
}

function buildSsw1Baseline(
  industry: DocumentLookupInput["industry"],
  procedure: Exclude<FormProcedureType, "all"> | undefined,
  employmentArrangement?: "direct" | "dispatch",
): DocumentEntry[] {
  const nursingTable3Url =
    procedure === "change"
      ? "https://www.moj.go.jp/isa/content/001446581.xlsx"
      : "https://www.moj.go.jp/isa/content/001446507.xlsx";
  const constructionTable3Url =
    procedure === "change"
      ? "https://www.moj.go.jp/isa/content/001471203.xlsx"
      : "https://www.moj.go.jp/isa/content/001471187.xlsx";
  const docs: DocumentEntry[] = [
    DOC_EMPLOYMENT_CONTRACT,
    buildApplicationFormDoc(procedure),
    DOC_SUPPORT_PLAN,
    DOC_PLEDGE,
    DOC_SKILL_TEST,
    DOC_JLPT_CERT,
  ];
  if (
    employmentArrangement === "dispatch" &&
    industry !== undefined &&
    industry !== "other" &&
    industry !== "agriculture" &&
    industry !== "fishery"
  ) {
    docs.push(DOC_DISPATCH_PROHIBITED_WARNING);
  }
  if (industry === "nursing_care") {
    docs.push(
      { ...DOC_NURSING_CARE_JP_TEST, sourceUrl: nursingTable3Url },
      { ...DOC_NURSING_CARE_COUNCIL_CERT, sourceUrl: nursingTable3Url },
      DOC_NURSING_CARE_HOME_VISIT,
    );
  }
  if (industry === "agriculture") {
    docs.push(DOC_MAFF_AGRI_PLAN);
  }
  if (industry === "construction") {
    docs.push({ ...DOC_CONSTRUCTION_MLIT_PLAN, sourceUrl: constructionTable3Url });
  }
  if (industry === "industrial_products_manufacturing") {
    docs.push(DOC_MANUFACTURING_COUNCIL_CERT);
  }
  if (industry === "automobile_transportation") {
    docs.push(DOC_AUTO_TRANSPORT_LICENSE);
  }
  if (industry !== undefined && DOC_SECTOR_PREREQ_BY_INDUSTRY[industry] !== undefined) {
    docs.push(DOC_SECTOR_PREREQ_BY_INDUSTRY[industry]);
  }
  if (industry === "food_service" && procedure !== "renewal") {
    docs.push(DOC_FOOD_SERVICE_COE_CAP_WARNING);
  }
  if (procedure === "coe") {
    docs.push(DOC_COE_RETURN_ENVELOPE, DOC_MOC_BILATERAL);
  } else if (procedure === "change") {
    docs.push(
      DOC_CHANGE_RESIDENT_TAX,
      DOC_CHANGE_NHI_PENSION,
      DOC_CHANGE_FEE_SHEET,
      DOC_MOC_BILATERAL,
    );
  } else if (procedure === "renewal") {
    docs.push(
      {
        ...DOC_CHANGE_RESIDENT_TAX,
        sourceUrl: "https://www.moj.go.jp/isa/content/001472573.xlsx",
      },
      {
        ...DOC_CHANGE_NHI_PENSION,
        sourceUrl: "https://www.moj.go.jp/isa/content/001472573.xlsx",
      },
      DOC_CHANGE_FEE_SHEET,
    );
  }
  return docs;
}

const GINOU_JISSHU_DOCS: readonly DocumentEntry[] = [
  {
    id: "ginou_completion_cert",
    label: label(
      "技能実習修了証明書",
      "Technical Intern Training completion certificate",
      "Sertifikat penyelesaian Pemagangan Teknis",
    ),
    description:
      "技能実習を修了したことを証明する書類。特定活動 (bridge) や特定技能への移行時に必要となる場合があります。",
    category: "required",
    ministry: "法務省・厚生労働省",
    trustLevel: "primary_source",
  },
  buildApplicationFormDoc(undefined),
  DOC_RESUME_REQUIRED,
];

const BRIDGE_DOCS: readonly DocumentEntry[] = [
  ...GINOU_JISSHU_DOCS,
  {
    id: "bridge_study_plan",
    label: label(
      "特定技能1号移行準備に関する説明書・雇用契約関係書類（在留期間6月）",
      "SSW(i) transition-preparation statement & employment documents (6-month bridge stay)",
      "Surat keterangan persiapan transisi SSW(i) & dokumen kontrak kerja (masa tinggal transisi 6 bulan)",
    ),
    description:
      "特定活動（特定技能1号移行準備・就労可、2024年1月9日以降は在留期間6月・通算5年上限に算入）への変更申請で提出する受入機関作成の移行準備説明書等。",
    category: "conditional",
    ministry: "出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/10_00025.html",
  },
];

const GIJINKOKU_DOCS: readonly DocumentEntry[] = [
  DOC_EMPLOYMENT_CONTRACT,
  buildApplicationFormDoc(undefined),
  DOC_RESUME_REQUIRED,
  {
    id: "diploma",
    label: label(
      "学位証明書・卒業証明書",
      "Diploma / graduation certificate",
      "Ijazah / sertifikat kelulusan",
    ),
    description:
      "技術・人文知識・国際業務の在留資格では、職務内容との関連性を示す学歴証明が求められることが一般的です。",
    category: "required",
    ministry: "法務省",
    trustLevel: "primary_source",
  },
];

const KAZOKU_DOCS: readonly DocumentEntry[] = [
  buildApplicationFormDoc(undefined),
  {
    id: "family_relationship_cert",
    label: label(
      "親族関係を証する書類",
      "Document proving family relationship",
      "Dokumen yang membuktikan hubungan keluarga",
    ),
    description: "家族滞在の在留資格では、扶養者との親族関係を公的書類で証明する必要があります。",
    category: "required",
    ministry: "法務省",
    trustLevel: "primary_source",
  },
  {
    id: "supporter_income_cert",
    label: label(
      "扶養者の収入を証する書類",
      "Document proving supporter's income",
      "Dokumen yang membuktikan pendapatan penjamin",
    ),
    description:
      "扶養者の収入状況を確認するための書類 (所得証明書、源泉徴収票等) が必要となるのが一般的です。",
    category: "required",
    ministry: "法務省",
    trustLevel: "primary_source",
  },
];

export type DocumentLookupInput = Omit<ListVisaDocumentsInput, "language"> & {
  language: SupportedLanguage;
  employment_arrangement?: "direct" | "dispatch";
  procedure?: Exclude<FormProcedureType, "all">;
  receiving_organization_profile?: ReceivingOrganizationProfileType;
  applicant_profile?: ApplicantProfileType;
};

type TranslationLang = "en" | "vi" | "tl" | "id" | "th" | "my" | "km" | "mn" | "ne" | "zh";

function toTranslationLang(lang: SupportedLanguage): TranslationLang | undefined {
  if (lang === "zh-CN" || lang === "zh-TW") return "zh";
  if (lang === "ja") return undefined;
  if (
    lang === "en" ||
    lang === "vi" ||
    lang === "tl" ||
    lang === "id" ||
    lang === "th" ||
    lang === "my" ||
    lang === "km"
  ) {
    return lang;
  }
  return undefined;
}

function resolveMultilingualUrl(
  multilingual: Extract<FormsCatalogEntryType, { kind: "reference_form" }>["multilingual"],
  lang: SupportedLanguage,
): string | undefined {
  if (multilingual === undefined) return undefined;
  const tLang = toTranslationLang(lang);
  if (tLang !== undefined) {
    return (
      multilingual.wordUrls?.[tLang] ??
      multilingual.excelUrls?.[tLang] ??
      multilingual.pdfUrls?.[tLang] ??
      multilingual.sourcePage
    );
  }
  return multilingual.sourcePage;
}

function catalogLabel(title: string): Record<Lang, string> {
  return { ja: title, en: `${title} (official form)`, id: `${title} (formulir resmi)` };
}

function groupForSection(
  section: Extract<FormsCatalogEntryType, { kind: "form_bundle" }>["section"],
): DocumentEntry["group"] {
  if (section === "table1") return "table1";
  if (section === "table3") return "table3";
  return "table2";
}

/**
 * 在留資格変更（change）および期間更新（renewal）では、出入国在留管理庁が認定（coe）とは別の
 * 専用提出書類一覧表（.xlsx）を公開しているため、手続種別に応じた公式 URL へ解決する。
 */
const CHANGE_XLSX_BY_BUNDLE_ID: Readonly<Record<string, string>> = {
  "ssw1-common-table2-1": "https://www.moj.go.jp/isa/content/001446575.xlsx",
  "ssw1-common-table2-2": "https://www.moj.go.jp/isa/content/001468653.xlsx",
  "ssw1-common-table2-3": "https://www.moj.go.jp/isa/content/001468654.xlsx",
  "ssw1-nursing_care-table3": "https://www.moj.go.jp/isa/content/001446581.xlsx",
  "ssw1-building_cleaning-table3": "https://www.moj.go.jp/isa/content/001446582.xlsx",
  "ssw1-linen_supply-table3": "https://www.moj.go.jp/isa/content/001471201.xlsx",
  "ssw1-industrial_products_manufacturing-table3":
    "https://www.moj.go.jp/isa/content/001471202.xlsx",
  "ssw1-construction-table3": "https://www.moj.go.jp/isa/content/001471203.xlsx",
  "ssw1-shipbuilding-table3": "https://www.moj.go.jp/isa/content/001471204.xlsx",
  "ssw1-automobile_maintenance-table3": "https://www.moj.go.jp/isa/content/001471205.xlsx",
  "ssw1-aviation-table3": "https://www.moj.go.jp/isa/content/001472571.xlsx",
  "ssw1-accommodation-table3": "https://www.moj.go.jp/isa/content/001471207.xlsx",
  "ssw1-automobile_transportation-table3": "https://www.moj.go.jp/isa/content/001472575.xlsx",
  "ssw1-railway-table3": "https://www.moj.go.jp/isa/content/001471209.xlsx",
  "ssw1-logistics_warehouse-table3": "https://www.moj.go.jp/isa/content/001471211.xlsx",
  "ssw1-agriculture-table3": "https://www.moj.go.jp/isa/content/001471212.xlsx",
  "ssw1-fishery-table3": "https://www.moj.go.jp/isa/content/001471213.xlsx",
  "ssw1-food_manufacturing-table3": "https://www.moj.go.jp/isa/content/001471214.xlsx",
  "ssw1-food_service-table3": "https://www.moj.go.jp/isa/content/001471215.xlsx",
  "ssw1-forestry-table3": "https://www.moj.go.jp/isa/content/001471216.xlsx",
  "ssw1-wood_products-table3": "https://www.moj.go.jp/isa/content/001471217.xlsx",
};

const RENEWAL_XLSX_BY_BUNDLE_ID: Readonly<Record<string, string>> = {
  "ssw1-agriculture-table3": "https://www.moj.go.jp/isa/content/001460054.xlsx",
  "ssw1-fishery-table3": "https://www.moj.go.jp/isa/content/001459995.xlsx",
};

function resolveBundleUrlForProcedure(
  entry: Extract<FormsCatalogEntryType, { kind: "form_bundle" }>,
  procedure: Exclude<FormProcedureType, "all"> | undefined,
): string {
  if (procedure === "change") {
    return CHANGE_XLSX_BY_BUNDLE_ID[entry.id] ?? entry.url;
  }
  if (procedure === "renewal" && entry.section === "table3") {
    return (
      RENEWAL_XLSX_BY_BUNDLE_ID[entry.id] ?? "https://www.moj.go.jp/isa/content/001472574.xlsx"
    );
  }
  return entry.url;
}

function relevantCatalogDocuments(
  entries: readonly FormsCatalogEntryType[],
  args: DocumentLookupInput,
): DocumentEntry[] {
  const sswLevel = args.visaCategory === "tokutei_ginou_2" ? "ii" : "i";
  const procedure = args.procedure;
  const orgProfile = args.receiving_organization_profile;
  const { requiredSections, omittedSections } = computeRequiredAndOmittedSections(
    procedure,
    orgProfile,
  );
  const omissionEligible = procedure !== "renewal" && isOmissionEligibleProfile(orgProfile);
  const table21SourceUrl =
    procedure === "change"
      ? "https://www.moj.go.jp/isa/content/001446575.xlsx"
      : "https://www.moj.go.jp/isa/content/001446501.xlsx";

  const forms = entries
    .filter((entry): entry is Extract<FormsCatalogEntryType, { kind: "form_bundle" }> => {
      if (entry.kind !== "form_bundle" || entry.sswLevel !== sswLevel) return false;
      if (
        procedure === undefined
          ? entry.procedure !== "all"
          : ![procedure, "all"].includes(entry.procedure)
      ) {
        return false;
      }
      if (
        procedure === "renewal" &&
        entry.id === "ssw1-all-industries-table3-reference" &&
        (args.industry === "agriculture" || args.industry === "fishery")
      ) {
        return false;
      }
      if (args.industry === undefined) {
        return entry.industry === "all";
      }
      return entry.industry === "all" || entry.industry === args.industry;
    })
    .filter((entry) => requiredSections === undefined || requiredSections.has(entry.section))
    .map(
      (entry): DocumentEntry => ({
        id: `catalog:${entry.id}`,
        label: catalogLabel(entry.title_ja),
        description: entry.notes,
        category: entry.section === "table3" ? "conditional" : "required",
        status:
          entry.section.startsWith("table2_") && requiredSections === undefined
            ? "applicant_specific"
            : entry.section === "table3"
              ? "sector_specific"
              : "required",
        group: groupForSection(entry.section),
        ministry: "出入国在留管理庁",
        trustLevel: "primary_source",
        sourceUrl: resolveBundleUrlForProcedure(entry, procedure),
      }),
    );

  if (
    procedure !== "renewal" &&
    (orgProfile === "listed_company" || orgProfile === "table2_1_eligible")
  ) {
    forms.push({ ...DOC_LISTED_COMPANY_PROOF, sourceUrl: table21SourceUrl });
  }

  const applicability = new Set<string>([
    "all_applicants",
    sswLevel === "i" ? "ssw_i" : "ssw_ii",
    ...(args.industry === undefined ? [] : [`industry:${args.industry}`]),
    ...(orgProfile === undefined ? [] : [orgProfile]),
    ...(args.applicant_profile === undefined ? [] : [args.applicant_profile]),
    ...(args.employment_arrangement === "dispatch" && args.industry === "agriculture"
      ? ["dispatch_agriculture"]
      : []),
    ...(args.employment_arrangement === "dispatch" && args.industry === "fishery"
      ? ["dispatch_fishery"]
      : []),
  ]);

  const filteredRefs = entries.filter(
    (entry): entry is Extract<FormsCatalogEntryType, { kind: "reference_form" }> => {
      if (entry.kind !== "reference_form") return false;
      // Baseline already includes employment_contract (1-5) and support_plan (1-17)
      if (entry.id === "ref-1-5-employment-contract") return false;
      if (sswLevel === "i" && entry.id === "ref-1-17-support-plan") return false;
      if (procedure === "renewal" && entry.id === "ref-1-29-omission-pledge") return false;
      if (procedure === "renewal" && entry.id === "ref-local-coexistence-cooperation") return false;

      // SSW-1 vs SSW-2 separation (ignore form numbers like 第11－２号 / 第16-2号)
      const isAutoMaintSsw2Exp = entry.id.startsWith("ref-sector-automobile_maintenance-8-3-");
      const isPostAcceptanceConstructionReport =
        entry.id.startsWith("ref-sector-construction-6-4-") ||
        entry.id.startsWith("ref-sector-construction-6-5-");
      if (isPostAcceptanceConstructionReport) return false;
      const mentionsSsw2 =
        /(?:^|[^\d０-９\-－第])[2２]号/.test(entry.title_ja) || isAutoMaintSsw2Exp;
      const mentionsSsw1 = /(?:^|[^\d０-９\-－第])[1１]号/.test(entry.title_ja);
      if (sswLevel === "i" && mentionsSsw2 && !mentionsSsw1) return false;
      if (
        sswLevel === "ii" &&
        (entry.appliesTo.includes("ssw_i") || (mentionsSsw1 && !mentionsSsw2))
      ) {
        return false;
      }

      // Employment arrangement filtering (direct vs dispatch)
      if (args.employment_arrangement === "dispatch") {
        if (entry.id.startsWith("ref-sector-agriculture-11-1-")) return false;
      } else if (args.employment_arrangement === "direct") {
        if (
          entry.id.startsWith("ref-sector-agriculture-11-2-") ||
          entry.id.startsWith("ref-sector-agriculture-11-3-") ||
          entry.id === "ref-1-13-dispatch-working-conditions" ||
          entry.id === "ref-1-14-agriculture-dispatch-outline"
        ) {
          return false;
        }
      }

      return entry.appliesTo.some((tag) => applicability.has(tag));
    },
  );

  // Dedupe PDF/Word pairs (prefer editable Word版 when both exist for the same form)
  const docxBases = new Set(
    filteredRefs
      .filter((entry) => entry.id.endsWith("-docx"))
      .map((entry) => entry.id.slice(0, -"-docx".length)),
  );
  const dedupedRefs = filteredRefs.filter(
    (entry) => !(entry.id.endsWith("-pdf") && docxBases.has(entry.id.slice(0, -"-pdf".length))),
  );

  const references = dedupedRefs.map((entry): DocumentEntry => {
    const isTable1OmittedForOrg =
      omissionEligible &&
      (entry.id === "ref-1-4-remuneration-explanation" ||
        entry.id === "ref-1-16-employment-background");
    const isSectorRef = entry.id.startsWith("ref-sector-");
    const isOmissionPledge = entry.id === "ref-1-29-omission-pledge";
    const isConditionalRef =
      entry.id === "ref-1-25-rso-delegation-explanation" ||
      entry.id === "ref-1-10-skill-transfer-statement" ||
      entry.id === "ref-1-2-technical-intern-evaluation";
    const isRsoSectorPledge = isSectorRef && /登録支援機関/.test(entry.title_ja);
    const description =
      isRsoSectorPledge && !entry.notes.includes("全部委託")
        ? `【登録支援機関へ全部委託する場合のみ（自社支援時は不要）】${entry.notes}`
        : entry.notes;

    return {
      id: `catalog:${entry.id}`,
      label: catalogLabel(entry.title_ja),
      description,
      category: isOmissionPledge ? "required" : "conditional",
      status: isTable1OmittedForOrg
        ? "omitted_due_to_category"
        : isSectorRef
          ? "sector_specific"
          : isConditionalRef
            ? "applicant_specific"
            : "required",
      group: isTable1OmittedForOrg
        ? "omission"
        : isOmissionPledge
          ? "table2"
          : isSectorRef
            ? "table3"
            : "reference_form",
      ministry: "出入国在留管理庁",
      trustLevel: "primary_source",
      sourceUrl: entry.url,
      applicantUnderstandingRequired: entry.multilingual?.applicantUnderstandingRequired,
      multilingualTemplateAvailable: entry.multilingual?.translationsAvailable,
      multilingualSourceUrl: resolveMultilingualUrl(entry.multilingual, args.language),
    };
  });

  const applicantProfile = entries.find(
    (entry): entry is Extract<FormsCatalogEntryType, { kind: "applicant_profile" }> =>
      entry.kind === "applicant_profile" && entry.profile === args.applicant_profile,
  );
  const applicantEvidence =
    applicantProfile?.requiredEvidence.map(
      (evidence, index): DocumentEntry => ({
        id: `catalog:${applicantProfile.id}:evidence:${index + 1}`,
        label: catalogLabel(evidence),
        description: applicantProfile.notes,
        category: "conditional",
        status: "applicant_specific",
        group: "table1",
        ministry: "出入国在留管理庁",
        trustLevel: "primary_source",
        sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
      }),
    ) ?? [];

  if (omittedSections.size > 0) {
    const omittedDetail = omissionEligible
      ? `省略対象（${[...omittedSections].join(", ")}）：登記事項証明書、役員の住民票写し、特定技能所属機関概要書（参考様式第1-11-1号※3年継続受入区分を除く）、決算文書、法人税・住民税納税証明書、労働保険・社会保険・源泉所得税の納付証明書、支援責任者・支援担当者の就任承諾書及び履歴書（参考様式第1-19〜1-22号）`
      : `省略対象: ${[...omittedSections].join(", ")}`;
    forms.push({
      id: "catalog:omitted-table2-sections",
      label: catalogLabel(omittedDetail),
      description:
        "指定された受入機関区分に基づく第2表の省略候補です。第2表の1による省略には『オンライン申請＋電子届出＋過去3年以内の指導勧告・改善命令なし』の要件充足が必要です。",
      category: "conditional",
      status: "omitted_due_to_category",
      group: "omission",
      ministry: "出入国在留管理庁",
      trustLevel: "primary_source",
      sourceUrl: table21SourceUrl,
    });
  }
  return [...forms, ...references, ...applicantEvidence];
}

function applyApplicantProfile(
  documents: readonly DocumentEntry[],
  profile: Extract<FormsCatalogEntryType, { kind: "applicant_profile" }> | undefined,
): DocumentEntry[] {
  const exempted = new Set(profile?.exemptedTests ?? []);
  const sameFieldInternExempt = profile?.profile === "technical_intern_2_same_field";
  return documents.map((document) => {
    if (document.id === "nursing_care_japanese_test_certificate" && sameFieldInternExempt) {
      return { ...document, status: "omitted_due_to_category", group: "omission" };
    }
    const test =
      document.id === "skill_test_certificate"
        ? "skills"
        : document.id === "japanese_test_certificate"
          ? "japanese"
          : undefined;
    if (test === undefined || !exempted.has(test)) return document;
    return { ...document, status: "omitted_due_to_category", group: "omission" };
  });
}

function applyMultilingualBaselineUrls(
  documents: readonly DocumentEntry[],
  entries: readonly FormsCatalogEntryType[],
  lang: SupportedLanguage,
): DocumentEntry[] {
  const byId = new Map(
    entries
      .filter(
        (e): e is Extract<FormsCatalogEntryType, { kind: "reference_form" }> =>
          e.kind === "reference_form",
      )
      .map((e) => [e.id, e]),
  );
  return documents.map((doc) => {
    const refId =
      doc.id === "employment_contract"
        ? "ref-1-5-employment-contract"
        : doc.id === "support_plan"
          ? "ref-1-17-support-plan"
          : undefined;
    if (refId === undefined) return doc;
    const refEntry = byId.get(refId);
    const resolved = resolveMultilingualUrl(refEntry?.multilingual, lang);
    return resolved === undefined ? doc : { ...doc, multilingualSourceUrl: resolved };
  });
}

function buildSsw2NonEligibleNotice(
  industry: Exclude<DocumentLookupInput["industry"], undefined | "other">,
): DocumentEntry {
  if (industry === "nursing_care") {
    return {
      id: "ssw2_not_available_nursing_care_transition_notice",
      label: label(
        "【重要注意】介護分野には『特定技能2号』はありません — 国家資格『介護福祉士』取得による在留資格『介護』への変更が必要です",
        "[Important] Nursing Care has NO SSW (ii) — long-term stay uses the 'Nursing Care' (介護) status via Certified Care Worker qualification",
        "[Penting] Bidang Perawatan Lansia TIDAK memiliki SSW (ii) — jalur jangka panjang adalah status 'Perawatan Lansia' (介護) melalui sertifikasi Kaigo Fukushishi",
      ),
      description:
        "介護分野は特定技能2号（11分野）の対象外です。介護分野で5年を超えて長期就労・家族帯同を行う場合は、国家資格『介護福祉士』に合格・登録の上、専門的・技術的分野の在留資格『介護』（更新回数制限なし）への在留資格変更許可申請を行います（下掲の特定技能2号共通書類は介護分野には適用されません）。",
      category: "required",
      status: "sector_specific",
      group: "table3",
      ministry: "出入国在留管理庁・厚生労働省",
      trustLevel: "primary_source",
      sourceUrl: "https://www.moj.go.jp/isa/applications/status/nursingcare.html",
    };
  }
  return {
    id: `ssw2_not_available_${industry}_notice`,
    label: label(
      `【重要注意】分野「${industry}」は現在『特定技能1号』のみが対象であり、『特定技能2号』の対象11分野には含まれていません`,
      `[Important] Sector '${industry}' covers Specified Skilled Worker (i) only and is not among the 11 SSW (ii) sectors`,
      `[Penting] Sektor '${industry}' saat ini hanya mencakup SSW (i) dan tidak termasuk dalam 11 sektor SSW (ii)`,
    ),
    description:
      "特定技能2号の対象分野はビルクリーニング・工業製品製造業・建設・造船舶用工業・自動車整備・航空・宿泊・農業・漁業・飲食料品製造業・外食業の11分野です。リネンサプライ・自動車運送業・鉄道・物流倉庫・林業・木材産業は特定技能1号のみ対象です。",
    category: "required",
    status: "sector_specific",
    group: "table3",
    ministry: "出入国在留管理庁",
    trustLevel: "primary_source",
    sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
  };
}

export async function lookupDocuments(
  rawArgs: DocumentLookupInput,
): Promise<readonly DocumentEntry[]> {
  const normalizedIndustry = normalizeDocumentsIndustry(rawArgs.industry);
  const args: DocumentLookupInput =
    normalizedIndustry === undefined ? rawArgs : { ...rawArgs, industry: normalizedIndustry };
  const { visaCategory, industry } = args;
  if (visaCategory === "tokutei_ginou_1") {
    const entries = await loadFormsCatalog();
    const baseline = buildSsw1Baseline(industry, args.procedure, args.employment_arrangement);
    const applicantProfile = entries.find(
      (entry): entry is Extract<FormsCatalogEntryType, { kind: "applicant_profile" }> =>
        entry.kind === "applicant_profile" && entry.profile === args.applicant_profile,
    );
    return [
      ...applyMultilingualBaselineUrls(
        applyApplicantProfile(baseline, applicantProfile),
        entries,
        args.language,
      ),
      ...relevantCatalogDocuments(entries, args),
    ];
  }
  if (visaCategory === "tokutei_ginou_2") {
    const entries = await loadFormsCatalog();
    const isNonEligibleSector =
      industry !== undefined && industry !== "other" && !isSsw2EligibleIndustry(industry);
    const nonEligibleNotice = isNonEligibleSector ? [buildSsw2NonEligibleNotice(industry)] : [];
    const dispatchNotice =
      args.employment_arrangement === "dispatch" &&
      industry !== undefined &&
      industry !== "other" &&
      industry !== "agriculture" &&
      industry !== "fishery"
        ? [DOC_DISPATCH_PROHIBITED_WARNING]
        : [];
    if (isNonEligibleSector) {
      return [...nonEligibleNotice, ...dispatchNotice];
    }
    const ssw2ProcedureDocs: readonly DocumentEntry[] =
      args.procedure === "coe"
        ? [DOC_COE_RETURN_ENVELOPE]
        : args.procedure === "change" || args.procedure === "renewal"
          ? [DOC_CHANGE_RESIDENT_TAX, DOC_CHANGE_NHI_PENSION, DOC_CHANGE_FEE_SHEET]
          : [];
    const ssw2SectorPrereqs: readonly DocumentEntry[] =
      industry === "construction"
        ? [DOC_CONSTRUCTION_MLIT_PLAN]
        : industry === "industrial_products_manufacturing"
          ? [DOC_MANUFACTURING_COUNCIL_CERT]
          : [];
    const ssw2Baseline: readonly DocumentEntry[] = [
      ...nonEligibleNotice,
      ...dispatchNotice,
      DOC_EMPLOYMENT_CONTRACT,
      buildApplicationFormDoc(args.procedure),
      DOC_RESUME_REQUIRED,
      DOC_SSW2_SKILL_AND_EXPERIENCE,
      ...ssw2SectorPrereqs,
      ...ssw2ProcedureDocs,
    ];
    return [
      ...applyMultilingualBaselineUrls(ssw2Baseline, entries, args.language),
      ...relevantCatalogDocuments(entries, args),
    ];
  }
  if (visaCategory === "ginou_jisshu") return GINOU_JISSHU_DOCS;
  if (visaCategory === "tokutei_katsudo") return BRIDGE_DOCS;
  if (visaCategory === "gijinkoku") return GIJINKOKU_DOCS;
  if (visaCategory === "kazokutaizai") return KAZOKU_DOCS;
  return [];
}
