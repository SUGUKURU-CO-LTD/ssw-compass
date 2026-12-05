import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setSearchClientForTesting,
  type SearchClientLike,
  type VertexSearchArgs,
  vertexSearch,
} from "../src/vertex.js";

/**
 * vertex.ts dispatcher tests — covers fixture default, explicit fixture mode,
 * real-mode env-missing throw, and real-mode mapping (including source
 * allowlist drop). See ADR-006 for the dispatch contract.
 */

const BASE_ARGS: VertexSearchArgs = {
  query: "tokutei_ginou_1 agriculture 2026-09",
  datastore: "visa_legal",
  confidenceThreshold: 0.7,
  sourceAllowlist: ["*.go.jp"],
};

const SSW_ENV_KEYS = [
  "SSW_VERTEX_MODE",
  "SSW_VERTEX_PROJECT",
  "SSW_VERTEX_LOCATION",
  "SSW_VERTEX_COLLECTION",
  "SSW_VERTEX_DATA_STORE_ID",
  "SSW_VERTEX_SERVING_CONFIG_ID",
  "SSW_VERTEX_DATASTORE_ROUTING",
] as const;

function clearVcjEnv(): void {
  for (const key of SSW_ENV_KEYS) {
    delete process.env[key];
  }
}

beforeEach(() => {
  clearVcjEnv();
  __setSearchClientForTesting(null);
});

afterEach(() => {
  clearVcjEnv();
  __setSearchClientForTesting(null);
});

