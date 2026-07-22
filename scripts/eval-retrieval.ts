import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { routeForIndustry } from "../apps/server/src/industry-routing.js";
import { buildQuery } from "../apps/server/src/tools/search-visa/schema.js";
import { vertexSearch } from "../apps/server/src/vertex.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_GOLDEN_PATH = resolve(__dirname, "../data/eval/golden-queries.jsonl");
const DEFAULT_REPORT_PATH = resolve(__dirname, "../data/eval/retrieval-eval-report.json");

const GoldenQuery = z
  .object({
    id: z.string().min(1),
    scenario: z.enum(["direct", "indirect", "negative"]),
    category: z.enum([
      "tokutei_ginou_1",
      "tokutei_ginou_2",
      "ginou_jisshu",
      "gijinkoku",
      "kazokutaizai",
      "other",
    ]),
    industry: z
      .enum([
        "agriculture",
        "fishery",
        "food_manufacturing",
        "food_service",
        "manufacturing",
        "industrial_products_manufacturing",
        "construction",
        "nursing_care",
        "building_cleaning",
        "linen_supply",
        "automobile_repair",
        "automobile_maintenance",
        "aviation",
        "lodging",
        "accommodation",
        "shipbuilding",
        "electronics",
        "automobile_transportation",
        "railway",
        "forestry",
        "wood_products",
        "other",
      ])
      .optional(),
    prompt: z.string().min(1),
    expectedTitleTerms: z.array(z.string().min(1)).min(1),
    expectedHosts: z.array(z.string().min(1)).min(1),
    mustNotTitleTerms: z.array(z.string().min(1)).default([]),
  })
  .strict();
type GoldenQuery = z.infer<typeof GoldenQuery>;

interface CaseResult {
  id: string;
  scenario: GoldenQuery["scenario"];
  count: number;
  topTitle: string | null;
  topUrl: string | null;
  top1TitleMatch: boolean;
  recallAt5TitleMatch: boolean;
  hostMatch: boolean;
  negativePass: boolean;
}

interface EvalReport {
  generatedAt: string;
  vertexMode: string;
  total: number;
  top1TitleAccuracy: number;
  recallAt5TitleAccuracy: number;
  hostAccuracy: number;
  negativePassRate: number;
  emptyResultCount: number;
  cases: CaseResult[];
}

function argValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function readGoldenQueries(path: string): Promise<GoldenQuery[]> {
  const raw = await readFile(path, "utf-8");
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line, index) => {
      const parsed = JSON.parse(line) as unknown;
      try {
        return GoldenQuery.parse(parsed);
      } catch (error) {
        throw new Error(`Invalid golden query at line ${index + 1}: ${(error as Error).message}`);
      }
    });
}

function includesAny(haystack: string, needles: readonly string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

function hostMatches(url: string | null, expectedHosts: readonly string[]): boolean {
  if (url === null) return false;
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  return expectedHosts.some((expected) => host === expected || host.endsWith(`.${expected}`));
}

async function evaluateCase(query: GoldenQuery): Promise<CaseResult> {
  const route = routeForIndustry(query.industry);
  const searchQuery = `${buildQuery({
    category: query.category,
    industry: query.industry,
    language: "ja",
  })} ${query.prompt}`;
  const result = await vertexSearch({
    query: searchQuery,
    datastore: "visa_legal",
    confidenceThreshold: 0.7,
    sourceAllowlist: route.sourceAllowlist,
    preferredMinistries: route.preferredMinistries,
    preferredTags: route.preferredTags,
    dataStoreGroup: route.dataStoreGroup,
    maxChunks: 5,
  });
  const titles = result.chunks.map((chunk) => chunk.title).join("\n");
  const top = result.chunks[0];
  const topTitle = top?.title ?? null;
  const topUrl = top?.uri ?? null;
  return {
    id: query.id,
    scenario: query.scenario,
    count: result.chunks.length,
    topTitle,
    topUrl,
    top1TitleMatch: topTitle === null ? false : includesAny(topTitle, query.expectedTitleTerms),
    recallAt5TitleMatch: includesAny(titles, query.expectedTitleTerms),
    hostMatch: hostMatches(topUrl, query.expectedHosts),
    negativePass: !includesAny(titles, query.mustNotTitleTerms),
  };
}

function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : Number((numerator / denominator).toFixed(4));
}

function buildReport(cases: CaseResult[]): EvalReport {
  const total = cases.length;
  return {
    generatedAt: new Date().toISOString(),
    vertexMode: process.env["SSW_VERTEX_MODE"] ?? "fixture",
    total,
    top1TitleAccuracy: ratio(cases.filter((entry) => entry.top1TitleMatch).length, total),
    recallAt5TitleAccuracy: ratio(cases.filter((entry) => entry.recallAt5TitleMatch).length, total),
    hostAccuracy: ratio(cases.filter((entry) => entry.hostMatch).length, total),
    negativePassRate: ratio(cases.filter((entry) => entry.negativePass).length, total),
    emptyResultCount: cases.filter((entry) => entry.count === 0).length,
    cases,
  };
}

function assertThresholds(report: EvalReport): void {
  const minRecall = Number(argValue("min-recall-at-5") ?? "0.8");
  const minHost = Number(argValue("min-host-accuracy") ?? "0.95");
  const failures: string[] = [];
  if (report.recallAt5TitleAccuracy < minRecall) {
    failures.push(`recall@5 ${report.recallAt5TitleAccuracy} < ${minRecall}`);
  }
  if (report.hostAccuracy < minHost) {
    failures.push(`hostAccuracy ${report.hostAccuracy} < ${minHost}`);
  }
  if (report.emptyResultCount > 0) {
    failures.push(`emptyResultCount ${report.emptyResultCount} > 0`);
  }
  if (failures.length > 0) {
    throw new Error(`retrieval eval failed: ${failures.join("; ")}`);
  }
}

const goldenPath = resolve(process.cwd(), argValue("golden") ?? DEFAULT_GOLDEN_PATH);
const reportPath = resolve(process.cwd(), argValue("report") ?? DEFAULT_REPORT_PATH);
const goldenQueries = await readGoldenQueries(goldenPath);
const cases: CaseResult[] = [];

for (const query of goldenQueries) {
  cases.push(await evaluateCase(query));
}

const report = buildReport(cases);
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf-8");

console.log(
  JSON.stringify(
    {
      reportPath,
      vertexMode: report.vertexMode,
      total: report.total,
      top1TitleAccuracy: report.top1TitleAccuracy,
      recallAt5TitleAccuracy: report.recallAt5TitleAccuracy,
      hostAccuracy: report.hostAccuracy,
      negativePassRate: report.negativePassRate,
      emptyResultCount: report.emptyResultCount,
    },
    null,
    2,
  ),
);

if (hasFlag("strict")) {
  assertThresholds(report);
}
