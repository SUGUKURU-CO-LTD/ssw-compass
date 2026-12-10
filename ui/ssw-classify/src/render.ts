import type {
  ApplicantProfile,
  ClassifyProcedureOutput,
  FormBundle,
  ListVisaDocumentsOutput,
  ReceivingOrganizationProfile,
  UILanguage,
} from "@ssw/shared-types";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  DOMPURIFY_URI_SAFE_ATTR,
  escapeAttr,
  type OpenLinkAppLike,
  renderDisclaimerNote,
  renderL1Notice,
  renderLanguageToggle,
  safePrimaryHref,
  setInnerHTML,
  wireExternalGovLinks,
  wireLanguageToggle,
} from "@ssw/ui-bridge";
import DOMPurify from "dompurify";

const I18N = {
  ja: {
    title: "申請ルート判定",
    procedure: "1. どの申請か",
    organization: "2. 所属機関の状況",
    applicant: "3. 申請人の状況",
    industry: "4. 分野",
    result: "必要になる表",
    omissionPrefix: "省略候補",
    fetchDocs: "必要書類チェックリストを取得",
    followUp: "この条件をAIチャットへ送る",
    inlineDocsHeading: "取得した必要書類プレビュー",
    openSource: "原典",
    sources: "出典を確認",
    ikuseiShuroSummary: "2027年「育成就労」からの移行ルート対応",
    simulatorSummary: "条件を変えて再判定",
    internCheck: "技能実習の職種・作業と特定技能分野の対応を公式資料で確認してください。",
    internSameField: "同一分野として扱える場合のみ技能試験・日本語試験の両方が免除候補になります。",
    internDifferentField:
      "異なる分野の場合、JFT-Basic／JLPT N4のみ免除候補となり、希望分野の技能評価試験は必要です。",
    internDifferentFieldNursing:
      "【介護分野の重要注意】他分野の技能実習2号修了者はJFT-Basic／JLPT N4のみ免除となり、『介護技能評価試験』と介護固有の『介護日本語評価試験』の両方が受験必須です。",
    asOf: "情報基準日",
    confidence: "判定の信頼度",
    assumptions: "前提条件",
    nextSteps: "推奨される次のステップ",
    ikuseiShuroRoute:
      "2027年4月施行「育成就労」からの移行ルート（3年就労＋技能検定基礎級/3級＋日本語A2以上で特定技能1号試験免除）にも対応しています。",
    committed: "✓ 必要書類チェックリストの条件をAIへ送信しました",
    procedures: { coe: "認定 (COE)", change: "変更", renewal: "更新" },
    sections: {
      table1: "第1表 (申請人)",
      table2_1: "第2表の1 (省略対象機関)",
      table2_2: "第2表の2 (法人)",
      table2_3: "第2表の3 (個人事業主)",
      table3: "第3表 (分野)",
    },
    orgLabels: {
      same_fiscal_year_repeat: "同年度2人目以降",
      table2_1_eligible: "第2表の1 該当",
      listed_company: "上場企業",
      mutual_company: "相互会社",
      innovation_company: "イノベーション創出企業等",
      withholding_tax_10m: "源泉徴収税額1000万円以上",
      continuous_acceptance_3y: "3年継続受入実績",
      corporation: "法人",
      sole_proprietor: "個人事業主",
      not_applicable: "第2表不要",
    },
    applicantLabels: {
      technical_intern_2_same_field: "技能実習2号・同分野",
      technical_intern_2_different_field: "技能実習2号・異分野",
      no_exemption: "試験免除なし",
      sector_exception: "分野固有例外",
    },
    industryLabels: {
      agriculture: "農業",
      fishery: "漁業",
      food_manufacturing: "飲食料品製造",
      food_service: "外食",
      manufacturing: "工業製品製造",
      industrial_products_manufacturing: "工業製品製造",
      construction: "建設",
      nursing_care: "介護",
      building_cleaning: "ビルクリーニング",
      linen_supply: "リネンサプライ",
      automobile_repair: "自動車整備",
      automobile_maintenance: "自動車整備",
      aviation: "航空",
      lodging: "宿泊",
      accommodation: "宿泊",
      shipbuilding: "造船・舶用工業",
      electronics: "電子電気",
      automobile_transportation: "自動車運送",
      railway: "鉄道",
      logistics_warehouse: "物流倉庫",
      forestry: "林業",
      wood_products: "木材産業",
      other: "その他",
    },
  },
  en: {
    title: "Procedure route",
    procedure: "1. Procedure",
    organization: "2. Organization profile",
    applicant: "3. Applicant profile",
    industry: "4. Industry",
    result: "Required tables",
    omissionPrefix: "Omission candidates",
    fetchDocs: "Fetch document checklist",
    followUp: "Send selection to chat",
    inlineDocsHeading: "Fetched document checklist preview",
    openSource: "Source",
    sources: "Show sources",
    ikuseiShuroSummary: "Supports Apr 2027 Ikusei Shuro transition",
    simulatorSummary: "Change conditions & re-classify",
    internCheck:
      "Confirm the official mapping between the technical-intern occupation/work type and the SSW industry.",
    internSameField:
      "Both skills and Japanese tests may be exempt only when the field is officially treated as the same.",
    internDifferentField:
      "For a different field, only JFT-Basic/JLPT N4 may be exempt; the sector skills test is still required.",
    internDifferentFieldNursing:
      "Important for Nursing Care: TITP II graduates from other fields are exempt ONLY from JFT-Basic/JLPT N4 — BOTH the Nursing Care Skills Test and Nursing Care Japanese Test remain mandatory.",
    asOf: "As of",
    confidence: "Classification confidence",
    assumptions: "Assumptions",
    nextSteps: "Recommended next steps",
    ikuseiShuroRoute:
      "Supports the April 2027 Ikusei Shuro transition route (exam exemption with 3 years service + Basic/Grade 3 skill test + Japanese A2+).",
    committed: "✓ Sent document checklist parameters to the assistant",
    procedures: { coe: "COE (Entry)", change: "Change", renewal: "Renewal" },
    sections: {
      table1: "Table 1 (Applicant)",
      table2_1: "Table 2-1 (Omission-eligible org)",
      table2_2: "Table 2-2 (Corporation)",
      table2_3: "Table 2-3 (Sole proprietor)",
      table3: "Table 3 (Industry)",
    },
    orgLabels: {
      same_fiscal_year_repeat: "2nd+ applicant in same FY",
      table2_1_eligible: "Table 2-1 eligible",
      listed_company: "Listed company",
      mutual_company: "Mutual company",
      innovation_company: "Innovation-creating company",
      withholding_tax_10m: "Withholding tax >= 10M JPY",
      continuous_acceptance_3y: "3+ yrs continuous acceptance",
      corporation: "Corporation",
      sole_proprietor: "Sole proprietor",
      not_applicable: "Table 2 N/A",
    },
    applicantLabels: {
      technical_intern_2_same_field: "TITP II (Same field)",
      technical_intern_2_different_field: "TITP II (Different field)",
      no_exemption: "No test exemption",
      sector_exception: "Sector exception",
    },
    industryLabels: {
      agriculture: "Agriculture",
      fishery: "Fishery",
      food_manufacturing: "Food & beverage mfg",
      food_service: "Food service",
      manufacturing: "Industrial products mfg",
      industrial_products_manufacturing: "Industrial products mfg",
      construction: "Construction",
      nursing_care: "Nursing care",
      building_cleaning: "Building cleaning",
      linen_supply: "Linen supply",
      automobile_repair: "Auto maintenance",
      automobile_maintenance: "Auto maintenance",
      aviation: "Aviation",
      lodging: "Accommodation",
      accommodation: "Accommodation",
      shipbuilding: "Shipbuilding",
      electronics: "Electronics",
      automobile_transportation: "Auto transport",
      railway: "Railway",
      logistics_warehouse: "Logistics warehouse",
      forestry: "Forestry",
      wood_products: "Wood products",
      other: "Other",
    },
  },
  id: {
    title: "Rute prosedur",
    procedure: "1. Prosedur",
    organization: "2. Profil organisasi",
    applicant: "3. Profil pemohon",
    industry: "4. Bidang",
    result: "Tabel yang diperlukan",
    omissionPrefix: "Kandidat penghilangan",
    fetchDocs: "Ambil daftar dokumen",
    followUp: "Kirim pilihan ke chat",
    inlineDocsHeading: "Pratinjau daftar dokumen",
    openSource: "Sumber",
    sources: "Tampilkan sumber",
    ikuseiShuroSummary: "Mendukung transisi Ikusei Shuro Apr 2027",
    simulatorSummary: "Ubah kondisi & klasifikasi ulang",
    internCheck: "Pastikan pemetaan resmi antara jenis pekerjaan pemagangan teknis dan bidang SSW.",
    internSameField:
      "Ujian keterampilan dan bahasa Jepang hanya dapat dikecualikan jika bidangnya resmi dianggap sama.",
    internDifferentField:
      "Jika bidang berbeda, hanya JFT-Basic/JLPT N4 yang mungkin dikecualikan; ujian keterampilan bidang tetap diperlukan.",
    internDifferentFieldNursing:
      "Penting untuk Perawatan Lansia: lulusan TITP II bidang lain HANYA bebas JFT-Basic/JLPT N4 — Ujian Keterampilan Kaigo dan Ujian Bahasa Jepang Kaigo keduanya tetap wajib.",
    asOf: "Per tanggal",
    confidence: "Keyakinan klasifikasi",
    assumptions: "Asumsi",
    nextSteps: "Langkah selanjutnya yang disarankan",
    ikuseiShuroRoute:
      "Mendukung rute transisi Ikusei Shuro April 2027 (bebas ujian dengan masa kerja 3 tahun + ujian keterampilan + bahasa Jepang A2+).",
    committed: "✓ Parameter daftar dokumen telah dikirim ke asisten",
    procedures: { coe: "COE (Masuk)", change: "Perubahan", renewal: "Perpanjangan" },
    sections: {
      table1: "Tabel 1 (Pemohon)",
      table2_1: "Tabel 2-1 (Organisasi bebas syarat)",
      table2_2: "Tabel 2-2 (Badan hukum)",
      table2_3: "Tabel 2-3 (Perorangan)",
      table3: "Tabel 3 (Bidang)",
    },
    orgLabels: {
      same_fiscal_year_repeat: "Pemohon ke-2+ tahun fiskal sama",
      table2_1_eligible: "Memenuhi Tabel 2-1",
      listed_company: "Perusahaan terbuka",
      mutual_company: "Perusahaan mutual",
      innovation_company: "Perusahaan inovatif",
      withholding_tax_10m: "Pajak >= 10 jt JPY",
      continuous_acceptance_3y: "Penerimaan berkelanjutan 3 tahun",
      corporation: "Badan hukum",
      sole_proprietor: "Usaha perorangan",
      not_applicable: "Tabel 2 tidak perlu",
    },
    applicantLabels: {
      technical_intern_2_same_field: "TITP II (Bidang sama)",
      technical_intern_2_different_field: "TITP II (Bidang berbeda)",
      no_exemption: "Tanpa pengecualian ujian",
      sector_exception: "Pengecualian sektor",
    },
    industryLabels: {
      agriculture: "Pertanian",
      fishery: "Perikanan",
      food_manufacturing: "Manufaktur makanan",
      food_service: "Layanan makanan",
      manufacturing: "Manufaktur industri",
      industrial_products_manufacturing: "Manufaktur industri",
      construction: "Konstruksi",
      nursing_care: "Keperawatan",
      building_cleaning: "Pembersihan gedung",
      linen_supply: "Linen supply",
      automobile_repair: "Perawatan mobil",
      automobile_maintenance: "Perawatan mobil",
      aviation: "Penerbangan",
      lodging: "Akomodasi",
      accommodation: "Akomodasi",
      shipbuilding: "Perkapalan",
      electronics: "Elektronik",
      automobile_transportation: "Transportasi mobil",
      railway: "Perkeretaapian",
      logistics_warehouse: "Gudang logistik",
      forestry: "Kehutanan",
      wood_products: "Industri kayu",
      other: "Lainnya",
    },
  },
} as const;

