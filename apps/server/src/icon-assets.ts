import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Icon asset loader — serves the PNG files referenced by tool `_meta.icons`
 * and the Server Card `icons` field at `/.well-known/icon-192.png` and
 * `/.well-known/icon-512.png`.
 *
 * Resolution order (first hit wins), mirroring ui-assets.ts:
 * 1. ICON_ASSET_ROOT env var (Docker image override; defaults to the
 *    distroless image's ./assets copied next to dist/)
 * 2. Monorepo relative path from this module's on-disk location
 *    (dev / pnpm workspace layout)
 *
 * Cold start performs one disk read per icon; subsequent calls are served
 * from memory. No dynamic reload — when the icon changes, redeploy.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const cache = new Map<string, Buffer>();

export type IconAssetName = "icon-192.png" | "icon-512.png";

function resolveAssetPath(name: IconAssetName): string {
  const override = process.env["ICON_ASSET_ROOT"];
  if (override !== undefined && override.length > 0) {
    return resolve(override, name);
  }
  return resolve(__dirname, "..", "assets", name);
}

export async function loadIconAsset(name: IconAssetName): Promise<Buffer> {
  const cached = cache.get(name);
  if (cached !== undefined) {
    return cached;
  }
  const path = resolveAssetPath(name);
  const buffer = await readFile(path);
  cache.set(name, buffer);
  return buffer;
}
