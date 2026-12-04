/**
 * list_visa_documents v4 拡張 inputSchema (v4 §3.3 / ADR-020 / sprint-4-plan §3.8)
 * v4 extension of list_visa_documents inputSchema
 * Ekstensi v4 dari inputSchema list_visa_documents
 *
 * Public submission surface: read-only informational output only.
 */

import { z } from "zod";
import { ApplicantProfile, FormProcedure, ReceivingOrganizationProfile } from "../forms-catalog.js";
import { SUPPORTED_LANGUAGES } from "../i18n/supported-languages.js";
import { DOCUMENTS_VISA_CATEGORY, ListVisaDocumentsInput } from "../list-visa-documents.js";

/**
 * 出力形式
 * Output format
 * Format keluaran
 */
export const DocumentOutputFormat = z.enum([
  "json", // 構造化 JSON (デフォルト、Free OK)
  "html_preview", // 参考用 HTML プレビュー (Free OK)
]);
export type DocumentOutputFormat = z.infer<typeof DocumentOutputFormat>;

export const ListVisaDocumentsInputV4 = ListVisaDocumentsInput.extend({
  /** 対象の在留資格 (エントリポイント空引数 `{}` 呼び出し時は特定技能1号を既定とする) */
  visaCategory: z
    .enum(DOCUMENTS_VISA_CATEGORY)
    .default("tokutei_ginou_1")
    .describe("対象の在留資格"),

  /** 雇用形態 (直接雇用 / 労働者派遣。農業・漁業での派遣様式 1-13/1-14/11-2/11-3 の出し分けに使用) */
  employment_arrangement: z
    .enum(["direct", "dispatch"])
    .optional()
    .describe("雇用形態 (direct = 直接雇用, dispatch = 労働者派遣)"),

  /** 申請種別。未指定時は共通・全手続用の様式のみを返す。 */
  procedure: FormProcedure.exclude(["all"]).optional(),

  /**
   * 受入機関区分。省略条件を断定しないため、実態が確認できる場合だけ指定する。
   * Receiving-organization profile; omit when eligibility is unresolved.
   * Profil organisasi penerima; kosongkan bila kelayakan belum dipastikan.
   */
  receiving_organization_profile: ReceivingOrganizationProfile.optional(),

  /** 試験免除・必要証明を判定する申請人プロファイル。 */
  applicant_profile: ApplicantProfile.optional(),

  /** 省略条件を適用するか (default: true) */
  include_omission_conditions: z
    .boolean()
    .default(true)
    .describe("省略条件を適用して書類数を削減する"),

  /** 出力形式 */
  output_format: DocumentOutputFormat.default("json"),

  /** 出力言語 (v4 10言語対応) */
  language: z.enum(SUPPORTED_LANGUAGES).default("ja"),
}).strict();
export type ListVisaDocumentsInputV4 = z.infer<typeof ListVisaDocumentsInputV4>;

/**
 * html_preview の注記
 * Note for html_preview
 */
export const HTML_PREVIEW_WATERMARK =
  "【参考情報】この一覧は公式情報源に基づく一般情報です。実際の申請では出入国在留管理庁の最新案内を確認してください。";
