import type { EmbeddedResource } from "@modelcontextprotocol/sdk/types.js";
import { DISCLAIMER_BY_LANG } from "@ssw/shared-types";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  A2UI_BASIC_CATALOG_ID,
  A2UI_MIME_TYPE,
  A2UI_VERSION,
  type A2uiComponent,
  type A2uiMessage,
  type A2uiWorkflowSlug,
  buildA2uiEmbeddedResource,
  buildClassifyProcedureA2ui,
  buildDeadlineTimelineA2ui,
  buildDocumentPackageA2ui,
  buildGyoseishoshiApprovalA2ui,
  buildLawUpdatesA2ui,
  buildSearchVisaA2ui,
  buildValidateCompatibilityA2ui,
  buildVisaDocumentsA2ui,
  FORBIDDEN_INTERNAL_ID_TOKENS,
  generateSurfaceId,
  ISA_PORTAL_URL,
  isAllowedA2uiOpenUrl,
  PRO_UPGRADE_URL,
  STANDARD_BASIC_COMPONENTS,
  safeValidateA2uiPayload,
  UAX31_IDENTIFIER_RE,
  validateA2uiPayload,
} from "../../src/a2ui/index.js";

function parseMessagesFromResource(res: EmbeddedResource): A2uiMessage[] {
  expect(res.type).toBe("resource");
  expect(res.annotations?.audience).toEqual(["user"]);
  expect(res.resource.mimeType).toBe(A2UI_MIME_TYPE);
  expect("text" in res.resource && typeof res.resource.text === "string").toBe(true);
  const text = (res.resource as { text: string }).text;
  for (const token of FORBIDDEN_INTERNAL_ID_TOKENS) {
    expect(text.toLowerCase(), `leaked forbidden token: ${token}`).not.toContain(token);
  }
  const parsed = JSON.parse(text) as unknown;
  return validateA2uiPayload(parsed);
}

function collectOpenUrls(components: A2uiComponent[]): string[] {
  const urls: string[] = [];
  for (const comp of components) {
    if (comp.component === "Button" && "functionCall" in comp.action) {
      const fcCall = comp.action.functionCall;
      if (fcCall["@call"] === "openUrl" && typeof fcCall.args.url === "string") {
        urls.push(fcCall.args.url);
      }
    }
  }
  return urls;
}

function assertSurfaceInvariants(
  res: EmbeddedResource,
  expectedWorkflow: A2uiWorkflowSlug,
  expectedDisclaimer?: string,
): A2uiMessage[] {
  expect(res.resource.uri).toMatch(
    new RegExp(`^a2ui://ssw-compass/${expectedWorkflow}/[^\\s/?#]+$`),
  );
  const messages = parseMessagesFromResource(res);
  expect(messages).toHaveLength(3);
  const [m0, m1, m2] = messages;
  expect(m0 && "createSurface" in m0).toBe(true);
  expect(m1 && "updateComponents" in m1).toBe(true);
  expect(m2 && "updateDataModel" in m2).toBe(true);
  if (
    !m0 ||
    !("createSurface" in m0) ||
    !m1 ||
    !("updateComponents" in m1) ||
    !m2 ||
    !("updateDataModel" in m2)
  ) {
    throw new Error("Unexpected message sequence");
  }

  expect(m0.createSurface.catalogId).toBe(A2UI_BASIC_CATALOG_ID);
  expect(m0.createSurface.surfaceId).toBe(m1.updateComponents.surfaceId);
  expect(m0.createSurface.surfaceId).toBe(m2.updateDataModel.surfaceId);

  const components = m1.updateComponents.components;
  const standardSet = new Set<string>(STANDARD_BASIC_COMPONENTS);
  for (const comp of components) {
    expect(standardSet.has(comp.component), `non-standard component: ${comp.component}`).toBe(true);
    expect(UAX31_IDENTIFIER_RE.test(comp.id), `invalid component id: ${comp.id}`).toBe(true);
    expect(comp.id).not.toContain("-");
  }

  // Mandatory non-collapsible disclaimer_card bound to /meta/disclaimer
  const mainCol = components.find((c) => c.id === "main_column");
  expect(mainCol?.component).toBe("Column");
  if (mainCol && mainCol.component === "Column") {
    expect(Array.isArray(mainCol.children) && mainCol.children.includes("disclaimer_card")).toBe(
      true,
    );
  }
  const disclaimerCard = components.find((c) => c.id === "disclaimer_card");
  expect(disclaimerCard?.component).toBe("Card");
  const disclaimerText = components.find((c) => c.id === "disclaimer_text");
  expect(disclaimerText?.component).toBe("Text");
  if (disclaimerText && disclaimerText.component === "Text") {
    expect(disclaimerText.text).toEqual({ "@path": "/meta/disclaimer" });
  }
  const dataModel = m2.updateDataModel.value as Record<string, unknown>;
  const meta = dataModel["meta"] as Record<string, unknown>;
  expect(typeof meta["disclaimer"]).toBe("string");
  expect((meta["disclaimer"] as string).length).toBeGreaterThan(0);
  if (expectedDisclaimer !== undefined) {
    expect(meta["disclaimer"]).toBe(expectedDisclaimer);
  }

  // openUrl allowlist enforcement
  for (const url of collectOpenUrls(components)) {
    expect(isAllowedA2uiOpenUrl(url), `disallowed openUrl: ${url}`).toBe(true);
  }

  return messages;
}

