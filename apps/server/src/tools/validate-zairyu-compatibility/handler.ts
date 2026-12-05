/**
 * validate_zairyu_compatibility handler (v4 §2.4 H06 / sprint-4-plan §4 B.5)
 *
 * legalLevel: L1 (Free OK — 情報提供のみ)
 * H06_ILLEGAL_WORK_ALERT: 不法就労リスクを検出して赤色警告 + 行政書士相談 CTA を返す。
 *
 * 根拠: 入管法 §73-2 不法就労助長罪。
 * 2026-07-22現在は3年以下の拘禁刑/300万円以下の罰金。
 * 5年以下/500万円以下への引上げは2027-04-01施行予定。過失がある場合は処罰を免れない。
 *
 * Sprint 4: 静的ルールセットで判定 (Vertex grounding なし)。
 * Sprint 5: Vertex へのルールデータ ingestion で高度化予定。
 */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  assertDispatchAllowed,
  DISCLAIMER_BY_LANG,
  DispatchNotAllowedError,
  isSsw2EligibleIndustry,
  type SswIndustry,
  type SupportedLanguage,
  ValidateZairyuCompatibilityInput,
} from "@ssw/shared-types";
import { buildValidateCompatibilityA2ui } from "../../a2ui/index.js";
import { CACHE_TIERS, withCacheMeta } from "../../cache.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { toToolErrorResult } from "../tool-error.js";

function parseStrictIsoDateUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(isoDate);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMs;
}

/** 就労が基本的に不可な在留資格 */
const WORK_INELIGIBLE_STATUSES = new Set([
  "ryugaku", // 留学 (資格外活動許可なしの就労は不可)
  "kazoku_taizai", // 家族滞在 (資格外活動許可なしの就労は不可)
]);

const INDUSTRY_MATCH_KEYWORDS: Record<SswIndustry, readonly string[]> = {
  nursing_care: ["nursing care", "nursing", "care", "介護", "訪問介護", "施設介護"],
  building_cleaning: ["building cleaning", "ビルクリーニング", "清掃", "建築物清掃"],
  linen_supply: ["linen supply", "linen", "リネンサプライ", "リネン", "繊維製品"],
  industrial_products_manufacturing: [
    "industrial products manufacturing",
    "manufacturing",
    "工業製品製造業",
    "素形材",
    "産業機械",
    "電気電子",
  ],
  construction: ["construction", "建設", "土木", "建築", "ライフライン"],
  shipbuilding: [
    "shipbuilding",
    "造船",
    "舶用工業",
    "溶接",
    "塗装",
    "鉄工",
    "機械加工",
    "電気機器組立て",
    "仕上げ",
  ],
  automobile_maintenance: ["automobile maintenance", "automobile repair", "自動車整備", "分解整備"],
  aviation: ["aviation", "航空", "グランドハンドリング", "航空機整備"],
  accommodation: ["accommodation", "lodging", "宿泊", "ホテル", "旅館", "フロント", "接客"],
  agriculture: ["agriculture", "農業", "耕種", "畜産"],
  fishery: ["fishery", "fishing", "漁業", "養殖"],
  food_manufacturing: ["food manufacturing", "飲食料品製造業", "食品製造", "惣菜"],
  food_service: ["food service", "restaurant", "外食業", "外食", "飲食"],
  automobile_transportation: [
    "automobile transportation",
    "transportation",
    "自動車運送業",
    "トラック",
    "バス",
    "タクシー",
  ],
  railway: ["railway", "鉄道", "軌道", "車両", "電気設備", "運輸係員"],
  logistics_warehouse: [
    "logistics warehouse",
    "logistics",
    "warehouse",
    "物流倉庫",
    "倉庫",
    "構内物流",
  ],
  forestry: ["forestry", "林業", "育林", "素材生産"],
  wood_products: ["wood products", "木材産業", "木材", "製材", "合板"],
};

