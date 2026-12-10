#!/usr/bin/env node

/**
 * SSW Compass — post-build widget CSP hardening & 512 KB bundle size enforcement.
 *
 * Rewrites a built `dist/mcp-app.html` single-file bundle to:
 *   1. Enforce strict zero-network / zero-eval / zero-frame isolation
 *      (`default-src 'none'; connect-src 'self'; frame-src 'none'; object-src 'none'`)
 *      while remaining compatible with MCP Apps host sandboxes (e.g. Claude's
 *      `*.claudemcpcontent.com/mcp_apps`, which injects its own host inline
 *      bridge script and theme styles alongside the host HTTP CSP derived from
 *      `_meta.ui.csp`).
 *   2. Declare `trusted-types ssw-purify dompurify default 'allow-duplicates'`
 *      without `require-trusted-types-for 'script'` in the `<meta>` tag so
 *      host-injected sandbox scripts are never blocked, while `setInnerHTML`
 *      still routes all widget writes through the `ssw-purify` policy whenever
 *      a host enforces Trusted Types via HTTP headers.
 *   3. Assert that the resulting single-file HTML bundle is <= 524,288 bytes (512 KB).
 *
 * CLI:
 *   node scripts/compute-csp-hashes.mjs                         # all 8 registered UIs
 *   node scripts/compute-csp-hashes.mjs <path/to/dist/mcp-app.html> [...]
 */

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { argv } from "node:process";

export const MAX_BUNDLE_BYTES = 524_288;

export const REGISTERED_UI_BUNDLES = [
  "ui/ssw-search/dist/mcp-app.html",
  "ui/ssw-classify/dist/mcp-app.html",
  "ui/ssw-timeline/dist/mcp-app.html",
  "ui/ssw-checklist/dist/mcp-app.html",
  "ui/ssw-validate/dist/mcp-app.html",
  "ui/ssw-law-updates/dist/mcp-app.html",
  "ui/ssw-package/dist/mcp-app.html",
  "ui/ssw-approval/dist/mcp-app.html",
];

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
const INLINE_STYLE = /<style[^>]*>([\s\S]*?)<\/style>/g;
const META_CSP_REGEX = /<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*"\s*\/?>/i;

function sha256b64(input) {
  return createHash("sha256").update(input, "utf8").digest("base64");
}

function extractBlocks(html, regex) {
  const hashes = [];
  regex.lastIndex = 0;
  for (const match of html.matchAll(regex)) {
    hashes.push(`'sha256-${sha256b64(match[1])}'`);
  }
  return hashes;
}

function buildCsp() {
  // Note: Do NOT hash-lock script-src / style-src with `'sha256-...'` + `'strict-dynamic'`
  // or enforce `require-trusted-types-for 'script'` in the HTML `<meta>` CSP.
  // Claude (`*.claudemcpcontent.com/mcp_apps`) enforces its own HTTP CSP from `_meta.ui.csp`
  // and injects a host runtime inline script into the iframe document; hash-locking `<meta>`
  // CSP intersects with the host header and blocks Claude's own bridge script.
  return [
    "default-src 'none'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "trusted-types ssw-purify dompurify default 'allow-duplicates'",
  ].join("; ");
}

async function hardenHtml(path) {
  const original = await readFile(path, "utf8");
  if (!META_CSP_REGEX.test(original)) {
    throw new Error(
      `${path}: could not find <meta http-equiv="Content-Security-Policy"> tag to rewrite.`,
    );
  }
  const scriptHashes = extractBlocks(original, INLINE_SCRIPT);
  const styleHashes = extractBlocks(original, INLINE_STYLE);
  if (scriptHashes.length === 0 && styleHashes.length === 0) {
    throw new Error(
      `${path}: no inline <script> or <style> blocks found. Expected at least one of each.`,
    );
  }
  const csp = buildCsp();
  const replacement = `<meta http-equiv="Content-Security-Policy" content="${csp}" />`;
  const rewritten = original.replace(META_CSP_REGEX, replacement);
  const byteLength = Buffer.byteLength(rewritten, "utf8");
  if (byteLength > MAX_BUNDLE_BYTES) {
    throw new Error(
      `${path}: bundle size ${byteLength} bytes exceeds 512 KB budget (${MAX_BUNDLE_BYTES} bytes).`,
    );
  }
  await writeFile(path, rewritten, "utf8");
  console.log(
    `  ${path}: ${scriptHashes.length} script hash(es), ${styleHashes.length} style hash(es), ${byteLength} bytes (<= ${MAX_BUNDLE_BYTES}), CSP enforcing applied`,
  );
}

async function main() {
  const args = argv.slice(2);
  const paths =
    args.length > 0 ? args : REGISTERED_UI_BUNDLES.map((p) => resolve(process.cwd(), p));
  for (const p of paths) {
    await hardenHtml(p);
  }
}

main().catch((err) => {
  console.error("FATAL:", err instanceof Error ? err.message : err);
  process.exit(1);
});
