import { readFileSync } from "node:fs";
import { SearchServiceClient } from "@google-cloud/discoveryengine";
import { resolveDataFilePath } from "./data-paths.js";

/**
 * Vertex AI Search client — Sprint 2 Batch 4.
 *
 * Two modes dispatched by the `SSW_VERTEX_MODE` env var:
 * - "fixture" (default): returns hardcoded primary_source entries from
 *   moj.go.jp/isa so the tool pipeline is fully testable without GCP
 *   credentials. Used on localhost and in CI.
 * - "real": calls Vertex AI Search (`@google-cloud/discoveryengine`
 *   SearchServiceClient) against the configured data store. Required
 *   env: SSW_VERTEX_PROJECT / SSW_VERTEX_LOCATION / SSW_VERTEX_COLLECTION
 *   / SSW_VERTEX_DATA_STORE_ID / SSW_VERTEX_SERVING_CONFIG_ID. Missing
 *   any one throws immediately (silent fallback to fixture is rejected
 *   for auditability).
 *
 * Confidence scoring:
 * - fixture mode keeps the curated 0.9 values (primary_source samples).
 * - real mode derives confidence from the Vertex result via
 *   `extractConfidence()` — preferring the normalized `relevanceScore`,
 *   then `modelScores`, and only falling back to the minimum accepted
 *   relevance band when neither is present. Unscored results must not look
 *   stronger than scored primary-source results.
 *   `realSearch` then enforces `args.confidenceThreshold` (>= 0.7 at the
 *   handler sites), dropping low-relevance results before ranking. This
 *   makes the "primary_source AND confidence >= 0.7" contract meaningful
 *   end-to-end (see 00-global-context.mdc §4).
 *
 * The `VertexSearchArgs` / `VertexSearchResult` / `GroundedChunk` contract
 * is frozen — handler sites (search-visa, classify-procedure,
 * get-deadline-timeline) do not change when the dispatcher flips to real.
 *
 * See ADR-006 for the full rationale.
 */

export interface VertexSearchArgs {
  query: string;
  datastore: string;
  confidenceThreshold: number;
  sourceAllowlist: readonly string[];
  preferredMinistries?: readonly string[];
  preferredTags?: readonly string[];
  dataStoreGroup?: string;
  maxChunks?: number;
}

export interface GroundedChunk {
  title: string;
  snippet: string;
  uri: string;
  confidence: number;
  publishedAt: string;
  docId: string;
  canonicalUrl?: string;
  ministry?: string;
  tags?: readonly string[];
  dataStoreGroup?: string;
  sourceType?: string;
  trustLevel?: string;
}

export interface VertexSearchResult {
  chunks: GroundedChunk[];
}

type VertexMode = "fixture" | "real";

const INDUSTRY_TITLE_TERMS_BY_TAG: Readonly<Record<string, readonly string[]>> = {
  agriculture: ["農業"],
  fishery: ["漁業"],
  food_manufacturing: ["飲食料品製造業"],
  food_service: ["外食業"],
  manufacturing: ["工業製品製造業", "素形材", "産業機械", "電気・電子情報関連"],
  industrial_products_manufacturing: ["工業製品製造業", "素形材", "産業機械", "電気・電子情報関連"],
  electronics: ["工業製品製造業", "電気・電子情報関連", "電子電気"],
  construction: ["建設"],
  nursing_care: ["介護"],
  building_cleaning: ["ビルクリーニング"],
  linen_supply: ["リネンサプライ"],
  automobile_repair: ["自動車整備"],
  automobile_maintenance: ["自動車整備"],
  aviation: ["航空"],
  lodging: ["宿泊"],
  accommodation: ["宿泊"],
  shipbuilding: ["造船", "舶用工業"],
  automobile_transportation: ["自動車運送業"],
  railway: ["鉄道"],
  logistics_warehouse: ["物流倉庫"],
  forestry: ["林業"],
  wood_products: ["木材産業"],
};

