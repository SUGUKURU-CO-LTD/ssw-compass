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
  });

  it("serves GET /robots.txt allowing /docs and /.well-known/", async () => {
    const res = await fetch(`${baseUrl}/robots.txt`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("Allow: /docs");
    expect(body).toContain("Allow: /.well-known/");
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