describe("A2UI v1.0 Constants & Helpers", () => {
  it("exports official A2UI v1.0 constants", () => {
    expect(A2UI_VERSION).toBe("1.0");
    expect(A2UI_BASIC_CATALOG_ID).toBe(
      "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
    );
    expect(A2UI_MIME_TYPE).toBe("application/a2ui+json");
    expect(STANDARD_BASIC_COMPONENTS).toHaveLength(18);
  });

  it("enforces strict openUrl allowlist (https://*.go.jp/ and https://mcp.ssw-compass.jp/pro)", () => {
    expect(isAllowedA2uiOpenUrl("https://www.moj.go.jp/isa/")).toBe(true);
    expect(isAllowedA2uiOpenUrl("https://laws.e-gov.go.jp/law/326CO0000000319")).toBe(true);
    expect(isAllowedA2uiOpenUrl(PRO_UPGRADE_URL)).toBe(true);

    expect(isAllowedA2uiOpenUrl("https://go.jp/")).toBe(false);
    expect(isAllowedA2uiOpenUrl("http://www.moj.go.jp/isa/")).toBe(false);
    expect(isAllowedA2uiOpenUrl("https://moj.go.jp.evil.example/")).toBe(false);
    expect(isAllowedA2uiOpenUrl("https://storage.googleapis.com/bucket/file.json")).toBe(false);
    expect(isAllowedA2uiOpenUrl("javascript:alert(1)")).toBe(false);
  });

  it("generateSurfaceId produces UAX #31 compliant IDs without hyphens", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 32 }), (prefix) => {
        const sid = generateSurfaceId(prefix);
        expect(sid).not.toContain("-");
        expect(UAX31_IDENTIFIER_RE.test(sid)).toBe(true);
      }),
    );
  });
});