const BROAD_ROUTING_TAGS = new Set(["ssw_1", "procedure"]);
const FIELD_SPECIFIC_SOURCE_TYPES = new Set(["operation_guide", "operation_policy"]);
const INDUSTRY_SPECIFIC_TAGS = new Set(
  Object.keys(INDUSTRY_TITLE_TERMS_BY_TAG).filter((tag) => !BROAD_ROUTING_TAGS.has(tag)),
);

const FIXTURE_CHUNKS: readonly GroundedChunk[] = [
  {
    title: "特定の分野に係る要領別冊（リネンサプライ分野）",
    snippet:
      "リネンサプライ分野は特定技能1号の対象分野です。受入れ機関の要件、従事できる業務、" +
      "協議会加入その他の分野固有基準は、出入国在留管理庁の運用要領別冊で確認します。",
    uri: "https://www.moj.go.jp/isa/content/001465359.pdf",
    confidence: 0.9,
    publishedAt: "2026-06-01",
    docId: "moj-isa-ssw-linen-supply-guide-2026-06",
    tags: ["ssw_1", "linen_supply", "guide_appendix"],
  },
  {
    title: "特定技能1号 — 在留資格変更許可申請の手引き",
    snippet:
      "特定技能1号への在留資格変更を希望する場合、所属機関との雇用契約、" +
      "技能試験・日本語試験の合格証、支援計画書等の添付が必要です。" +
      "処理期間の目安は標準で1〜3ヶ月です。",
    uri: "https://www.moj.go.jp/isa/applications/ssw/nyuukokukanri07_00201.html",
    confidence: 0.9,
    publishedAt: "2026-01-15",
    docId: "moj-isa-tg1-henkou-tebiki-2026-01",
  },
  {
    title: "特定の分野に係る要領別冊（物流倉庫分野）",
    snippet:
      "物流倉庫分野は特定技能1号の対象分野として2026年10月1日より受入れが開始されました。" +
      "営業倉庫・物流センター等における荷役・検品・仕分け等の業務区分、分野参考様式第20-1号・第20-2号、" +
      "協議会加入要件は出入国在留管理庁・国土交通省の運用要領別冊で確認します。",
    uri: "https://www.moj.go.jp/isa/content/001470697.pdf",
    confidence: 0.9,
    publishedAt: "2026-09-18",
    docId: "moj-isa-ssw-logistics-warehouse-guide-2026-09",
    tags: ["ssw_1", "logistics_warehouse", "guide_appendix"],
  },
  {
    title: "特定技能制度の対象分野と必要書類",
    snippet:
      "特定技能1号の申請様式が公開されている対象分野は現在18分野（介護・ビルクリーニング・リネンサプライ・" +
      "工業製品製造業・建設・造船舶用工業・自動車整備・航空・宿泊・自動車運送業・鉄道・物流倉庫・農業・漁業・" +
      "飲食料品製造業・外食業・林業・木材産業）。資源循環は追加決定済みで受入れ開始準備中です。" +
      "農業分野では農林水産省所管の運用要領を参照してください。",
    uri: "https://www.moj.go.jp/isa/applications/ssw/index.html",
    confidence: 0.9,
    publishedAt: "2026-10-09",
    docId: "moj-isa-ssw-overview-2026-10",
  },
];

function resolveMode(): VertexMode {
  const raw = process.env["SSW_VERTEX_MODE"];
  return raw === "real" ? "real" : "fixture";
}

interface RealSearchConfig {
  project: string;
  location: string;
  collection: string;
  dataStore: string;
  servingConfig: string;
}

type DatastoreRoutingGroup = {
  dataStoreId: string;
  oldDataStoreId?: string | null;
};

type DatastoreRoutingFile = {
  groups: Record<string, DatastoreRoutingGroup>;
};

let datastoreRoutingCache: DatastoreRoutingFile | null | undefined;

function readDatastoreRouting(): DatastoreRoutingFile | null {
  if (datastoreRoutingCache !== undefined) return datastoreRoutingCache;
  try {
    const path = resolveDataFilePath("datastore-routing.json");
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
    if (typeof parsed === "object" && parsed !== null) {
      const groups = (parsed as Record<string, unknown>)["groups"];
      if (typeof groups === "object" && groups !== null) {
        datastoreRoutingCache = { groups: groups as Record<string, DatastoreRoutingGroup> };
        return datastoreRoutingCache;
      }
    }
  } catch {}
  datastoreRoutingCache = null;
  return null;
}

