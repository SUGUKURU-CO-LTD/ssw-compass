import type { DeadlineEntry, DeadlineKind, GetDeadlineTimelineInput } from "@ssw/shared-types";

type Lang = "ja" | "en" | "id";

/**
 * Per-kind static facts (label, description, relative label, trustLevel).
 * Text is at published-fact level only (v3 §11.2, ADR-004-style policy).
 * Sprint 2 Batch 6 will replace with gyoseishoshi-reviewed wording.
 *
 * All kinds are marked trustLevel "primary_source" in Batch 3. Sprint 2
 * Batch 5 introduces the secondary/community classification together with
 * the colour badge visualisation on the UI side.
 */
const DEADLINE_FACTS: Record<
  DeadlineKind,
  {
    label: Record<Lang, string>;
    relativeLabel: Record<Lang, string>;
    description: Record<Lang, string>;
  }
> = {
  notification_14days: {
    label: {
      ja: "随時届出 (14日以内)",
      en: "Ad-hoc notification (within 14 days)",
      id: "Pemberitahuan ad-hoc (dalam 14 hari)",
    },
    relativeLabel: {
      ja: "事由発生から14日以内",
      en: "within 14 days of the event",
      id: "dalam 14 hari sejak kejadian",
    },
    description: {
      ja:
        "雇用契約の終了・開始、契約内容の変更、支援計画の変更、所属機関の名称・所在地変更等の事由が発生した際、" +
        "出入国在留管理庁への届出を事由発生から14日以内に行う必要があります（出入国在留管理庁電子届出システムまたは窓口・郵送。" +
        "なお第2表の1による申請書類省略を利用する機関は電子届出の利用が必須要件です）。",
      en:
        "When events such as employment contract termination/commencement, contract/support-plan modifications, or changes to the " +
        "accepting organisation's name or address occur, the notification to the Immigration " +
        "Services Agency must be filed within 14 days of the event (electronic notification is required when using Table 2-1 document omissions).",
      id:
        "Ketika terjadi peristiwa seperti pengakhiran/pemulaian kontrak kerja, perubahan kontrak/rencana dukungan, atau perubahan " +
        "nama atau alamat organisasi penerima, pemberitahuan kepada Immigration Services Agency " +
        "harus diajukan dalam 14 hari sejak kejadian (pelaporan elektronik wajib bila menggunakan pengecualian dokumen Tabel 2-1).",
    },
  },
  annual_report: {
    label: {
      ja: "定期届出 (毎年4月1日〜5月31日)",
      en: "Annual report (April 1 – May 31 each year)",
      id: "Laporan tahunan (1 April – 31 Mei setiap tahun)",
    },
    relativeLabel: {
      ja: "毎年4月1日〜5月31日",
      en: "each year April 1 – May 31",
      id: "setiap tahun 1 April – 31 Mei",
    },
    description: {
      ja:
        "2025年4月より定期届出は四半期ごとから年1回（新参考様式第3-6号『受入れ・活動・支援実施状況に係る届出書』）に一本化されました。" +
        "受入機関は前年度（前年4月1日〜当年3月31日）の実施状況を毎年4月1日から5月31日までの間に届け出る必要があります。",
      en:
        "Since April 2025, periodic reporting has been consolidated from quarterly into an annual filing (Reference Form 3-6). " +
        "Receiving organisations must file the report covering April 1 through March 31 of the previous fiscal year between April 1 and May 31 each year.",
      id:
        "Sejak April 2025, pelaporan berkala digabungkan dari triwulanan menjadi tahunan (Formulir Referensi 3-6). " +
        "Organisasi penerima wajib mengajukan laporan kegiatan periode 1 April hingga 31 Maret tahun fiskal sebelumnya antara 1 April dan 31 Mei setiap tahun.",
    },
  },
  renewal_earliest: {
    label: {
      ja: "在留期間更新 最早申請可能日",
      en: "Earliest filing date for period-of-stay renewal",
      id: "Tanggal permohonan perpanjangan masa tinggal paling awal",
    },
    relativeLabel: {
      ja: "在留期限の3ヶ月前から",
      en: "from 3 months before the period expires",
      id: "mulai 3 bulan sebelum masa berlaku habis",
    },
    description: {
      ja:
        "在留期間更新許可申請は、一般に在留期限の約3ヶ月前から受け付けられます。" +
        "2026年10月1日以降の申請では許可在留期間別の新料金（例：1年許可は窓口33,000円／オンライン27,000円＋決済手数料330円）が適用されます。",
      en:
        "Period-of-stay renewal applications are generally accepted from about three months " +
        "before the current period expires. Applications filed on or after October 1, 2026 follow the period-tiered fee schedule (e.g., 1-year grant: ¥33,000 counter / ¥27,000 + ¥330 fee online).",
      id:
        "Permohonan perpanjangan masa tinggal umumnya diterima sekitar tiga bulan sebelum masa " +
        "berlaku habis. Permohonan mulai 1 Oktober 2026 mengikuti tarif berjenjang baru (mis. izin 1 tahun: ¥33.000 loket / ¥27.000 + ¥330 daring).",
    },
  },
  tokutei_ginou_1_cap: {
    label: {
      ja: "特定技能1号 通算5年上限",
      en: "Specified Skilled Worker (i) — 5-year cumulative cap",
      id: "Specified Skilled Worker (i) — batas kumulatif 5 tahun",
    },
    relativeLabel: {
      ja: "通算5年",
      en: "5 years cumulative",
      id: "5 tahun kumulatif",
    },
    description: {
      ja:
        "特定技能1号の在留期間は通算で5年が上限です（特定活動［移行準備6月］期間等も算入）。" +
        "上限満了後の長期就労は、対象11分野では特定技能2号への変更、介護分野（2号なし）では介護福祉士国家資格取得による在留資格『介護』への変更が必要です。正確な通算期間は出入国在留管理庁または行政書士に確認してください。",
      en:
        "Specified Skilled Worker (i) is subject to a cumulative five-year cap (including any 6-month Designated Activities bridge stay). " +
        "Continued long-term employment requires transitioning to SSW (ii) in the 11 eligible sectors, or to the 'Nursing Care' (介護) status via Certified Care Worker qualification in nursing care. Confirm exact calculations with the ISA or a gyoseishoshi.",
      id:
        "Specified Skilled Worker (i) tunduk pada batas kumulatif lima tahun (termasuk masa tinggal Kegiatan Khusus transisi 6 bulan). " +
        "Untuk bekerja jangka panjang setelahnya diperlukan peralihan ke SSW (ii) pada 11 sektor yang memenuhi syarat, atau ke status 'Perawatan Lansia' (介護) melalui sertifikasi Kaigo Fukushishi untuk bidang perawatan. Konfirmasikan perhitungan tepat dengan ISA atau gyoseishoshi.",
    },
  },
  bridge_preparation: {
    label: {
      ja: "特定活動 (特定技能1号移行準備) 期間",
      en: "Designated Activities (SSW(i) transition preparation) period",
      id: "Periode persiapan Kegiatan Khusus (masa transisi SSW(i))",
    },
    relativeLabel: {
      ja: "原則6ヶ月 (通算5年上限に算入)",
      en: "6 months in principle (counted toward 5-year cap)",
      id: "pada prinsipnya 6 bulan (dihitung dalam batas 5 tahun)",
    },
    description: {
      ja:
        "特定技能1号への移行を希望する方が申請準備のために変更できる特定活動（就労可）の在留期間は、" +
        "2024年1月9日以降「4月」から「6月」に改定されています（更新はやむを得ない事情がある場合1回限り）。" +
        "この在留期間は特定技能1号の通算5年上限に算入されます。",
      en:
        "Since January 9, 2024, the Designated Activities (work-permitted) bridge period for preparing an SSW(i) " +
        "transition has been revised from 4 months to 6 months (renewable at most once under unavoidable circumstances). " +
        "Time spent under this status counts toward the cumulative 5-year SSW(i) cap.",
      id:
        "Sejak 9 Januari 2024, masa tinggal Kegiatan Khusus (diizinkan bekerja) untuk persiapan transisi ke SSW(i) " +
        "telah direvisi dari 4 bulan menjadi 6 bulan (dapat diperpanjang maksimal satu kali bila ada alasan mendesak). " +
        "Masa tinggal ini dihitung dalam batas kumulatif 5 tahun SSW(i).",
    },
  },
};