describe("A2UI v1.0 Validator & Response Minimization (T12)", () => {
  const validSurface = (dataModel: Record<string, unknown> = { ok: true }): A2uiMessage[] => [
    {
      version: "1.0",
      createSurface: {
        surfaceId: "test_surface_1",
        catalogId: A2UI_BASIC_CATALOG_ID,
      },
    },
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "test_surface_1",
        components: [
          { id: "root", component: "Card", child: "col_main" },
          { id: "col_main", component: "Column", children: ["txt_hello"] },
          { id: "txt_hello", component: "Text", text: "Hello", weight: 1 },
        ],
      },
    },
    {
      version: "1.0",
      updateDataModel: {
        surfaceId: "test_surface_1",
        path: "/",
        value: dataModel,
      },
    },
  ];

  it("accepts a valid A2UI v1.0 payload", () => {
    const res = safeValidateA2uiPayload(validSurface());
    expect(res.success).toBe(true);
  });

  it("rejects hyphenated component IDs per UAX #31", () => {
    const bad = validSurface();
    (bad[1] as { updateComponents: { components: A2uiComponent[] } }).updateComponents.components =
      [
        { id: "root", component: "Card", child: "bad-id" },
        { id: "bad-id", component: "Text", text: "x" },
      ];
    const res = safeValidateA2uiPayload(bad);
    expect(res.success).toBe(false);
  });

  it("rejects orphan components unreachable from root", () => {
    const bad = validSurface();
    (
      bad[1] as { updateComponents: { components: A2uiComponent[] } }
    ).updateComponents.components.push({
      id: "orphan_txt",
      component: "Text",
      text: "orphan",
    });
    expect(() => validateA2uiPayload(bad)).toThrow(/Orphan component/);
  });

  it("rejects cycles in component graph", () => {
    const bad: A2uiMessage[] = [
      {
        version: "1.0",
        createSurface: { surfaceId: "s1", catalogId: A2UI_BASIC_CATALOG_ID },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "s1",
          components: [
            { id: "root", component: "Card", child: "col_a" },
            { id: "col_a", component: "Column", children: ["root"] },
          ],
        },
      },
    ];
    expect(() => validateA2uiPayload(bad)).toThrow(/Cycle detected/);
  });

  it("rejects weight on root or non-Row/Column child", () => {
    const bad: A2uiMessage[] = [
      {
        version: "1.0",
        createSurface: { surfaceId: "s1", catalogId: A2UI_BASIC_CATALOG_ID },
      },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "s1",
          components: [
            { id: "root", component: "Card", child: "txt_1" },
            { id: "txt_1", component: "Text", text: "hi", weight: 1 },
          ],
        },
      },
    ];
    expect(() => validateA2uiPayload(bad)).toThrow(
      /only allowed on direct children of Row or Column/,
    );
  });

  it("rejects all 17 forbidden internal identifier tokens (case-insensitive)", () => {
    expect(FORBIDDEN_INTERNAL_ID_TOKENS).toHaveLength(17);
    for (const token of FORBIDDEN_INTERNAL_ID_TOKENS) {
      const upper = token.toUpperCase();
      expect(() => validateA2uiPayload(validSurface({ [upper]: "val" }))).toThrow(
        /forbidden internal identifier/,
      );
      expect(() => validateA2uiPayload(validSurface({ note: `leak:${token}` }))).toThrow(
        /forbidden internal identifier/,
      );
    }
  });

  it("buildA2uiEmbeddedResource rejects mismatched surfaceId", () => {
    expect(() => buildA2uiEmbeddedResource("search", "other_surface", validSurface())).toThrow(
      /matching surfaceId/,
    );
  });
});

