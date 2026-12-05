import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Icon & marketing image asset loader — serves self-hosted PNGs at:
 * - `/.well-known/icon-192.png` and `/.well-known/icon-512.png`
 * - `/ogp.png` (1200×630 Open Graph / Twitter large card image)
 * - `/docs/screenshots/<id>.png` (6 MCP Apps UI showcase screenshots)
 *
 * Cold start performs one disk read per asset; subsequent calls are served
 * from memory. Strict allowlists prevent arbitrary path resolution.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const cache = new Map<string, Buffer>();

export type IconAssetName = "icon-192.png" | "icon-512.png" | "ogp.png";

export const SCREENSHOT_ASSET_NAMES = [
  "01-classifier.png",
  "02-documents-checklist.png",
  "03-search-summary.png",
  "04-deadline-timeline.png",
  "05-zairyu-warning.png",
  "06-law-updates.png",
] as const;

export type ScreenshotAssetName = (typeof SCREENSHOT_ASSET_NAMES)[number];

const SCREENSHOT_SET: ReadonlySet<string> = new Set<string>(SCREENSHOT_ASSET_NAMES);

export function isScreenshotAssetName(value: string): value is ScreenshotAssetName {
  return SCREENSHOT_SET.has(value);
}

function resolveAssetPath(name: IconAssetName): string {
  const override = process.env["ICON_ASSET_ROOT"];
  if (override !== undefined && override.length > 0) {
    return resolve(override, name);
  }
  return resolve(__dirname, "..", "assets", name);
}

function resolveScreenshotPath(name: ScreenshotAssetName): string {
  const override = process.env["SCREENSHOT_ASSET_ROOT"]?.trim();
  if (override !== undefined && override.length > 0) {
    return resolve(override, name);
  }
  const candidates = [
    // Docker runtime: /app/dist/*.js -> /app/docs/screenshots/<name>
    resolve(__dirname, "..", "docs", "screenshots", name),
    // Monorepo dev/test: apps/server/{src,dist}/*.ts|js -> <repo>/docs/screenshots/<name>
    resolve(__dirname, "..", "..", "..", "docs", "screenshots", name),
    // Process started from repo root
    resolve(process.cwd(), "docs", "screenshots", name),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0] ?? resolve(process.cwd(), "docs", "screenshots", name);
}

export async function loadIconAsset(name: IconAssetName): Promise<Buffer> {
  const key = `icon:${name}`;
  const cached = cache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const path = resolveAssetPath(name);
  const buffer = await readFile(path);
  cache.set(key, buffer);
  return buffer;
}

export async function loadScreenshotAsset(name: ScreenshotAssetName): Promise<Buffer> {
  const key = `shot:${name}`;
  const cached = cache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const path = resolveScreenshotPath(name);
  const buffer = await readFile(path);
  cache.set(key, buffer);
  return buffer;
}
