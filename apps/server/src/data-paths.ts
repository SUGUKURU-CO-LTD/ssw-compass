import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));

/**
 * 実行形態（Docker `/app/dist`・モノレポ `apps/server/{src,dist}`・cwd 基準）を問わず
 * `data/<fileName>` の実在パスを解決する共通ヘルパー。
 * Resolves `data/<fileName>` across Docker runtime (`/app/dist`) and monorepo layouts.
 */
export function buildDataFileCandidates(
  moduleDir: string,
  cwd: string,
  fileName: string,
): readonly string[] {
  return [
    // Docker runtime: WORKDIR /app, server entry /app/dist/*.js, data copied to /app/data
    resolve(moduleDir, "..", "data", fileName),
    // Monorepo dev/test: apps/server/{src,dist}/*.ts|js -> <repo>/data
    resolve(moduleDir, "..", "..", "..", "data", fileName),
    // Process started at repo root or Docker /app
    resolve(cwd, "data", fileName),
    // Process started inside apps/server
    resolve(cwd, "..", "..", "data", fileName),
  ];
}

export function resolveDataFilePath(fileName: string, overrideEnvKey?: string): string {
  if (overrideEnvKey !== undefined) {
    const explicit = process.env[overrideEnvKey]?.trim();
    if (explicit !== undefined && explicit.length > 0) {
      return explicit;
    }
  }

  const dataRoot = process.env["SSW_DATA_ROOT"]?.trim();
  if (dataRoot !== undefined && dataRoot.length > 0) {
    return resolve(dataRoot, fileName);
  }

  const candidates = buildDataFileCandidates(MODULE_DIR, process.cwd(), fileName);
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0] ?? resolve(process.cwd(), "data", fileName);
}