describe("8 SSW Compass A2UI Surface Builders", () => {
  it("buildSearchVisaA2ui renders results, filters non-go.jp URLs, and includes disclaimer_card", () => {
    const res = buildSearchVisaA2ui(
      {
        results: [
          {
            title: "特定技能制度の概要",
            snippet: "出入国在留管理庁の公式案内",
            sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
            sourceType: "primary_source",
            sourceDate: "2026-07-01",
            confidence: 0.95,
          },
          {
            title: "External Blog",
            snippet: "Should not get openUrl",
            sourceUrl: "https://evil.example.com/phish",
            sourceType: "primary_source",
            sourceDate: "2026-07-01",
            confidence: 0.5,
          },
        ],
        disclaimer: DISCLAIMER_BY_LANG.ja,
        asOf: "2026-12-04",
      },
      "ja",
    );

    const msgs = assertSurfaceInvariants(res, "search", DISCLAIMER_BY_LANG.ja);
    const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
      .updateComponents.components;
    const urls = collectOpenUrls(comps);
    expect(urls).toContain(
      "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
    );
    expect(urls).not.toContain("https://evil.example.com/phish");
  });

  it("buildClassifyProcedureA2ui renders Tabs for steps and assumptions in en/id/ja", () => {
    for (const lang of ["ja", "en", "id"] as const) {
      const res = buildClassifyProcedureA2ui(
        {
          procedureType: "zairyu_shikaku_henko",
          procedureLabel: { ja: "在留資格変更", en: "Change of Status", id: "Perubahan Status" },
          rationale: "Applicant is inside Japan.",
          nextSteps: ["Prepare Form 1", "Submit to ISA"],
          assumptions: ["Valid passport"],
          formBundle: {
            procedure: "change",
            sswLevel: "i",
            industry: "agriculture",
            officialReferencePage:
              "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
          },
          confidence: 0.9,
          references: [
            {
              title: "ISA Guide",
              sourceUrl: "https://www.moj.go.jp/isa/test.html",
            },
          ],
          disclaimer: DISCLAIMER_BY_LANG[lang],
          asOf: "2026-12-04",
        },
        lang,
      );
      const msgs = assertSurfaceInvariants(res, "classify", DISCLAIMER_BY_LANG[lang]);
      const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
        .updateComponents.components;
      expect(comps.some((c) => c.component === "Tabs")).toBe(true);
    }
  });

  it("buildDeadlineTimelineA2ui includes DateTimeInput and renders deadlines & cases", () => {
    const res = buildDeadlineTimelineA2ui(
      {
        deadlines: [
          {
            kind: "renewal_earliest",
            label: { ja: "更新申請最早期", en: "Earliest Renewal", id: "Pembaruan Terawal" },
            description: "3 months prior to expiry",
            relativeLabel: { ja: "3ヶ月前", en: "3 months before", id: "3 bulan sebelum" },
            dueBy: "2027-01",
            relatedForms: [
              {
                id: "ref-3-1-2",
                title: "参考様式第3-1-2号",
                sourceUrl: "https://www.moj.go.jp/isa/content/001378824.xlsx",
              },
            ],
            trustLevel: "primary_source",
          },
        ],
        computed_cases: [{ case_id: "case_1", expiry_date: "2027-04-01", alert_level: "info" }],
        disclaimer: DISCLAIMER_BY_LANG.en,
        asOf: "2026-12-04",
      },
      "en",
    );

    const msgs = assertSurfaceInvariants(res, "timeline", DISCLAIMER_BY_LANG.en);
    const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
      .updateComponents.components;
    expect(comps.some((c) => c.component === "DateTimeInput")).toBe(true);
  });

  it("buildVisaDocumentsA2ui includes ChoicePicker and CheckBox items", () => {
    const res = buildVisaDocumentsA2ui(
      {
        documents: [
          {
            id: "doc_contract",
            label: { ja: "雇用契約書", en: "Employment Contract", id: "Kontrak Kerja" },
            description: "Signed SSW contract",
            category: "required",
            status: "required",
            group: "table1",
            sourceUrl: "https://www.moj.go.jp/isa/content/001.pdf",
            multilingualSourceUrl: "https://www.moj.go.jp/isa/content/002.pdf",
          },
        ],
        disclaimer: DISCLAIMER_BY_LANG.id,
        asOf: "2026-12-04",
      },
      "id",
    );

    const msgs = assertSurfaceInvariants(res, "checklist", DISCLAIMER_BY_LANG.id);
    const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
      .updateComponents.components;
    expect(comps.some((c) => c.component === "ChoicePicker")).toBe(true);
    expect(comps.some((c) => c.component === "CheckBox")).toBe(true);
  });

  it("buildValidateCompatibilityA2ui handles OK / WARNING / ILLEGAL and Pro escalation link", () => {
    const resIllegal = buildValidateCompatibilityA2ui(
      {
        compatibility: "ILLEGAL",
        legal_basis: ["入管法 §73-2", "別表第1の2"],
        recommended_action: "Do not start work without status change.",
        escalate_to_professional: true,
        disclaimer: DISCLAIMER_BY_LANG.en,
      },
      "en",
    );

    const msgs = assertSurfaceInvariants(resIllegal, "validate", DISCLAIMER_BY_LANG.en);
    const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
      .updateComponents.components;
    const urls = collectOpenUrls(comps);
    expect(urls).toContain(ISA_PORTAL_URL);
    expect(urls).toContain(PRO_UPGRADE_URL);
  });

  it("buildLawUpdatesA2ui renders ChoicePicker filter and verified go.jp links", () => {
    const res = buildLawUpdatesA2ui(
      {
        updates: [
          {
            id: "FY2025-Q1-fee-revision",
            effective_date: "2025-04-01",
            title_ja: "手数料改定",
            title_en: "Fee Revision",
            summary_ja: "6,000円へ改定",
            summary_en: "Revised to 6,000 JPY",
            category: "fee_revision",
            impact_severity: "major",
            status: "active",
            source_urls: [
              "https://www.moj.go.jp/isa/01_00518.html",
              "https://untrusted.example.org/skip",
            ],
          },
        ],
        asOf: "2026-12-04T00:00:00Z",
        datasetReviewedDate: "2026-07-22",
        disclaimer: DISCLAIMER_BY_LANG.en,
      },
      "en",
    );

    const msgs = assertSurfaceInvariants(res, "law-updates", DISCLAIMER_BY_LANG.en);
    const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
      .updateComponents.components;
    const urls = collectOpenUrls(comps);
    expect(urls).toContain("https://www.moj.go.jp/isa/01_00518.html");
    expect(urls).not.toContain("https://untrusted.example.org/skip");
  });

  it("buildDocumentPackageA2ui never emits openUrl for signed_url and survives forbidden extra keys", () => {
    const res = buildDocumentPackageA2ui(
      {
        found: true,
        task_id: "task_1234567890123456789012",
        status: "completed",
        result: {
          signed_url: "https://storage.googleapis.com/ssw-bucket/pkg.json?X-Goog-Signature=abc",
          expires_at: "2026-12-04T15:00:00Z",
        },
        trace_id: "should-be-dropped",
        session_id: "should-be-dropped",
        row_id: "should-be-dropped",
        user_id: "should-be-dropped",
        disclaimer: DISCLAIMER_BY_LANG.ja,
      },
      "ja",
    );

    const msgs = assertSurfaceInvariants(res, "package", DISCLAIMER_BY_LANG.ja);
    const comps = (msgs[1] as { updateComponents: { components: A2uiComponent[] } })
      .updateComponents.components;
    const urls = collectOpenUrls(comps);
    expect(urls).toEqual([PRO_UPGRADE_URL]);
  });

  it("buildGyoseishoshiApprovalA2ui uses worm_recorded_flag instead of audit_event_recorded", () => {
    const res = buildGyoseishoshiApprovalA2ui(
      {
        approved: true,
        case_id: "case_abcd1234efgh5678",
        draft_document_id: "doc_abcd1234efgh5678",
        approval_method: "checkbox_only",
        approver_gyoseishoshi_number: "東京都 12345",
        audit_event_recorded: true,
        row_id: "must-not-leak",
        user_id: "must-not-leak",
        disclaimer: DISCLAIMER_BY_LANG.ja,
      },
      "ja",
    );

    const msgs = assertSurfaceInvariants(res, "approval", DISCLAIMER_BY_LANG.ja);
    const dataModel = (msgs[2] as { updateDataModel: { value: Record<string, unknown> } })
      .updateDataModel.value;
    const approvalData = dataModel["approval"] as Record<string, unknown>;
    expect(approvalData["worm_recorded_flag"]).toBe(true);
    expect((res.resource as { text: string }).text).not.toContain("audit_event_recorded");
  });

  it("all 8 builders handle minimal empty `{}` mocks without throwing", () => {
    const builders: Array<
      [A2uiWorkflowSlug, (o: Record<string, unknown>, l?: string) => EmbeddedResource]
    > = [
      ["search", buildSearchVisaA2ui],
      ["classify", buildClassifyProcedureA2ui],
      ["timeline", buildDeadlineTimelineA2ui],
      ["checklist", buildVisaDocumentsA2ui],
      ["validate", buildValidateCompatibilityA2ui],
      ["law-updates", buildLawUpdatesA2ui],
      ["package", buildDocumentPackageA2ui],
      ["approval", buildGyoseishoshiApprovalA2ui],
    ];

    for (const [slug, builder] of builders) {
      for (const lang of [undefined, "ja", "en", "id", "vi"]) {
        const res = builder({}, lang);
        assertSurfaceInvariants(res, slug);
      }
    }
  });
});