function resolveDataStoreId(args: VertexSearchArgs, config: RealSearchConfig): string {
  if (process.env["SSW_VERTEX_DATASTORE_ROUTING"] === "legacy") {
    return args.datastore || config.dataStore;
  }
  const routing = readDatastoreRouting();
  const byGroup =
    args.dataStoreGroup === undefined || routing === null
      ? undefined
      : routing.groups[args.dataStoreGroup];
  if (byGroup?.dataStoreId !== undefined && byGroup.dataStoreId.length > 0) {
    return byGroup.dataStoreId;
  }
  return args.datastore || config.dataStore;
}

function resolveRealConfig(): RealSearchConfig {
  const project = process.env["SSW_VERTEX_PROJECT"];
  const location = process.env["SSW_VERTEX_LOCATION"];
  const collection = process.env["SSW_VERTEX_COLLECTION"];
  const dataStore = process.env["SSW_VERTEX_DATA_STORE_ID"];
  const servingConfig = process.env["SSW_VERTEX_SERVING_CONFIG_ID"];
  const missing: string[] = [];
  if (project === undefined || project.length === 0) missing.push("SSW_VERTEX_PROJECT");
  if (location === undefined || location.length === 0) missing.push("SSW_VERTEX_LOCATION");
  if (collection === undefined || collection.length === 0) missing.push("SSW_VERTEX_COLLECTION");
  if (dataStore === undefined || dataStore.length === 0) missing.push("SSW_VERTEX_DATA_STORE_ID");
  if (servingConfig === undefined || servingConfig.length === 0) {
    missing.push("SSW_VERTEX_SERVING_CONFIG_ID");
  }
  if (missing.length > 0) {
    throw new Error(
      `SSW_VERTEX_MODE=real requires env vars: ${missing.join(", ")}. ` +
        "Set them or switch back to SSW_VERTEX_MODE=fixture for local development.",
    );
  }
  return {
    project: project as string,
    location: location as string,
    collection: collection as string,
    dataStore: dataStore as string,
    servingConfig: servingConfig as string,
  };
}

async function fixtureSearch(args: VertexSearchArgs): Promise<VertexSearchResult> {
  const requestedIndustryTags = new Set(
    (args.preferredTags ?? []).filter((tag) => INDUSTRY_SPECIFIC_TAGS.has(tag)),
  );
  const chunks = FIXTURE_CHUNKS.filter((chunk) => {
    if (chunk.confidence < args.confidenceThreshold) return false;
    const chunkIndustryTags = (chunk.tags ?? []).filter((tag) => INDUSTRY_SPECIFIC_TAGS.has(tag));
    return (
      chunkIndustryTags.length === 0 ||
      chunkIndustryTags.some((tag) => requestedIndustryTags.has(tag))
    );
  });
  return { chunks };
}

/**
 * Extract a nested `stringValue` from a protobuf Struct-shaped object.
 * Returns undefined when any hop is missing or not a string value.
 *
 * Protobuf JSON shape: { fields: { [key]: { stringValue | numberValue | ... } } }
 */
function getStringField(
  struct: { fields?: { [k: string]: unknown } | null | undefined } | null | undefined,
  key: string,
): string | undefined {
  const direct = (struct as unknown as Record<string, unknown> | null | undefined)?.[key];
  if (typeof direct === "string") return direct;
  const rawFields = (struct as unknown as { fields?: unknown } | null | undefined)?.fields;
  const fields =
    rawFields instanceof Map
      ? Object.fromEntries(rawFields.entries())
      : (rawFields as { [k: string]: unknown } | null | undefined);
  if (fields === undefined || fields === null) return undefined;
  const value = fields[key];
  if (typeof value === "string") return value;
  if (value === undefined || value === null || typeof value !== "object") return undefined;
  const maybeString = (value as { stringValue?: unknown }).stringValue;
  if (typeof maybeString === "string") return maybeString;
  const maybeSnakeString = (value as { string_value?: unknown }).string_value;
  return typeof maybeSnakeString === "string" ? maybeSnakeString : undefined;
}