function subcategoryMatchesIndustry(subcategory: string, industry: SswIndustry): boolean {
  const normalizedHint = subcategory.toLowerCase().replace(/[_-]/g, " ");
  const keywords = INDUSTRY_MATCH_KEYWORDS[industry];
  return keywords.some((kw) => normalizedHint.includes(kw));
}

export const validateZairyuCompatibilityHandler = instrumentTool(
  "validate_zairyu_compatibility",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    const args = ValidateZairyuCompatibilityInput.parse(rawArgs);
    const lang = args.language as SupportedLanguage;
    const disclaimer = DISCLAIMER_BY_LANG[lang];
    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "validate_zairyu_compatibility", reason: "pii_blocked", findings: piiCheck.types },
        "pii_blocked",
      );
      return {
        isError: true,
        content: [
          {
            type: "text",
            // 全レスポンス (エラーパス含む) に免責を含める (.cursor/rules/tools.mdc)
            text:
              "個人情報 (在留番号・パスポート番号・マイナンバー等) は入力できません。" +
              `一般的な質問のみ受け付けます。\n\n${disclaimer}`,
          },
        ],
        structuredContent: errorStructuredContent(
          "validate_zairyu_compatibility",
          disclaimer,
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    const t0 = performance.now();
    const expiryUtcMs = parseStrictIsoDateUtcMs(args.expiry_date);
    if (expiryUtcMs === null) {
      return toToolErrorResult(
        {
          userMessage: `在留期限（expiry_date: "${args.expiry_date}"）が実在する暦日（YYYY-MM-DD）ではありません。正しい年月日（月単位で試算する場合は YYYY-MM-01、※生年月日は入力不可）を指定してください。`,
        },
        "validate_zairyu_compatibility",
        lang,
      );
    }
    const now = new Date();
    const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

    let compatibility: "OK" | "WARNING" | "ILLEGAL" = "OK";
    const legalBasis: string[] = [];
    const issues: string[] = [];

    // 1. 在留資格が就労を許可しているか
    if (WORK_INELIGIBLE_STATUSES.has(args.zairyu_status)) {
      compatibility = "ILLEGAL";
      legalBasis.push("入管法 §19-1", "入管法 §73-2");
      issues.push(
        `在留資格「${args.zairyu_status}」は原則として就労が認められていません。` +
          "資格外活動許可がある場合は週28時間以内の就労のみ可能です。",
      );
    }

    // 1b. 特定技能における風俗営業・接待飲食業の全面禁止チェック
    if (
      /風俗営業|接待飲食|キャバクラ|スナック|ホストクラブ|ナイトクラブ/.test(args.intended_task)
    ) {
      compatibility = "ILLEGAL";
      legalBasis.push("特定技能基準省令（風俗営業等の禁止）", "入管法 §19-1", "入管法 §73-2");
      issues.push(
        "特定技能制度（外食業・宿泊分野を含む全分野）では、風俗営業法に規定する営業所および接待飲食業での就労は全面的に禁止されています。",
      );
    }

    // 2. 在留期限チェック
    const daysUntilExpiry = Math.floor((expiryUtcMs - todayUtcMs) / 86400000);

    if (daysUntilExpiry < 0) {
      if (args.renewal_application_accepted === true) {
        if (compatibility === "OK") compatibility = "WARNING";
        legalBasis.push("入管法 §20-6（特例期間）");
        issues.push(
          "在留期限は経過していますが、更新申請が受理済みの場合は特例期間（最大2ヶ月または処分の日まで）として適法に在留・就労継続できる場合があります。受理票・在留カード裏面の申請中記載を確認してください。",
        );
      } else {
        // 期限切れ — オーバーステイ
        compatibility = "ILLEGAL";
        legalBasis.push("入管法 §70-1-2", "入管法 §73-2");
        issues.push(
          "在留期限が切れています (オーバーステイ)。直ちに就労を停止し、入管に相談してください。",
        );
      }
    } else if (daysUntilExpiry < 30) {
      // 30日以内の期限切れが迫っている — WARNING
      if (compatibility === "OK") compatibility = "WARNING";
      issues.push(
        `在留期限まで残り${daysUntilExpiry}日です。速やかに更新申請または変更申請を行ってください。`,
      );
    }

    // 3. 労働者派遣形態の可否チェック (ADR-017: 農業・漁業のみ可)
    if (args.employment_type === "dispatch") {
      try {
        assertDispatchAllowed(args.intended_industry);
      } catch (err) {
        if (err instanceof DispatchNotAllowedError) {
          compatibility = "ILLEGAL";
          legalBasis.push("入管法別表第1の2（特定技能）", "入管法 §73-2");
          issues.push(err.message);
        } else {
          throw err;
        }
      }
    }

    // 4. 特定技能2号の対象分野（11分野）整合及び特定技能・他資格と想定業務の整合
    if (args.zairyu_status === "tokutei_ginou_2") {
      if (!isSsw2EligibleIndustry(args.intended_industry)) {
        if (compatibility === "OK") compatibility = "WARNING";
        legalBasis.push("入管法別表第1の2（特定技能2号対象11分野）", "入管法 §19-1");
        if (args.intended_industry === "nursing_care") {
          issues.push(
            "介護分野には『特定技能2号』は設けられていません（介護福祉士国家資格の取得により専門的・技術的分野の在留資格『介護』へ変更する制度設計です）。他分野の特定技能2号のまま介護業務に従事することは資格外活動となるおそれがあります。",
          );
        } else {
          issues.push(
            `想定業務分野「${args.intended_industry}」は現在『特定技能1号』のみが対象であり、『特定技能2号』の対象分野（11分野）には含まれていません。指定書に記載された特定産業分野・業務区分を必ず確認してください。`,
          );
        }
      }
    }

    if (args.zairyu_status === "tokutei_ginou_1" || args.zairyu_status === "tokutei_ginou_2") {
      if (args.zairyu_status_subcategory !== undefined) {
        if (!subcategoryMatchesIndustry(args.zairyu_status_subcategory, args.intended_industry)) {
          if (compatibility === "OK") compatibility = "WARNING";
          legalBasis.push("入管法 §19-1（指定書記載の活動範囲）");
          issues.push(
            `在留資格のサブカテゴリ「${args.zairyu_status_subcategory}」と` +
              `想定業務分野「${args.intended_industry}」に不一致の可能性があります。パスポートに貼付された指定書の特定産業分野・業務区分を行政書士に確認してください。`,
          );
        }
      }
      if (
        args.intended_industry === "nursing_care" &&
        /訪問|ホームヘルプ|home[- ]?visit/i.test(args.intended_task)
      ) {
        if (compatibility === "OK") compatibility = "WARNING";
        legalBasis.push("介護分野運用要領（2025年4月訪問系サービス従事要件）");
        issues.push(
          "介護分野の特定技能外国人を訪問介護等の訪問系サービスに従事させる場合、介護職員初任者研修等の修了・原則介護事業所での実務経験1年以上に加え、巡回訪問等実施機関（国際厚生事業団 JICWELS等）から事前に『適合確認書』の交付を受けていることが必須です。",
        );
      }
      if (
        args.intended_industry === "automobile_transportation" &&
        /バス|タクシー|旅客|bus|taxi/i.test(args.intended_task)
      ) {
        if (compatibility === "OK") compatibility = "WARNING";
        legalBasis.push("自動車運送業分野運用要領（第二種運転免許・新任運転者研修・JLPT N3要件）");
        issues.push(
          "自動車運送業分野でバス・タクシー（旅客運送）に従事させる場合、日本の第二種運転免許・新任運転者研修修了および原則JLPT N3以上の日本語要件を満たしているか必ず確認してください。",
        );
      }
      if (
        args.intended_industry === "railway" &&
        /運輸係員|駅係員|車掌|運転士|station|conductor/i.test(args.intended_task)
      ) {
        if (compatibility === "OK") compatibility = "WARNING";
        legalBasis.push("鉄道分野運用要領（運輸係員区分のJLPT N3要件）");
        issues.push(
          "鉄道分野の『運輸係員』区分では、JFT-Basic／JLPT N4ではなく日本語能力試験（JLPT）N3以上が必須要件です。指定書および試験合格区分を確認してください。",
        );
      }
    } else if (args.zairyu_status === "ginou_jisshu") {
      if (compatibility === "OK") compatibility = "WARNING";
      legalBasis.push("技能実習法", "入管法 §19-1");
      issues.push(
        "在留資格『技能実習』は認定された技能実習計画に基づく実習実施者での活動のみ認められます。特定技能分野の業務や別企業での就労を行うには、就労開始前に『特定技能1号』等への在留資格変更許可を受ける必要があります。",
      );
    } else if (args.zairyu_status === "gijinkoku") {
      if (compatibility === "OK") compatibility = "WARNING";
      legalBasis.push("入管法別表第1の2（技術・人文知識・国際業務）", "入管法 §19-1");
      issues.push(
        "在留資格『技術・人文知識・国際業務』は学術上の素養等を要する専門的・技術的業務に限定されており、特定技能の対象となる現場現業・単純作業に専ら従事させることは資格外活動（不法就労助長リスク）となります。職務内容の適合性または特定技能への変更要否を行政書士に確認してください。",
      );
    } else if (args.zairyu_status === "shokuro_taishi") {
      if (compatibility === "OK") compatibility = "WARNING";
      legalBasis.push("入管法別表第1の5（特定活動・指定書記載の活動範囲）", "入管法 §19-1");
      issues.push(
        "在留資格『特定活動』は旅券（パスポート）に貼付された『指定書』に記載された受入機関および活動内容（例：特定技能1号移行準備［6月］、特定自動車運送業準備等）に限定して就労が認められます。指定書記載外の業務・別企業での就労は不法就労となるため、必ず指定書原本を行政書士と確認してください。",
      );
    } else if (args.zairyu_status === "other") {
      if (compatibility === "OK") compatibility = "WARNING";
      legalBasis.push("入管法 §19-1", "入管法 §73-2");
      issues.push(
        "在留資格区分が『other（その他）』として指定されています。短期滞在・文化活動・研修等の就労不可資格や、職務が限定される在留資格（技能・介護等）の可能性があるため、在留カードの『就労制限の有無』欄・指定書・就労資格証明書を行政書士に確認するまで就労を開始しないでください。",
      );
    }

    const escalate = compatibility !== "OK";

    let recommendedAction: string;
    if (compatibility === "ILLEGAL") {
      recommendedAction =
        "就労を即時停止し、資格認定を受けた行政書士または弁護士に相談してください。" +
        "入管法 §73-2 により、在留カード未確認等の過失がある場合も処罰を免れません。";
    } else if (compatibility === "WARNING") {
      recommendedAction = "行政書士による在留資格の確認と更新申請手続きを早急に進めてください。";
    } else {
      recommendedAction =
        "現在の在留資格で就労継続が可能です。在留期限の定期確認を怠らないでください。";
    }

    logger.info(
      {
        tool: "validate_zairyu_compatibility",
        duration_ms: performance.now() - t0,
        status: args.zairyu_status,
        industry: args.intended_industry,
        compatibility,
        escalate,
      },
      "validate_zairyu_compatibility_ok",
    );

    const structured = {
      compatibility,
      legal_basis: legalBasis,
      recommended_action: recommendedAction,
      escalate_to_professional: escalate,
      disclaimer,
    };

    return withCacheMeta(
      {
        content: [
          {
            type: "text",
            text:
              `判定結果: ${compatibility}\n` +
              (issues.length > 0 ? `${issues.map((i) => `⚠️ ${i}`).join("\n")}\n` : "") +
              `\n推奨アクション: ${recommendedAction}\n\n${disclaimer}`,
          },
          ...tryBuildA2uiContent(
            "validate_zairyu_compatibility",
            buildValidateCompatibilityA2ui,
            structured,
            args.language,
          ),
        ],
        structuredContent: structured,
      },
      CACHE_TIERS.C_PRIVATE_NO_STORE,
    );
  },
);
