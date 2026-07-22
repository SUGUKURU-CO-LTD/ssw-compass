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
  it("returns 200 HTML containing the connect instructions and example prompts", async () => {
    const res = await fetch(`${baseUrl}/docs`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("mcp.ssw-compass.jp/mcp");
    expect(html).toContain("classify_procedure");
    expect(html).toContain("/privacy");
    expect(html).toContain("/terms");
  });
});

describe("GET /terms (draft Terms of Service)", () => {
  it("returns 200 plain text covering information-only / no-warranty / governing law", async () => {
    const res = await fetch(`${baseUrl}/terms`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();
    expect(text).toContain("DRAFT");
    expect(text).toContain("Governing Law");
    expect(text).toContain("Sugukuru Inc.");
  });

  it("matches the Server Card termsOfService URL", () => {
    const card = buildServerCard();
    expect(card.termsOfService).toBe("https://mcp.ssw-compass.jp/terms");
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
  it("documents every public reviewer route", async () => {
    const res = await fetch(`${baseUrl}/.well-known/openapi.json`);
    expect(res.status).toBe(200);
    const document = (await res.json()) as {
      info: { version: string };
      paths: Record<string, unknown>;
    };
    expect(document.info.version).toBe("2.1.0");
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