const RELATED_FORMS_BY_CONTEXT: Partial<
  Record<
    GetDeadlineTimelineInput["eventContext"],
    Array<{ id: string; title: string; sourceUrl: string }>
  >
> = {
  contract_start: [
    {
      id: "ref-3-1-2-employment-contract-start",
      title: "特定技能雇用契約の終了又は締結に係る届出書 (参考様式第3-1-2号)",
      sourceUrl: "https://www.moj.go.jp/isa/content/001378824.xlsx",
    },
  ],
  contract_end: [
    {
      id: "ref-3-1-2-employment-contract-end",
      title: "特定技能雇用契約の終了又は締結に係る届出書 (参考様式第3-1-2号)",
      sourceUrl: "https://www.moj.go.jp/isa/content/001378824.xlsx",
    },
  ],
  employment_contract_change: [
    {
      id: "ref-3-1-1-employment-contract-change",
      title: "特定技能雇用契約の変更に係る届出書 (参考様式第3-1-1号)",
      sourceUrl: "https://www.moj.go.jp/isa/content/001340519.xlsx",
    },
  ],
  support_plan_change: [
    {
      id: "ref-3-2-support-plan-change",
      title: "支援計画変更に係る届出書 (参考様式第3-2号)",
      sourceUrl: "https://www.moj.go.jp/isa/content/001340521.xlsx",
    },
  ],
  organization_change: [
    {
      id: "ref-4-4-registration-change-appendix",
      title: "登録事項変更に関する届出書別紙 (参考様式第4-4号)",
      sourceUrl: "https://www.moj.go.jp/isa/content/001340539.docx",
    },
  ],
  regular_report: [
    {
      id: "ref-3-6-regular-report",
      title: "受入れ・活動・支援実施状況に係る届出書 (参考様式第3-6号)",
      sourceUrl: "https://www.moj.go.jp/isa/content/001454511.xlsx",
    },
  ],
};

