import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  DISCLAIMER_BY_LANG,
  type FormBundle as FormBundleType,
  toUILanguage,
} from "@ssw/shared-types";
import { buildClassifyProcedureA2ui } from "../../a2ui/index.js";
import { CACHE_TIERS, withCacheMeta } from "../../cache.js";
import { buildFormBundle } from "../../forms-catalog.js";
import { routeForIndustry } from "../../industry-routing.js";
import { logger } from "../../logger.js";
import { instrumentTool } from "../../otel.js";
import { scrubInputForPII } from "../../pii/index.js";
import { sanitizeRetrievedSnippet } from "../../safety/output-sanitizer.js";
import { vertexSearch } from "../../vertex.js";
import { tryBuildA2uiContent } from "../a2ui-attach.js";
import { errorStructuredContent } from "../error-structured-content.js";
import { toToolErrorResult } from "../tool-error.js";
import {
  buildSectorClassifyGuidance,
  classifyProcedure,
  PROCEDURE_LABEL,
  PROCEDURE_NEXT_STEPS,
  PROCEDURE_RATIONALE,
} from "./decision-tree.js";
import { buildClassifyQuery, ClassifyProcedureInput, ClassifyProcedureOutput } from "./schema.js";

function procedureForBundle(procedureType: string): FormBundleType["procedure"] {
  if (procedureType === "ninte_shoumeisho_koufu") return "coe";
  if (procedureType === "zairyu_kikan_koshin") return "renewal";
  return "change";
}

export const classifyProcedureHandler = instrumentTool(
  "classify_procedure",
  async (rawArgs: unknown): Promise<CallToolResult> => {
    const args = ClassifyProcedureInput.parse(rawArgs);

    const piiCheck = await scrubInputForPII(args);
    if (piiCheck.blocked) {
      logger.warn(
        { tool: "classify_procedure", reason: "pii_blocked", findings: piiCheck.types },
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
              `一般的な質問のみ受け付けます。\n\n${DISCLAIMER_BY_LANG[args.language]}`,
          },
        ],
        structuredContent: errorStructuredContent(
          "classify_procedure",
          DISCLAIMER_BY_LANG[args.language],
          "個人情報を含む入力は処理できません。",
        ),
      };
    }

    const t0 = performance.now();
    const decision = classifyProcedure(args);
    const uiLanguage = toUILanguage(args.language);
    const route = routeForIndustry(args.industry);

    let grounded: Awaited<ReturnType<typeof vertexSearch>>;
    try {
      grounded = await vertexSearch({
        query: buildClassifyQuery(args, decision),
        datastore: "visa_legal",
        confidenceThreshold: 0.7,
        sourceAllowlist: route.sourceAllowlist,
        preferredMinistries: route.preferredMinistries,
        preferredTags: route.preferredTags,
        dataStoreGroup: route.dataStoreGroup,
      });
    } catch (error) {
      // Vertex API 障害等を安全なエラー結果に変換 (未処理 rejection を防止)。
      return toToolErrorResult(error, "classify_procedure", args.language);
    }

    const sanitizedReferences = grounded.chunks.map((c) => {
      const result = sanitizeRetrievedSnippet(c.snippet);
      if (result.flagged) {
        logger.warn(
          {
            tool: "classify_procedure",
            event: "retrieved_content_sanitized",
            doc_id: c.docId,
            reasons: result.reasons,
          },
          "retrieved_content_sanitized",
        );
      }
      return {
        title: c.title,
        sourceUrl: c.uri,
        sourceType: "primary_source" as const,
        sourceDate: c.publishedAt,
        confidence: c.confidence,
      };
    });

    const sectorGuidance = buildSectorClassifyGuidance(args, decision, uiLanguage);
    const baseRationale = PROCEDURE_RATIONALE[decision.type][uiLanguage];
    const combinedRationale =
      sectorGuidance.rationaleSuffix !== undefined
        ? `${baseRationale}\n${sectorGuidance.rationaleSuffix}`
        : baseRationale;

    const payload = ClassifyProcedureOutput.parse({
      procedureType: decision.type,
      procedureLabel: PROCEDURE_LABEL[decision.type],
      rationale: combinedRationale,
      nextSteps: [
        ...PROCEDURE_NEXT_STEPS[decision.type][uiLanguage],
        ...sectorGuidance.extraNextSteps,
      ],
      formBundle:
        args.targetStatus === "tokutei_ginou_1" &&
        args.industry !== undefined &&
        args.receivingOrganizationProfile !== undefined &&
        args.applicantProfile !== undefined
          ? buildFormBundle({
              procedure: procedureForBundle(decision.type),
              sswLevel: "i",
              receivingOrganizationProfile:
                decision.type === "zairyu_kikan_koshin"
                  ? "not_applicable"
                  : args.receivingOrganizationProfile,
              applicantProfile: args.applicantProfile,
              industry: args.industry,
              officialReferencePage:
                "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
            })
          : undefined,
      confidence: 0.9,
      assumptions: [
        "The classification is based on the provided current status, target status, and location.",
        "No personal identifiers were accepted or used.",
        ...(args.receivingOrganizationProfile === undefined
          ? [
              "Receiving-organization eligibility was not provided; no Table 2 omission was inferred.",
            ]
          : []),
        ...(args.applicantProfile === undefined
          ? ["Applicant test-exemption eligibility was not provided; no exemption was inferred."]
          : []),
        ...sectorGuidance.extraAssumptions,
      ],
      references: sanitizedReferences,
      disclaimer: DISCLAIMER_BY_LANG[args.language],
      asOf: new Date().toISOString().slice(0, 10),
    });

    logger.info(
      {
        tool: "classify_procedure",
        duration_ms: performance.now() - t0,
        rule_id: decision.ruleId,
        procedure_type: decision.type,
        status: "ok",
      },
      "classify_procedure_ok",
    );

    const procedureLabelForLang = payload.procedureLabel[uiLanguage];

    return withCacheMeta(
      {
        content: [
          {
            type: "text",
            text:
              `${procedureLabelForLang} (${payload.asOf}時点)\n` +
              payload.rationale +
              "\n\n" +
              payload.disclaimer,
          },
          ...tryBuildA2uiContent(
            "classify_procedure",
            buildClassifyProcedureA2ui,
            payload,
            args.language,
          ),
        ],
        structuredContent: payload,
      },
      CACHE_TIERS.C_PRIVATE_NO_STORE,
    );
  },
);
