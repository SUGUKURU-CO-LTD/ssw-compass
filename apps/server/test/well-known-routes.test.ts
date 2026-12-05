/**
 * Claude ディレクトリ審査対応で追加した公開ルートの回帰テスト。
 * Regression tests for the public routes added for Claude directory review.
 * Tes regresi untuk rute publik yang ditambahkan untuk tinjauan direktori Claude.
 *
 * - /.well-known/icon-192.png, /.well-known/icon-512.png: tool `_meta.icons`
 *   と Server Card `icons` が参照する自己配信アイコン。
 * - /docs: 接続手順 + 動作例プロンプト (Directory 提出フォーム必須の公開ヘルプページ)。
 * - /terms: 利用規約ドラフト (Server Card `termsOfService` の参照先)。
 */

import { createHash } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCREENSHOT_ASSET_NAMES } from "../src/icon-assets.js";
import { createApp } from "../src/index.js";
import { buildServerCard } from "../src/server-card.js";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = createApp();
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s as Server));
  });
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe("self-hosted icon routes (/.well-known/icon-*.png)", () => {
  it("serves icon-192.png as image/png with a cache header", async () => {
    const res = await fetch(`${baseUrl}/.well-known/icon-192.png`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("public");
    const buffer = Buffer.from(await res.arrayBuffer());
    expect(buffer.length).toBeGreaterThan(0);
    // PNG magic bytes.
    expect(buffer.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });

  it("serves icon-512.png as image/png with a cache header", async () => {
    const res = await fetch(`${baseUrl}/.well-known/icon-512.png`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    const buffer = Buffer.from(await res.arrayBuffer());
    expect(buffer.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });

  it("serves /favicon.ico as image/png with a cache header", async () => {
    const res = await fetch(`${baseUrl}/favicon.ico`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("public");
    const buffer = Buffer.from(await res.arrayBuffer());
    expect(buffer.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });

  it("matches the URLs referenced by the Server Card icons field", async () => {
    const card = buildServerCard();
    expect(card.icons).toBeDefined();
    for (const icon of card.icons ?? []) {
      const res = await fetch(icon.src.replace("https://mcp.ssw-compass.jp", baseUrl));
      expect(res.status, icon.src).toBe(200);
    }
  });
});

describe("GET /docs (public documentation page)", () => {
  it("returns 200 HTML containing the connect instructions, 18 sectors, and hash-locked strict CSP", async () => {
    const res = await fetch(`${baseUrl}/docs`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");

    const html = await res.text();
    const styleMatch = /<style>([\s\S]*?)<\/style>/.exec(html);
    const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(html);
    expect(styleMatch?.[1]).toBeDefined();
    expect(scriptMatch?.[1]).toBeDefined();
    const expectedStyleHash = createHash("sha256")
      .update(styleMatch?.[1] ?? "", "utf8")
      .digest("base64");
    const expectedScriptHash = createHash("sha256")
      .update(scriptMatch?.[1] ?? "", "utf8")
      .digest("base64");
    expect(csp).toContain(`'sha256-${expectedStyleHash}'`);
    expect(csp).toContain(`'sha256-${expectedScriptHash}'`);

    expect(html).toContain("mcp.ssw-compass.jp/mcp");
    expect(html).toContain("agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass");
    expect(html).toContain('href="https://github.com/SUGUKURU-CO-LTD/ssw-compass"');
    expect(html).toContain("公開中（Apache-2.0）");
    expect(html).not.toContain("プライベート管理（公開準備中）");
    expect(html).toContain("info@sugu-kuru.co.jp");
    expect(html).toContain("classify_procedure");
    expect(html).toContain("logistics_warehouse");
    expect(html).toContain("33,000円");
    expect(html).toContain("27,000円");
    expect(html).not.toContain("6,000円");
    expect(html).toContain('id="theme-toggle"');
    expect(html).toContain('id="sector-filter"');
    expect(html).toContain("/privacy");
    expect(html).toContain("/terms");
    expect(html).toContain("https://claude.ai/settings/connectors");
    expect(html).toContain('property="og:image" content="https://mcp.ssw-compass.jp/ogp.png"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain("鹿児島県霧島市");
    expect(html).not.toContain("鹿児島県鹿児島市");
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"@type":"SoftwareApplication"');
    expect(html).toContain(
      'rel="alternate" type="text/markdown" href="https://mcp.ssw-compass.jp/llms.txt"',
    );
    expect(html).toContain(
      'rel="alternate" type="text/markdown" href="https://mcp.ssw-compass.jp/llms-full.txt"',
    );

    // Every <script ...> and <style> block must have a matching SHA-256 hash in CSP, and zero inline style=/on*= attributes
    const allScripts = [...html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/g)];
    expect(allScripts.length).toBeGreaterThanOrEqual(2);
    for (const match of allScripts) {
      const digest = createHash("sha256")
        .update(match[1] ?? "", "utf8")
        .digest("base64");
      expect(csp).toContain(`'sha256-${digest}'`);
    }
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/\sstyle\s*=/i);
  });

  it("serves /ogp.png (1200x630 PNG) and all 6 MCP Apps UI screenshots while rejecting unknown filenames", async () => {
    const ogpRes = await fetch(`${baseUrl}/ogp.png`);
    expect(ogpRes.status).toBe(200);
    expect(ogpRes.headers.get("content-type")).toBe("image/png");
    expect(ogpRes.headers.get("access-control-allow-origin")).toBe("*");
    const ogpBuf = Buffer.from(await ogpRes.arrayBuffer());
    expect(ogpBuf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(ogpBuf.readUInt32BE(16)).toBe(1200);
    expect(ogpBuf.readUInt32BE(20)).toBe(630);

    for (const shot of SCREENSHOT_ASSET_NAMES) {
      const shotRes = await fetch(`${baseUrl}/docs/screenshots/${shot}`);
      expect(shotRes.status, shot).toBe(200);
      expect(shotRes.headers.get("content-type"), shot).toBe("image/png");
      const shotBuf = Buffer.from(await shotRes.arrayBuffer());
      expect(shotBuf.subarray(0, 8).toString("hex"), shot).toBe("89504e470d0a1a0a");
    }

    const unknownRes = await fetch(`${baseUrl}/docs/screenshots/not-in-allowlist.png`);
    expect(unknownRes.status).toBe(404);
  });

  it("serves GET /llms.txt and GET /llms-full.txt as Markdown with public CORS", async () => {
    for (const path of ["/llms.txt", "/llms-full.txt"]) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("content-type"), path).toContain("text/markdown");
      expect(res.headers.get("access-control-allow-origin"), path).toBe("*");
      const md = await res.text();
      expect(md, path).toContain("https://mcp.ssw-compass.jp/mcp");
      expect(md, path).toContain("classify_procedure");
      expect(md, path).toContain("list_visa_documents");
    }
    const fullMd = await (await fetch(`${baseUrl}/llms-full.txt`)).text();
    expect(fullMd).toContain("logistics_warehouse");
    expect(fullMd).toContain("在留資格「介護」");
    expect(fullMd).toContain("原則不許可");
    expect(fullMd).not.toContain("include_pending?");
    expect(fullMd).not.toContain("`query?`");
  });

  it("filters ssw://catalog/forms/{industry} without cross-sector reference-form leakage and resolves legacy aliases", async () => {
    const prevAuthMode = process.env["SSW_AUTH_MODE"];
    process.env["SSW_AUTH_MODE"] = "anonymous";
    try {
      const rpcRead = async (uri: string) => {
        const res = await fetch(`${baseUrl}/mcp`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "resources/read",
            params: { uri },
          }),
        });
        expect(res.status).toBe(200);
        const body = (await res.json()) as {
          result: { contents: Array<{ text: string }> };
        };
        return JSON.parse(body.result.contents[0]?.text ?? "{}") as {
          entries: Array<{ id: string }>;
        };
      };

      const nursingCatalog = await rpcRead("ssw://catalog/forms/nursing_care");
      const nursingIds = nursingCatalog.entries.map((e) => e.id);
      expect(nursingIds).toContain("ssw1-nursing_care-table3");
      expect(nursingIds).toContain("ref-sector-nursing_care-1-1-docx");
      expect(nursingIds).not.toContain("ref-sector-construction-6-1-docx");
      expect(nursingIds).not.toContain("ref-sector-railway-16-1-docx");

      const legacyAuto = await rpcRead("ssw://catalog/forms/automobile_repair");
      const legacyAutoIds = legacyAuto.entries.map((e) => e.id);
      expect(legacyAutoIds).toContain("ssw1-automobile_maintenance-table3");
      expect(legacyAutoIds).toContain("ref-sector-automobile_maintenance-8-1-docx");
      expect(legacyAutoIds).not.toContain("ref-sector-nursing_care-1-1-docx");
    } finally {
      if (prevAuthMode === undefined) {
        delete process.env["SSW_AUTH_MODE"];
      } else {
        process.env["SSW_AUTH_MODE"] = prevAuthMode;
      }
    }
  });

  it("serves GET /robots.txt allowing /docs, /llms.txt, /.well-known/ and AI crawlers", async () => {
    const res = await fetch(`${baseUrl}/robots.txt`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("Allow: /docs");
    expect(body).toContain("Allow: /llms.txt");
    expect(body).toContain("Allow: /llms-full.txt");
    expect(body).toContain("Allow: /.well-known/");
    expect(body).toContain("User-agent: GPTBot");
    expect(body).toContain("User-agent: ClaudeBot");
  });
});

describe("GET /terms (finalized Terms of Service)", () => {
  it("returns 200 plain text covering information-only / no-warranty / governing law without draft markers", async () => {
    const res = await fetch(`${baseUrl}/terms`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();
    expect(text).not.toContain("DRAFT");
    expect(text).not.toContain("ドラフト");
    expect(text).not.toContain("行政書士レビュー要");
    expect(text).not.toContain("Pending gyoseishoshi review");
    expect(text).toContain("Governing Law");
    expect(text).toContain("SUGUKURU CO., LTD.");
    expect(text).toContain("info@sugu-kuru.co.jp");
    expect(text).toContain("2026-12-04");
  });

  it("supports Accept: text/html with strict CSP", async () => {
    const res = await fetch(`${baseUrl}/terms`, { headers: { Accept: "text/html" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const html = await res.text();
    expect(html).toContain("SUGUKURU CO., LTD.");
  });

  it("matches the Server Card termsOfService URL and SEP-2127 metadata", () => {
    const card = buildServerCard();
    expect(card.termsOfService).toBe("https://mcp.ssw-compass.jp/terms");
    expect(card.title).toBe("SSW Compass");
    expect(card.repository).toEqual({
      url: "https://github.com/SUGUKURU-CO-LTD/ssw-compass",
      source: "github",
    });
    expect(card.remotes).toEqual([
      {
        type: "streamable-http",
        url: "https://mcp.ssw-compass.jp/mcp",
        supportedProtocolVersions: ["2025-11-25", "2026-07-28"],
      },
    ]);
    expect(card.maintainer).toEqual({
      name: "SUGUKURU CO., LTD.",
      email: "info@sugu-kuru.co.jp",
      location: "Kagoshima, Japan",
    });
    expect(card.tools).toEqual([
      "search_visa",
      "classify_procedure",
      "get_deadline_timeline",
      "list_visa_documents",
      "validate_zairyu_compatibility",
      "list_law_updates",
    ]);
  });
});

describe("GET /.well-known/openapi.json", () => {
  it("documents every public reviewer route at version 2.2.0", async () => {
    const res = await fetch(`${baseUrl}/.well-known/openapi.json`);
    expect(res.status).toBe(200);
    const document = (await res.json()) as {
      info: { version: string };
      paths: Record<string, unknown>;
    };
    expect(document.info.version).toBe("2.2.0");
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        "/health",
        "/mcp",
        "/.well-known/mcp.json",
        "/privacy",
        "/terms",
        "/docs",
      ]),
    );
  });
});

describe("discovery CORS, ai-catalog.json, and openai-apps-challenge", () => {
  it("sets public CORS headers on /health and /.well-known/mcp.json", async () => {
    for (const path of ["/health", "/.well-known/mcp.json", "/.well-known/ai-catalog.json"]) {
      const getRes = await fetch(`${baseUrl}${path}`);
      expect(getRes.status, path).toBe(200);
      expect(getRes.headers.get("access-control-allow-origin"), path).toBe("*");

      const optRes = await fetch(`${baseUrl}${path}`, { method: "OPTIONS" });
      expect(optRes.status, `OPTIONS ${path}`).toBe(204);
      expect(optRes.headers.get("access-control-allow-origin"), `OPTIONS ${path}`).toBe("*");
      expect(optRes.headers.get("access-control-allow-methods"), `OPTIONS ${path}`).toContain(
        "GET, HEAD, OPTIONS",
      );
    }
  });

  it("serves /.well-known/ai-catalog.json pointing to the server card", async () => {
    const res = await fetch(`${baseUrl}/.well-known/ai-catalog.json`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { entries: Array<{ url: string; type: string }> };
    expect(body.entries[0]?.type).toBe("application/mcp-server-card+json");
    expect(body.entries[0]?.url).toBe("https://mcp.ssw-compass.jp/.well-known/mcp.json");
  });

  it("serves /.well-known/openai-apps-challenge 404 when unset and 200 trimmed token when set", async () => {
    const prev = process.env["OPENAI_APPS_CHALLENGE_TOKEN"];
    delete process.env["OPENAI_APPS_CHALLENGE_TOKEN"];
    try {
      const missingRes = await fetch(`${baseUrl}/.well-known/openai-apps-challenge`);
      expect(missingRes.status).toBe(404);

      process.env["OPENAI_APPS_CHALLENGE_TOKEN"] = "  challenge-token-123  \n";
      const okRes = await fetch(`${baseUrl}/.well-known/openai-apps-challenge`);
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get("content-type")).toContain("text/plain");
      expect(await okRes.text()).toBe("challenge-token-123");
    } finally {
      if (prev === undefined) {
        delete process.env["OPENAI_APPS_CHALLENGE_TOKEN"];
      } else {
        process.env["OPENAI_APPS_CHALLENGE_TOKEN"] = prev;
      }
    }
  });
});