type Procedure = FormBundle["procedure"];

export interface ClassifierState {
  procedure: Procedure;
  receivingOrganizationProfile: ReceivingOrganizationProfile;
  applicantProfile: ApplicantProfile;
  industry: FormBundle["industry"];
  showSources: boolean;
  simulatorOpen?: boolean;
  committed?: boolean;
}

export interface RenderCallbacks {
  app?: OpenLinkAppLike;
  inlineDocs: ListVisaDocumentsOutput | null;
  canFetchDocs: boolean;
  canSendOrUpdate: boolean;
  onProcedureChange: (value: Procedure) => void;
  onOrganizationChange: (value: ReceivingOrganizationProfile) => void;
  onApplicantChange: (value: ApplicantProfile) => void;
  onIndustryChange: (value: FormBundle["industry"]) => void;
  onToggleSources: () => void;
  onSimulatorToggle?: (open: boolean) => void;
  onFetchDocuments: () => void;
  onCommit: () => void;
  onLangChange: (lang: UILanguage) => void;
}

export function render(
  result: ClassifyProcedureOutput,
  lang: UILanguage,
  rootEl: HTMLElement,
  state: ClassifierState,
  cb: RenderCallbacks,
): void {
  const t = I18N[lang];
  const label = result.procedureLabel[lang];

  const orgDisabled = state.procedure === "renewal";
  const requiredSections = requiredSectionsForState(state);
  const omittedSections = omittedSectionsForState(state);
  const internWarningHtml = internWarningForState(state, t);

  const referencesHtml = result.references
    .map((r) => {
      const safeHref = safePrimaryHref(r.sourceUrl);
      if (safeHref === "#") return "";
      return `<article class="card" tabindex="0" aria-label="${escapeAttr(r.title)}">
        <h5>${escapeAttr(r.title)}</h5>
        <a data-ssw-external="true" href="${escapeAttr(safeHref)}" rel="noopener noreferrer" target="_blank">${escapeAttr(r.sourceUrl)}</a>
        <small>${escapeAttr(t.asOf)}: ${escapeAttr(r.sourceDate)}</small>
      </article>`;
    })
    .filter(Boolean)
    .join("");

  const inlineDocsHtml =
    cb.inlineDocs !== null
      ? `<section class="inline-docs" aria-label="${escapeAttr(t.inlineDocsHeading)}">
          <h4>${escapeAttr(t.inlineDocsHeading)} (${cb.inlineDocs.documents.length})</h4>
          <ul>
            ${cb.inlineDocs.documents
              .map((doc) => {
                const safeUrl = doc.sourceUrl ? safePrimaryHref(doc.sourceUrl) : "#";
                const link =
                  safeUrl !== "#"
                    ? ` — <a data-ssw-external="true" href="${escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeAttr(t.openSource)}</a>`
                    : "";
                return `<li><strong>${escapeAttr(doc.label[lang])}</strong>${link}</li>`;
              })
              .join("")}
          </ul>
        </section>`
      : "";

  const confPct = Math.round(result.confidence * 100);
  const confTier = result.confidence >= 0.8 ? "high" : result.confidence >= 0.5 ? "mid" : "low";
  const assumptionsHtml =
    result.assumptions.length > 0
      ? `<details class="assumptions">
          <summary>${escapeAttr(t.assumptions)} (${result.assumptions.length})</summary>
          <ul>${result.assumptions.map((a) => `<li>${escapeAttr(a)}</li>`).join("")}</ul>
        </details>`
      : "";
  const nextStepsHtml =
    result.nextSteps.length > 0
      ? `<details class="assumptions">
          <summary>${escapeAttr(t.nextSteps)} (${result.nextSteps.length})</summary>
          <ol class="next-steps">${result.nextSteps.map((s) => `<li>${escapeAttr(s)}</li>`).join("")}</ol>
        </details>`
      : "";
  const ikuseiNoteHtml =
    state.procedure === "change"
      ? `<details class="assumptions">
          <summary>${escapeAttr(t.ikuseiShuroSummary)}</summary>
          <p class="profile-warning">${escapeAttr(t.ikuseiShuroRoute)}</p>
        </details>`
      : "";
  const committedHtml =
    state.committed === true
      ? `<p class="commit-status" role="status">${escapeAttr(t.committed)}</p>`
      : "";

  const simulatorSummaryLabel = `${t.simulatorSummary}: ${t.procedures[state.procedure]} · ${t.industryLabels[state.industry] ?? state.industry}`;
  const simulatorStepsHtml = `
      ${stepHtml(
        t.procedure,
        "procedure",
        [
          ["coe", t.procedures.coe],
          ["change", t.procedures.change],
          ["renewal", t.procedures.renewal],
        ],
        state.procedure,
      )}
      ${stepHtml(
        t.organization,
        "organization",
        [
          ["same_fiscal_year_repeat", t.orgLabels.same_fiscal_year_repeat],
          ["table2_1_eligible", t.orgLabels.table2_1_eligible],
          ["listed_company", t.orgLabels.listed_company],
          ["mutual_company", t.orgLabels.mutual_company],
          ["innovation_company", t.orgLabels.innovation_company],
          ["withholding_tax_10m", t.orgLabels.withholding_tax_10m],
          ["continuous_acceptance_3y", t.orgLabels.continuous_acceptance_3y],
          ["corporation", t.orgLabels.corporation],
          ["sole_proprietor", t.orgLabels.sole_proprietor],
        ],
        orgDisabled ? "not_applicable" : state.receivingOrganizationProfile,
        orgDisabled,
      )}
      ${stepHtml(
        t.applicant,
        "applicant",
        [
          ["technical_intern_2_same_field", t.applicantLabels.technical_intern_2_same_field],
          [
            "technical_intern_2_different_field",
            t.applicantLabels.technical_intern_2_different_field,
          ],
          ["no_exemption", t.applicantLabels.no_exemption],
          ["sector_exception", t.applicantLabels.sector_exception],
        ],
        state.applicantProfile,
      )}
      ${internWarningHtml}
      ${stepHtml(
        t.industry,
        "industry",
        [
          ["agriculture", t.industryLabels.agriculture],
          ["fishery", t.industryLabels.fishery],
          ["construction", t.industryLabels.construction],
          ["nursing_care", t.industryLabels.nursing_care],
          ["industrial_products_manufacturing", t.industryLabels.industrial_products_manufacturing],
          ["building_cleaning", t.industryLabels.building_cleaning],
          ["linen_supply", t.industryLabels.linen_supply],
          ["automobile_maintenance", t.industryLabels.automobile_maintenance],
          ["aviation", t.industryLabels.aviation],
          ["accommodation", t.industryLabels.accommodation],
          ["food_service", t.industryLabels.food_service],
          ["food_manufacturing", t.industryLabels.food_manufacturing],
          ["shipbuilding", t.industryLabels.shipbuilding],
          ["automobile_transportation", t.industryLabels.automobile_transportation],
          ["railway", t.industryLabels.railway],
          ["logistics_warehouse", t.industryLabels.logistics_warehouse],
          ["forestry", t.industryLabels.forestry],
          ["wood_products", t.industryLabels.wood_products],
          ["other", t.industryLabels.other],
        ],
        state.industry,
      )}`;

  const fullHtml = `
    <div class="ssw-toolbar">${renderLanguageToggle(lang, cb.app)}</div>
    ${renderL1Notice(lang)}
    <article class="decision classifier" tabindex="0" aria-label="${escapeAttr(label)}">
      <h3>${escapeAttr(t.title)}: ${escapeAttr(label)}</h3>
      <span class="conf-badge conf-badge--${confTier}">${escapeAttr(t.confidence)}: ${confPct}%</span>
      <p class="rationale">${escapeAttr(result.rationale)}</p>
      <section class="result-panel" aria-label="${escapeAttr(t.result)}">
        <h4>${escapeAttr(t.result)}</h4>
        <ul>
          ${requiredSections.map((s) => `<li><strong>${escapeAttr(t.sections[s])}</strong></li>`).join("")}
        </ul>
        ${
          omittedSections.length > 0
            ? `<p class="omission">${escapeAttr(t.omissionPrefix)}: ${escapeAttr(omittedSections.map((s) => t.sections[s]).join(" / "))}</p>`
            : ""
        }
      </section>
      ${ikuseiNoteHtml}
      ${nextStepsHtml}
      ${assumptionsHtml}
      <details class="simulator-drawer" id="ssw-classify-simulator"${state.simulatorOpen === true ? " open" : ""}>
        <summary>${escapeAttr(simulatorSummaryLabel)}</summary>
        ${simulatorStepsHtml}
      </details>
      <div class="action-row">
        ${cb.canFetchDocs ? `<button type="button" id="ssw-classify-fetch-docs" class="primary-action">${escapeAttr(t.fetchDocs)}</button>` : ""}
        ${cb.canSendOrUpdate ? `<button type="button" id="ssw-classify-commit" class="${cb.canFetchDocs ? "secondary-action" : "primary-action"}">${escapeAttr(t.followUp)}</button>` : ""}
        <button type="button" id="ssw-toggle-sources" class="secondary-action">${escapeAttr(t.sources)} (${result.references.length})</button>
      </div>
      ${inlineDocsHtml}
    </article>
    ${state.showSources ? `<section class="refs">${referencesHtml}</section>` : ""}
    ${renderDisclaimerNote(result.disclaimer)}
    <p class="meta">${escapeAttr(t.asOf)}: ${escapeAttr(result.asOf)}</p>
  `;

  const sanitized = DOMPurify.sanitize(fullHtml, {
    ALLOWED_URI_REGEXP: ALLOWED_PRIMARY_URI_REGEXP,
    ADD_URI_SAFE_ATTR: [...DOMPURIFY_URI_SAFE_ATTR],
  });

  setInnerHTML(rootEl, sanitized);
  wireLanguageToggle(rootEl, cb.onLangChange, cb.app);
  wireExternalGovLinks(rootEl, cb.app);

  rootEl.querySelectorAll<HTMLButtonElement>("[data-step]").forEach((button) => {
    button.addEventListener("click", () => {
      const step = button.getAttribute("data-step");
      const value = button.getAttribute("data-value");
      if (step === "procedure" && isProcedure(value)) cb.onProcedureChange(value);
      if (step === "organization" && isOrganization(value)) cb.onOrganizationChange(value);
      if (step === "applicant" && isApplicant(value)) cb.onApplicantChange(value);
      if (step === "industry" && isIndustry(value)) cb.onIndustryChange(value);
    });
  });
  rootEl.querySelector("#ssw-toggle-sources")?.addEventListener("click", cb.onToggleSources);
  const simDrawer = rootEl.querySelector<HTMLDetailsElement>("#ssw-classify-simulator");
  simDrawer?.addEventListener("toggle", () => {
    cb.onSimulatorToggle?.(simDrawer.open);
  });
  rootEl.querySelector("#ssw-classify-fetch-docs")?.addEventListener("click", cb.onFetchDocuments);
  rootEl.querySelector("#ssw-classify-commit")?.addEventListener("click", cb.onCommit);
}

function stepHtml(
  heading: string,
  step: string,
  options: Array<[string, string]>,
  active: string,
  disabled = false,
): string {
  return `<section class="classifier-step" aria-label="${escapeAttr(heading)}">
    <h4>${escapeAttr(heading)}</h4>
    <div class="chip-row">
      ${options
        .map(([value, label]) => {
          const selected = value === active;
          return `<button type="button" class="chip${selected ? " chip--selected" : ""}" data-step="${escapeAttr(step)}" data-value="${escapeAttr(value)}" aria-pressed="${selected ? "true" : "false"}"${disabled ? " disabled" : ""}>${escapeAttr(label)}</button>`;
        })
        .join("")}
    </div>
  </section>`;
}

type SectionKey = "table1" | "table2_1" | "table2_2" | "table2_3" | "table3";

function requiredSectionsForState(state: ClassifierState): SectionKey[] {
  const sections: SectionKey[] = ["table1"];
  if (state.procedure !== "renewal") {
    if (isTable21EligibleProfile(state.receivingOrganizationProfile)) sections.push("table2_1");
    if (state.receivingOrganizationProfile === "corporation") sections.push("table2_2");
    if (state.receivingOrganizationProfile === "sole_proprietor") sections.push("table2_3");
  }
  sections.push("table3");
  return sections;
}

function omittedSectionsForState(state: ClassifierState): SectionKey[] {
  if (
    state.procedure === "renewal" ||
    state.receivingOrganizationProfile === "same_fiscal_year_repeat"
  ) {
    return ["table2_1", "table2_2", "table2_3"];
  }
  if (isTable21EligibleProfile(state.receivingOrganizationProfile)) return ["table2_2", "table2_3"];
  if (state.receivingOrganizationProfile === "corporation") return ["table2_1", "table2_3"];
  if (state.receivingOrganizationProfile === "sole_proprietor") return ["table2_1", "table2_2"];
  return [];
}

function internWarningForState(state: ClassifierState, t: (typeof I18N)[UILanguage]): string {
  if (state.applicantProfile === "technical_intern_2_same_field") {
    return `<p class="profile-warning">${escapeAttr(t.internCheck)} ${escapeAttr(t.internSameField)}</p>`;
  }
  if (state.applicantProfile === "technical_intern_2_different_field") {
    const nursingExtra =
      state.industry === "nursing_care" ? ` ${escapeAttr(t.internDifferentFieldNursing)}` : "";
    return `<p class="profile-warning">${escapeAttr(t.internCheck)} ${escapeAttr(t.internDifferentField)}${nursingExtra}</p>`;
  }
  return "";
}

function isTable21EligibleProfile(profile: ReceivingOrganizationProfile): boolean {
  return (
    profile === "table2_1_eligible" ||
    profile === "listed_company" ||
    profile === "mutual_company" ||
    profile === "innovation_company" ||
    profile === "withholding_tax_10m" ||
    profile === "continuous_acceptance_3y"
  );
}

function isProcedure(value: string | null): value is Procedure {
  return value === "coe" || value === "change" || value === "renewal";
}

export function isOrganization(value: string | null): value is ReceivingOrganizationProfile {
  return (
    value === "same_fiscal_year_repeat" ||
    value === "table2_1_eligible" ||
    value === "listed_company" ||
    value === "mutual_company" ||
    value === "innovation_company" ||
    value === "withholding_tax_10m" ||
    value === "continuous_acceptance_3y" ||
    value === "corporation" ||
    value === "sole_proprietor"
  );
}

export function isApplicant(value: string | null): value is ApplicantProfile {
  return (
    value === "technical_intern_2_same_field" ||
    value === "technical_intern_2_different_field" ||
    value === "no_exemption" ||
    value === "sector_exception"
  );
}

export function isIndustry(value: string | null): value is FormBundle["industry"] {
  return (
    value === "agriculture" ||
    value === "fishery" ||
    value === "food_manufacturing" ||
    value === "food_service" ||
    value === "manufacturing" ||
    value === "industrial_products_manufacturing" ||
    value === "construction" ||
    value === "nursing_care" ||
    value === "building_cleaning" ||
    value === "linen_supply" ||
    value === "automobile_repair" ||
    value === "automobile_maintenance" ||
    value === "aviation" ||
    value === "lodging" ||
    value === "accommodation" ||
    value === "shipbuilding" ||
    value === "electronics" ||
    value === "automobile_transportation" ||
    value === "railway" ||
    value === "logistics_warehouse" ||
    value === "forestry" ||
    value === "wood_products" ||
    value === "other"
  );
}