function getStringListField(
  struct: { fields?: { [k: string]: unknown } | null | undefined } | null | undefined,
  key: string,
): string[] {
  const direct = (struct as unknown as Record<string, unknown> | null | undefined)?.[key];
  if (Array.isArray(direct)) {
    return direct.filter((item): item is string => typeof item === "string");
  }
  const rawFields = (struct as unknown as { fields?: unknown } | null | undefined)?.fields;
  const fields =
    rawFields instanceof Map
      ? Object.fromEntries(rawFields.entries())
      : (rawFields as { [k: string]: unknown } | null | undefined);
  if (fields === undefined || fields === null) return [];
  const value = fields[key];
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  if (value === undefined || value === null || typeof value !== "object") return [];
  const list = (value as { listValue?: { values?: unknown[] } }).listValue?.values;
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (typeof item === "string") return item;
      if (item === null || typeof item !== "object") return undefined;
      const stringValue = (item as { stringValue?: unknown }).stringValue;
      if (typeof stringValue === "string") return stringValue;
      const snakeStringValue = (item as { string_value?: unknown }).string_value;
      return typeof snakeStringValue === "string" ? snakeStringValue : undefined;
    })
    .filter((item): item is string => typeof item === "string");
}

function isAllowedUri(uri: string, sourceAllowlist: readonly string[]): boolean {
  if (sourceAllowlist.length === 0) return true;
  let host: string;
  try {
    host = new URL(uri).hostname;
  } catch {
    return false;
  }
  return sourceAllowlist.some((pattern) => matchHostPattern(host, pattern));
}

function matchHostPattern(host: string, pattern: string): boolean {
  if (pattern.startsWith("*.")) {
    const suffix = pattern.slice(1);
    return host.endsWith(suffix) || host === suffix.slice(1);
  }
  return host === pattern;
}

type SearchResultDoc = {
  id?: string | null;
  derivedStructData?: { fields?: { [k: string]: unknown } | null } | null;
  structData?: { fields?: { [k: string]: unknown } | null } | null;
};
type SearchResult = {
  document?: SearchResultDoc | null;
  // Vertex AI Search が返す正規化済み関連度スコア (0..1)。serving config で
  // relevance score が有効な場合に提供される。
  // Normalized relevance score (0..1) returned when enabled on the serving config.
  // Skor relevansi ternormalisasi (0..1) bila diaktifkan pada serving config.
  relevanceScore?: number | null;
  relevance_score?: number | null;
  // Google が提供する追加スコア群: map<string, DoubleList>。
  modelScores?: { [k: string]: unknown } | null;
  model_scores?: { [k: string]: unknown } | null;
};

// スコアが一切取得できない実モード結果に与える下限値。
// 公式ソースの候補は消さないが、採点済み結果より強く見せない。
// Minimum fallback for real-mode results that expose no score; official-source
// candidates stay visible, but never outrank genuinely scored results.
// Nilai batas bawah untuk hasil mode-real tanpa skor; kandidat resmi tetap
// terlihat, tetapi tidak mengungguli hasil yang benar-benar memiliki skor.
const UNSCORED_REAL_CONFIDENCE = 0.7;

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function extractModelScore(modelScores: unknown): number | undefined {
  if (modelScores === null || modelScores === undefined) return undefined;
  const entries =
    modelScores instanceof Map
      ? Array.from(modelScores.values())
      : typeof modelScores === "object"
        ? Object.values(modelScores as Record<string, unknown>)
        : [];
  for (const entry of entries) {
    if (typeof entry === "number" && Number.isFinite(entry)) return entry;
    const values = (entry as { values?: unknown } | null | undefined)?.values;
    if (Array.isArray(values)) {
      const first = values.find((v) => typeof v === "number" && Number.isFinite(v));
      if (typeof first === "number") return first;
    }
  }
  return undefined;
}

/**
 * Vertex AI Search 結果から信頼度 (0..1) を導出する。
 * Derives a confidence score (0..1) from a Vertex AI Search result.
 * Menurunkan skor kepercayaan (0..1) dari hasil Vertex AI Search.
 *
 * 優先順位: relevanceScore → modelScores → 未採点下限値。
 */