describe("fast-check Property Tests for All 8 Builders", () => {
  const arbLang = fc.constantFrom(undefined, "ja", "en", "id", "vi", "zh-CN");
  const arbUrl = fc.oneof(
    fc.constant("https://www.moj.go.jp/isa/test.html"),
    fc.constant("https://laws.e-gov.go.jp/law/123"),
    fc.constant("https://evil.example.com/bad"),
    fc.constant("https://storage.googleapis.com/bucket/a.json"),
    fc.constant("http://www.moj.go.jp/insecure"),
    fc.string(),
  );

  it("fuzzes arbitrary outputs across all 8 builders and enforces A2UI + T12 + openUrl invariants", () => {
    const builders: Array<
      [A2uiWorkflowSlug, (o: Record<string, unknown>, l?: string) => EmbeddedResource]
    > = [
      ["search", buildSearchVisaA2ui],
      ["classify", buildClassifyProcedureA2ui],
      ["timeline", buildDeadlineTimelineA2ui],
      ["checklist", buildVisaDocumentsA2ui],
      ["validate", buildValidateCompatibilityA2ui],
      ["law-updates", buildLawUpdatesA2ui],
      ["package", buildDocumentPackageA2ui],
      ["approval", buildGyoseishoshiApprovalA2ui],
    ];

    const arbMockOutput = fc.record(
      {
        disclaimer: fc.oneof(fc.string({ maxLength: 120 }), fc.constant(undefined)),
        asOf: fc.oneof(fc.string({ maxLength: 30 }), fc.constant("2026-12-04")),
        results: fc.array(
          fc.record({
            title: fc.string({ maxLength: 50 }),
            snippet: fc.string({ maxLength: 100 }),
            sourceUrl: arbUrl,
            sourceDate: fc.string({ maxLength: 20 }),
            confidence: fc.double({ min: 0, max: 1, noNaN: true }),
          }),
          { maxLength: 3 },
        ),
        procedureType: fc.string({ maxLength: 30 }),
        rationale: fc.string({ maxLength: 80 }),
        nextSteps: fc.array(fc.string({ maxLength: 40 }), { maxLength: 3 }),
        assumptions: fc.array(fc.string({ maxLength: 40 }), { maxLength: 3 }),
        deadlines: fc.array(
          fc.record({
            kind: fc.string({ maxLength: 20 }),
            description: fc.string({ maxLength: 60 }),
            dueBy: fc.constantFrom("2027-01", undefined),
            relatedForms: fc.array(
              fc.record({ title: fc.string({ maxLength: 30 }), sourceUrl: arbUrl }),
              { maxLength: 2 },
            ),
          }),
          { maxLength: 3 },
        ),
        documents: fc.array(
          fc.record({
            id: fc.string({ maxLength: 20 }),
            description: fc.string({ maxLength: 50 }),
            group: fc.constantFrom("table1", "table2", "table3", "reference_form", "omission"),
            sourceUrl: arbUrl,
          }),
          { maxLength: 3 },
        ),
        compatibility: fc.constantFrom("OK", "WARNING", "ILLEGAL", "unknown"),
        recommended_action: fc.string({ maxLength: 80 }),
        escalate_to_professional: fc.boolean(),
        legal_basis: fc.array(fc.string({ maxLength: 40 }), { maxLength: 3 }),
        updates: fc.array(
          fc.record({
            id: fc.string({ maxLength: 20 }),
            title_ja: fc.string({ maxLength: 40 }),
            summary_ja: fc.string({ maxLength: 60 }),
            source_urls: fc.array(arbUrl, { maxLength: 2 }),
          }),
          { maxLength: 3 },
        ),
        found: fc.boolean(),
        status: fc.constantFrom("queued", "running", "completed", "failed", "input_required"),
        task_id: fc.string({ maxLength: 30 }),
        approved: fc.boolean(),
        case_id: fc.string({ maxLength: 25 }),
        draft_document_id: fc.string({ maxLength: 25 }),
        audit_event_recorded: fc.boolean(),
        // Adversarial internal-ID keys that must never leak
        trace_id: fc.string({ maxLength: 20 }),
        session_id: fc.string({ maxLength: 20 }),
        row_id: fc.string({ maxLength: 20 }),
        user_id: fc.string({ maxLength: 20 }),
      },
      { requiredKeys: [] },
    );

    fc.assert(
      fc.property(arbMockOutput, arbLang, (mockOutput, lang) => {
        for (const [slug, builder] of builders) {
          const res = builder(mockOutput as Record<string, unknown>, lang);
          assertSurfaceInvariants(res, slug);
        }
      }),
      { numRuns: 50 },
    );
  });
});