/**
 * Subtract `months` from a YYYY-MM string and return the resulting YYYY-MM.
 * Handles cross-year boundaries (e.g. 2026-02 minus 3 months = 2025-11).
 */
export function subtractMonths(yearMonth: string, months: number): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(yearMonth);
  if (match === null) {
    throw new Error(`subtractMonths: invalid YYYY-MM input: ${yearMonth}`);
  }
  const yearPart = match[1];
  const monthPart = match[2];
  if (yearPart === undefined || monthPart === undefined) {
    throw new Error(`subtractMonths: invalid YYYY-MM input: ${yearMonth}`);
  }
  const totalMonthsZeroBased = Number(yearPart) * 12 + (Number(monthPart) - 1) - months;
  const targetYear = Math.floor(totalMonthsZeroBased / 12);
  const targetMonth = (totalMonthsZeroBased % 12) + 1;
  const mm = targetMonth.toString().padStart(2, "0");
  return `${targetYear}-${mm}`;
}

/**
 * Decide which DeadlineKind rows apply to the given (visaCategory, eventContext)
 * combination. Each row is static from DEADLINE_FACTS; only renewal_earliest
 * gets a computed `dueBy` when `referenceYearMonth` is provided.
 */
function selectKinds(
  visaCategory: GetDeadlineTimelineInput["visaCategory"],
  eventContext: GetDeadlineTimelineInput["eventContext"],
): DeadlineKind[] {
  if (eventContext === "contract_end") {
    return ["notification_14days"];
  }
  if (
    eventContext === "employment_contract_change" ||
    eventContext === "support_plan_change" ||
    eventContext === "organization_change"
  ) {
    return ["notification_14days"];
  }
  if (eventContext === "regular_report") {
    return ["annual_report"];
  }
  if (eventContext === "bridge_transition") {
    return ["bridge_preparation"];
  }
  if (visaCategory === "tokutei_ginou_1") {
    if (eventContext === "status_renewal") {
      return ["renewal_earliest", "tokutei_ginou_1_cap"];
    }
    if (eventContext === "first_entry") {
      return ["annual_report", "tokutei_ginou_1_cap"];
    }
    if (eventContext === "contract_start") {
      return ["notification_14days", "annual_report", "tokutei_ginou_1_cap"];
    }
    return ["notification_14days", "annual_report", "renewal_earliest", "tokutei_ginou_1_cap"];
  }
  if (visaCategory === "tokutei_ginou_2") {
    return ["notification_14days", "annual_report", "renewal_earliest"];
  }
  if (visaCategory === "tokutei_katsudo") {
    return ["notification_14days", "renewal_earliest", "bridge_preparation"];
  }
  if (visaCategory === "ginou_jisshu") {
    return ["notification_14days", "annual_report"];
  }
  return ["notification_14days"];
}

export function computeTimeline(args: GetDeadlineTimelineInput): DeadlineEntry[] {
  const kinds = selectKinds(args.visaCategory, args.eventContext);
  return kinds.map((kind) => {
    const facts = DEADLINE_FACTS[kind];
    const entry: DeadlineEntry = {
      kind,
      label: facts.label,
      description: facts.description[args.language],
      relativeLabel: facts.relativeLabel,
      trustLevel: "primary_source",
    };
    if (kind === "renewal_earliest" && args.referenceYearMonth !== undefined) {
      entry.dueBy = subtractMonths(args.referenceYearMonth, 3);
    }
    const relatedForms = RELATED_FORMS_BY_CONTEXT[args.eventContext];
    if (relatedForms !== undefined && relatedForms.length > 0) {
      entry.relatedForms = relatedForms;
    }
    return entry;
  });
}