describe("vertexSearch — fixture mode (default)", () => {
  it("returns 2 MOJ fixture chunks when SSW_VERTEX_MODE is unset", async () => {
    const result = await vertexSearch(BASE_ARGS);
    expect(result.chunks.length).toBe(2);
    expect(result.chunks[0]?.uri).toMatch(/^https:\/\/www\.moj\.go\.jp\/isa\//);
    expect(result.chunks.every((c) => c.confidence === 0.9)).toBe(true);
  });

  it("explicit SSW_VERTEX_MODE=fixture keeps the fixture behaviour", async () => {
    process.env["SSW_VERTEX_MODE"] = "fixture";
    const result = await vertexSearch(BASE_ARGS);
    expect(result.chunks.length).toBe(2);
  });
});

describe("vertexSearch — real mode", () => {
  it("throws a clear error listing the missing env vars", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    await expect(vertexSearch(BASE_ARGS)).rejects.toThrow(
      /SSW_VERTEX_MODE=real requires env vars:.*SSW_VERTEX_PROJECT.*SSW_VERTEX_LOCATION.*SSW_VERTEX_COLLECTION.*SSW_VERTEX_DATA_STORE_ID.*SSW_VERTEX_SERVING_CONFIG_ID/s,
    );
  });

  it("calls search() with the composed servingConfig path and returns mapped chunks", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(
        (project, location, collection, dataStore, servingConfig) =>
          `projects/${project}/locations/${location}/collections/${collection}/dataStores/${dataStore}/servingConfigs/${servingConfig}`,
      ),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "moj-test-1",
              derivedStructData: {
                fields: {
                  link: {
                    stringValue: "https://www.moj.go.jp/isa/applications/procedures/test-1.html",
                  },
                  title: { stringValue: "テスト文書 1" },
                  snippet: { stringValue: "一次情報のテスト抜粋。" },
                },
              },
              structData: { fields: { publishedAt: { stringValue: "2026-03-10" } } },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);

    expect(mockClient.projectLocationCollectionDataStoreServingConfigPath).toHaveBeenCalledWith(
      "ssw-test-proj",
      "asia-northeast1",
      "default_collection",
      "visa_legal",
      "default_serving_config",
    );
    expect(mockClient.search).toHaveBeenCalledTimes(1);
    const callArg = (mockClient.search as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    const callOpts = (mockClient.search as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    expect(callArg?.servingConfig).toBe(
      "projects/ssw-test-proj/locations/asia-northeast1/collections/default_collection/dataStores/visa_legal/servingConfigs/default_serving_config",
    );
    expect(callArg?.query).toBe(BASE_ARGS.query);
    expect(callOpts).toEqual({ autoPaginate: false });

    expect(result.chunks.length).toBe(1);
    const chunk = result.chunks[0];
    expect(chunk?.uri).toBe("https://www.moj.go.jp/isa/applications/procedures/test-1.html");
    expect(chunk?.title).toBe("テスト文書 1");
    expect(chunk?.docId).toBe("moj-test-1");
    expect(chunk?.publishedAt).toBe("2026-03-10");
    expect(chunk?.confidence).toBe(0.7);
  });

  it("drops results whose link falls outside the *.go.jp allowlist", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "good",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://www.moj.go.jp/isa/ok.html" },
                  title: { stringValue: "allowed" },
                },
              },
              structData: { fields: {} },
            },
          },
          {
            document: {
              id: "bad",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://example.com/not-allowed.html" },
                  title: { stringValue: "not allowed" },
                },
              },
              structData: { fields: {} },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);
    expect(result.chunks.length).toBe(1);
    expect(result.chunks[0]?.docId).toBe("good");
  });

  it("skips results whose document payload has no usable link field", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "no-link",
              derivedStructData: { fields: {} },
              structData: { fields: {} },
            },
          },
          {
            document: {
              id: "has-link",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://www.moj.go.jp/isa/ok2.html" },
                },
              },
              structData: { fields: {} },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);
    expect(result.chunks.length).toBe(1);
    expect(result.chunks[0]?.docId).toBe("has-link");
  });

  it("reranks field-specific operation guides above generic SSW documents", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "generic-ssw",
              derivedStructData: {
                fields: {
                  title: { stringValue: "特定技能制度の概要" },
                  snippet: { stringValue: "制度全体の説明。" },
                },
              },
              structData: {
                canonicalUrl: "https://www.moj.go.jp/isa/generic.html",
                publishedAt: "2026-01-01",
                ministry: "moj",
                tags: ["ssw_1"],
                dataStoreGroup: "visa_legal_core",
                sourceType: "overview",
              },
            },
          },
          {
            document: {
              id: "railway-guide",
              derivedStructData: {
                fields: {
                  title: { stringValue: "鉄道分野 特定技能1号 運用要領" },
                  snippet: { stringValue: "鉄道分野の受入れ基準。" },
                },
              },
              structData: {
                canonicalUrl: "https://www.mlit.go.jp/railway/ssw-guide.html",
                publishedAt: "2026-01-02",
                ministry: "mlit",
                tags: ["railway", "ssw_1"],
                dataStoreGroup: "visa_legal_core",
                sourceType: "operation_guide",
              },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch({
      ...BASE_ARGS,
      preferredMinistries: ["mlit", "moj"],
      preferredTags: ["railway", "ssw_1"],
      dataStoreGroup: "visa_legal_core",
    });

    expect(result.chunks.map((chunk) => chunk.docId)).toEqual(["railway-guide", "generic-ssw"]);
  });

  it("derives confidence from relevanceScore and enforces the 0.7 threshold", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const makeResult = (id: string, score: number) => ({
      relevanceScore: score,
      document: {
        id,
        derivedStructData: {
          fields: {
            link: { stringValue: `https://www.moj.go.jp/isa/${id}.html` },
            title: { stringValue: id },
          },
        },
        structData: { fields: {} },
      },
    });

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi
        .fn()
        .mockResolvedValue([
          [makeResult("below", 0.69), makeResult("at", 0.7), makeResult("above", 0.71)],
          {},
          {},
        ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);
    const docIds = result.chunks.map((c) => c.docId).sort();
    expect(docIds).toEqual(["above", "at"]);
    const at = result.chunks.find((c) => c.docId === "at");
    expect(at?.confidence).toBe(0.7);
  });

  it("falls back to the minimum accepted confidence when no score is present", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "no-score",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://www.moj.go.jp/isa/no-score.html" },
                  title: { stringValue: "no score" },
                },
              },
              structData: { fields: {} },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);
    expect(result.chunks.length).toBe(1);
    expect(result.chunks[0]?.confidence).toBe(0.7);
  });

  it("routes real-mode searches to the v2 data store group when configured", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(
        (project, location, collection, dataStore, servingConfig) =>
          `projects/${project}/locations/${location}/collections/${collection}/dataStores/${dataStore}/servingConfigs/${servingConfig}`,
      ),
      search: vi.fn().mockResolvedValue([[], {}, {}]),
    };
    __setSearchClientForTesting(mockClient);

    await vertexSearch({ ...BASE_ARGS, dataStoreGroup: "visa_legal_core" });

    expect(mockClient.projectLocationCollectionDataStoreServingConfigPath).toHaveBeenCalledWith(
      "ssw-test-proj",
      "asia-northeast1",
      "default_collection",
      "visa_legal_core_v2",
      "default_serving_config",
    );
  });

  it("drops explicitly non-primary source results", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "primary",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://www.moj.go.jp/isa/primary.html" },
                  title: { stringValue: "primary" },
                },
              },
              structData: { trustLevel: "primary_source" },
            },
          },
          {
            document: {
              id: "secondary",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://www.moj.go.jp/isa/secondary.html" },
                  title: { stringValue: "secondary" },
                },
              },
              structData: { trustLevel: "secondary_source" },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);
    expect(result.chunks.map((chunk) => chunk.docId)).toEqual(["primary"]);
  });

  it("derives confidence from modelScores when relevanceScore is absent", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            modelScores: { relevance: { values: [0.42] } },
            document: {
              id: "low-model-score",
              derivedStructData: {
                fields: {
                  link: { stringValue: "https://www.moj.go.jp/isa/low.html" },
                  title: { stringValue: "low" },
                },
              },
              structData: { fields: {} },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch(BASE_ARGS);
    // 0.42 < 0.7 → dropped by the quality gate.
    expect(result.chunks.length).toBe(0);
  });

  it("demotes operation guides for a different industry", async () => {
    process.env["SSW_VERTEX_MODE"] = "real";
    process.env["SSW_VERTEX_PROJECT"] = "ssw-test-proj";
    process.env["SSW_VERTEX_LOCATION"] = "asia-northeast1";
    process.env["SSW_VERTEX_COLLECTION"] = "default_collection";
    process.env["SSW_VERTEX_DATA_STORE_ID"] = "visa_legal";
    process.env["SSW_VERTEX_SERVING_CONFIG_ID"] = "default_serving_config";

    const mockClient: SearchClientLike = {
      projectLocationCollectionDataStoreServingConfigPath: vi.fn(() => "dummy-path"),
      search: vi.fn().mockResolvedValue([
        [
          {
            document: {
              id: "construction-guide",
              derivedStructData: {
                fields: {
                  title: { stringValue: "建設分野 特定技能1号 運用要領" },
                  snippet: { stringValue: "建設分野の基準。" },
                },
              },
              structData: {
                canonicalUrl: "https://www.moj.go.jp/isa/construction-guide.pdf",
                publishedAt: "2026-01-01",
                ministry: "moj",
                tags: ["construction", "ssw_1"],
                dataStoreGroup: "visa_legal_core",
                sourceType: "operation_guide",
              },
            },
          },
          {
            document: {
              id: "railway-overview",
              derivedStructData: {
                fields: {
                  title: { stringValue: "鉄道分野 特定技能制度の概要" },
                  snippet: { stringValue: "鉄道分野の概要。" },
                },
              },
              structData: {
                canonicalUrl: "https://www.mlit.go.jp/railway/ssw.html",
                publishedAt: "2026-01-02",
                ministry: "mlit",
                tags: ["railway", "ssw_1"],
                dataStoreGroup: "visa_legal_core",
                sourceType: "official_page",
              },
            },
          },
        ],
        {},
        {},
      ]),
    };
    __setSearchClientForTesting(mockClient);

    const result = await vertexSearch({
      ...BASE_ARGS,
      preferredMinistries: ["mlit", "moj"],
      preferredTags: ["railway", "ssw_1"],
      dataStoreGroup: "visa_legal_core",
    });

    expect(result.chunks.map((chunk) => chunk.docId)).toEqual([
      "railway-overview",
      "construction-guide",
    ]);
  });
});
