import { readFile } from "node:fs/promises";
import { resolveDataFilePath } from "../data-paths.js";

type SourceEntry = {
  id: string;
  title: string;
  url: string;
  tags?: string[];
  trustLevel?: string;
  status?: string;
};

type ProbeResult = {
  id: string;
  url: string;
  ok: boolean;
  status: number | null;
  reason?: string;
};

const FETCH_TIMEOUT_MS = Number(process.env["OPS_URL_HEALTH_TIMEOUT_MS"] ?? 15_000);
const USER_AGENT = "ssw-compass-ops-maintenance/1.0 (+https://mcp.ssw-compass.jp)";

async function readSourceIndex(): Promise<SourceEntry[]> {
  const raw = await readFile(resolveDataFilePath("source-index.jsonl"), "utf8");
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as SourceEntry);
}

async function probe(entry: SourceEntry): Promise<ProbeResult> {
  try {
    const response = await fetch(entry.url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { "User-Agent": USER_AGENT },
    });
    const ok = response.status >= 200 && response.status < 400;
    return {
      id: entry.id,
      url: entry.url,
      ok,
      status: response.status,
      ...(ok ? {} : { reason: `HTTP ${response.status}` }),
    };
  } catch (error) {
    return {
      id: entry.id,
      url: entry.url,
      ok: false,
      status: null,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

async function runUrlHealth(entries: readonly SourceEntry[]): Promise<ProbeResult[]> {
  const results: ProbeResult[] = [];
  for (const entry of entries) {
    results.push(await probe(entry));
  }
  return results;
}

function buildLawUpdateReviewCandidates(entries: readonly SourceEntry[]): SourceEntry[] {
  return entries.filter((entry) => entry.tags?.some((tag) => tag.includes("law_update")) === true);
}

async function main(): Promise<void> {
  const entries = await readSourceIndex();
  const probes = await runUrlHealth(entries);
  const failed = probes.filter((result) => !result.ok);
  const lawUpdateCandidates = buildLawUpdateReviewCandidates(entries);

  console.log(
    JSON.stringify({
      event: "ops_maintenance_completed",
      sourceEntryCount: entries.length,
      urlHealth: {
        ok: probes.length - failed.length,
        failed: failed.length,
        failedEntries: failed.slice(0, 25),
      },
      lawUpdatesReview: {
        candidateCount: lawUpdateCandidates.length,
        candidateIds: lawUpdateCandidates.map((entry) => entry.id).slice(0, 50),
      },
      nextActions:
        failed.length > 0
          ? ["Review failed URLs, replace with primary official sources, then run ingestion."]
          : ["No failed URL detected; review law-updates candidates before fixture changes."],
    }),
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

await main();