function extractConfidence(result: SearchResult): number {
  const direct = result.relevanceScore ?? result.relevance_score;
  if (typeof direct === "number" && Number.isFinite(direct)) return clamp01(direct);
  const fromModel = extractModelScore(result.modelScores ?? result.model_scores);
  if (fromModel !== undefined) return clamp01(fromModel);
  return UNSCORED_REAL_CONFIDENCE;
}

function discoveryEngineApiEndpoint(location: string): string {
  return location === "global"
    ? "discoveryengine.googleapis.com"
    : `${location}-discoveryengine.googleapis.com`;
}

function resultToChunk(result: SearchResult): GroundedChunk | null {
  const doc = result.document;
  if (doc === undefined || doc === null) return null;
  const derived = doc.derivedStructData ?? undefined;
  const struct = doc.structData ?? undefined;

  const link =
    getStringField(struct, "canonicalUrl") ??
    getStringField(struct, "url") ??
    getStringField(struct, "uri") ??
    // GCS-backed Agent Search imports expose derivedStructData.link as the
    // gs:// object URI. Use it only as a last resort; user-facing source URLs
    // and host allowlisting must prefer official canonical URLs from structData.
    getStringField(derived, "link");
  if (link === undefined) return null;

  const title = getStringField(derived, "title") ?? getStringField(struct, "title") ?? "(no title)";
  const snippet = getStringField(derived, "snippet") ?? getStringField(struct, "snippet") ?? "";
  const publishedAt = getStringField(struct, "publishedAt") ?? "unknown";
  const docId = doc.id ?? "unknown";
  const canonicalUrl = getStringField(struct, "canonicalUrl");
  const ministry = getStringField(struct, "ministry");
  const tags = getStringListField(struct, "tags");
  const dataStoreGroup = getStringField(struct, "dataStoreGroup");
  const sourceType = getStringField(struct, "sourceType");
  const trustLevel = getStringField(struct, "trustLevel");

  return {
    title,
    snippet,
    uri: link,
    // Vertex の relevanceScore / modelScores から信頼度を導出する。
    // スコアが無い場合のみ未採点下限値を使う。
    // Derived from Vertex relevance/model scores; minimum fallback only when absent.
    // Diturunkan dari skor relevansi/model Vertex; fallback minimum hanya bila tidak ada.
    confidence: extractConfidence(result),
    publishedAt,
    docId,
    ...(canonicalUrl !== undefined ? { canonicalUrl } : {}),
    ...(ministry !== undefined ? { ministry } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(dataStoreGroup !== undefined ? { dataStoreGroup } : {}),
    ...(sourceType !== undefined ? { sourceType } : {}),
    ...(trustLevel !== undefined ? { trustLevel } : {}),
  };
}

function isPrimarySource(chunk: GroundedChunk): boolean {
  return chunk.trustLevel === undefined || chunk.trustLevel === "primary_source";
}

function routingScore(chunk: GroundedChunk, args: VertexSearchArgs): number {
  let score = 0;
  if (hasPreferredTitleTerm(chunk.title, args.preferredTags ?? [])) score += 100;
  if (hasConflictingTitleTerm(chunk.title, args.preferredTags ?? [])) score -= 80;
  if (args.preferredMinistries?.includes(chunk.ministry ?? "") === true) score += 50;
  if (args.dataStoreGroup !== undefined && chunk.dataStoreGroup === args.dataStoreGroup)
    score += 15;
  const tags = chunk.tags ?? [];
  for (const tag of args.preferredTags ?? []) {
    if (!tags.includes(tag)) continue;
    score += BROAD_ROUTING_TAGS.has(tag) ? 10 : 50;
  }
  if (hasConflictingIndustryTag(tags, args.preferredTags ?? [])) score -= 80;
  if (FIELD_SPECIFIC_SOURCE_TYPES.has(chunk.sourceType ?? "")) score += 30;
  if (chunk.confidence >= args.confidenceThreshold) score += chunk.confidence;
  return score;
}

function hasPreferredTitleTerm(title: string, preferredTags: readonly string[]): boolean {
  for (const tag of preferredTags) {
    if (BROAD_ROUTING_TAGS.has(tag)) continue;
    const terms = INDUSTRY_TITLE_TERMS_BY_TAG[tag];
    if (terms?.some((term) => title.includes(term)) === true) return true;
  }
  return false;
}

function hasConflictingTitleTerm(title: string, preferredTags: readonly string[]): boolean {
  const preferred = new Set(preferredTags.filter((tag) => !BROAD_ROUTING_TAGS.has(tag)));
  if (preferred.size === 0) return false;
  for (const [tag, terms] of Object.entries(INDUSTRY_TITLE_TERMS_BY_TAG)) {
    if (preferred.has(tag)) continue;
    if (terms.some((term) => title.includes(term))) return true;
  }
  return false;
}

function hasConflictingIndustryTag(
  tags: readonly string[],
  preferredTags: readonly string[],
): boolean {
  const preferred = new Set(preferredTags.filter((tag) => !BROAD_ROUTING_TAGS.has(tag)));
  if (preferred.size === 0) return false;
  return tags.some((tag) => INDUSTRY_SPECIFIC_TAGS.has(tag) && !preferred.has(tag));
}

/**
 * Minimal structural contract of the bits of SearchServiceClient we call.
 * Exposed so tests can inject a typed mock via __setSearchClientForTesting
 * without pulling in the full proto shape.
 */
export interface SearchClientLike {
  projectLocationCollectionDataStoreServingConfigPath(
    project: string,
    location: string,
    collection: string,
    dataStore: string,
    servingConfig: string,
  ): string;
  search(
    request: {
      servingConfig: string;
      query: string;
      pageSize?: number;
    },
    options?: {
      autoPaginate?: boolean;
    },
  ): Promise<[readonly SearchResult[], unknown, unknown]>;
}

let _client: SearchClientLike | null = null;

function getSearchClient(): SearchClientLike {
  if (_client !== null) return _client;
  const location = process.env["SSW_VERTEX_LOCATION"] ?? "global";
  _client = new SearchServiceClient({
    apiEndpoint: discoveryEngineApiEndpoint(location),
  }) as unknown as SearchClientLike;
  return _client;
}

/**
 * Testing seam — allows vitest to inject a mocked SearchServiceClient
 * (or `null` to clear between tests). Production code paths never call this.
 */
export function __setSearchClientForTesting(client: SearchClientLike | null): void {
  _client = client;
}

async function realSearch(
  args: VertexSearchArgs,
  client: SearchClientLike,
  config: RealSearchConfig,
): Promise<VertexSearchResult> {
  const dataStoreId = resolveDataStoreId(args, config);
  const servingConfigPath = client.projectLocationCollectionDataStoreServingConfigPath(
    config.project,
    config.location,
    config.collection,
    dataStoreId,
    config.servingConfig,
  );
  const [results] = await client.search(
    {
      servingConfig: servingConfigPath,
      query: args.query,
      pageSize: 10,
    },
    { autoPaginate: false },
  );
  const chunks: GroundedChunk[] = [];
  for (const r of results) {
    const chunk = resultToChunk(r);
    if (chunk === null) continue;
    if (!isAllowedUri(chunk.uri, args.sourceAllowlist)) continue;
    if (!isPrimarySource(chunk)) continue;
    // 公式情報の品質ゲート: confidenceThreshold (>= 0.7) 未満の低関連結果を除外する。
    // Quality gate: drop low-relevance results below confidenceThreshold (>= 0.7).
    // Gerbang kualitas: buang hasil relevansi rendah di bawah confidenceThreshold.
    if (chunk.confidence < args.confidenceThreshold) continue;
    chunks.push(chunk);
  }
  chunks.sort((a, b) => routingScore(b, args) - routingScore(a, args));
  return { chunks: chunks.slice(0, args.maxChunks ?? 10) };
}

export async function vertexSearch(args: VertexSearchArgs): Promise<VertexSearchResult> {
  const mode = resolveMode();
  if (mode === "fixture") {
    return fixtureSearch(args);
  }
  const config = resolveRealConfig();
  const client = getSearchClient();
  return realSearch(args, client, config);
}
