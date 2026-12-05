/**
 * T10-A: RC 機能の検証・回帰テスト。
 *
 * 目的: RC (2026-07-28) のデュアル構成における「現挙動」を固定して回帰を防ぐ。
 * - initialize ネゴシエーションは **SDK 既定ネゴシエーション依存** であり、自前分岐は無い。
 *   RC 非対応クライアント (安定版要求) には 2025-11-25 を返し、RC 版 (2026-07-28) を
 *   要求するクライアントにも 2025-11-25 を返す (SDK の SUPPORTED_PROTOCOL_VERSIONS に
 *   2026-07-28 は含まれないため LATEST=2025-11-25 にフォールバック)。本テストはこの
 *   挙動を固定するもので、フォールバック分岐を新設する意図はない。
 * - Server Card / server/discover / .well-known のデュアル広告が互いに矛盾しないこと。
 * - ステートレス (POST 自己完結 / GET・DELETE 405 / mcp-session-id 非発行)。
 * - キャッシュ tier (ttlMs / cacheScope) の不変条件。
 *
 * T10-A: RC feature verification / regression tests (lock current behavior).
 * T10-A: tes verifikasi / regresi fitur RC (mengunci perilaku saat ini).
 */

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { ANONYMOUS_AUTH_CONTEXT, type AuthContextType } from "@ssw/shared-types";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { __setTokenVerifierForTesting } from "../src/auth/token-verifier.js";
import { CACHE_TIERS } from "../src/cache.js";
import { createApp } from "../src/index.js";
import { buildServerCard } from "../src/server-card.js";

// POST /mcp は resolveAuth (getTokenVerifier) を通る。匿名 (Free) モードで HTTP 統合
// テストを行う。getTokenVerifier はリクエスト時に env を遅延読みするため、最初の
// リクエスト前に設定すれば足りる (本番の匿名読み取り経路と同じ挙動)。
process.env["SSW_AUTH_MODE"] = "anonymous";

const STABLE_VERSION = "2025-11-25";
const RC_VERSION = "2026-07-28";

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
};

const PRO_AUTH_CONTEXT: AuthContextType = {
  user_id: "reviewer-pro",
  tier: "pro",
  gyoseishoshi_verified: true,
  gyoseishoshi_number: "Tokyo 00000",
  auth_source: "jwt",
  issued_at: 1,
};

/**
 * SSE または素の JSON のどちらでも JSON-RPC ペイロードを取り出す。
 * StreamableHTTP (enableJsonResponse=true) は素の JSON を返し、
 * SSE 応答の場合は `data:` 行から JSON を抽出する。server/discover も素 JSON。
 */
function parseJsonRpc(text: string): JsonRpcResponse {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) {
    return JSON.parse(trimmed) as JsonRpcResponse;
  }
  const dataPayload = trimmed
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).trim())
    .join("");
  if (dataPayload.length === 0) {
    throw new Error(`no JSON-RPC payload found in response: ${text}`);
  }
  return JSON.parse(dataPayload) as JsonRpcResponse;
}

function toolNames(body: JsonRpcResponse): string[] {
  const tools = body.result?.["tools"];
  if (!Array.isArray(tools)) {
    throw new Error(`tools/list response missing tools array: ${JSON.stringify(body)}`);
  }
  return tools
    .map((tool) =>
      typeof tool === "object" &&
      tool !== null &&
      typeof (tool as Record<string, unknown>)["name"] === "string"
        ? ((tool as Record<string, string>)["name"] ?? "")
        : "",
    )
    .filter((name) => name.length > 0);
}

type PostResult = { status: number; headers: Headers; body: JsonRpcResponse };

async function postMcp(
  baseUrl: string,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<PostResult> {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      // StreamableHTTP は POST に application/json と text/event-stream の両方を要求する。
      accept: "application/json, text/event-stream",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: parseJsonRpc(text) };
}

function initializeRequest(protocolVersion: string): Record<string, unknown> {
  return {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: "rc-verification-test", version: "0.0.0" },
    },
  };
}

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

afterEach(() => {
  __setTokenVerifierForTesting(null);
});

describe("initialize negotiation (SDK-default fallback, current behavior locked)", () => {
  it("echoes the stable version to an RC-incapable client (2025-11-25 → 2025-11-25)", async () => {
    const { status, body } = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    expect(status).toBe(200);
    expect(body.result?.["protocolVersion"]).toBe(STABLE_VERSION);
  });

  it("falls back to 2025-11-25 when an RC client requests 2026-07-28 (SDK has no 2026-07-28)", async () => {
    // RC 2026-07-28 は SDK の SUPPORTED_PROTOCOL_VERSIONS に無いため、initialize 層では
    // 必ず安定版 2025-11-25 にフォールバックする。RC 機能は server/discover + ルーティング
    // ヘッダの上乗せで提供され、initialize の protocolVersion では交渉されない。
    const { status, body } = await postMcp(baseUrl, initializeRequest(RC_VERSION));
    expect(status).toBe(200);
    expect(body.result?.["protocolVersion"]).toBe(STABLE_VERSION);
  });

  it("still negotiates 2025-11-25 even when RC routing headers are present", async () => {
    const { status, body } = await postMcp(baseUrl, initializeRequest(RC_VERSION), {
      "MCP-Protocol-Version": RC_VERSION,
      "Mcp-Method": "initialize",
    });
    expect(status).toBe(200);
    expect(body.result?.["protocolVersion"]).toBe(STABLE_VERSION);
    expect(body.result?.["resultType"]).toBeUndefined();
  });

  it("echoes an older SDK-supported version when requested (2025-06-18)", async () => {
    const { status, body } = await postMcp(baseUrl, initializeRequest("2025-06-18"));
    expect(status).toBe(200);
    expect(body.result?.["protocolVersion"]).toBe("2025-06-18");
  });

  it("advertises prompts capability in the initialize result", async () => {
    const { body } = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    const capabilities = body.result?.["capabilities"] as Record<string, unknown> | undefined;
    expect(capabilities).toBeDefined();
    expect(capabilities?.["prompts"]).toBeDefined();
  });

  it("reports serverInfo.version unified to the Server Card version (2.2.0)", async () => {
    const { body } = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    const serverInfo = body.result?.["serverInfo"] as Record<string, unknown> | undefined;
    expect(serverInfo?.["name"]).toBe("ssw-mcp");
    expect(serverInfo?.["version"]).toBe(buildServerCard().version);
    expect(serverInfo?.["version"]).toBe("2.2.0");
  });
});

describe("dual advertisement consistency (server/discover ↔ Server Card ↔ .well-known)", () => {
  it("server/discover protocolVersions matches the Server Card dual advertisement", async () => {
    const { status, body } = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: 2,
      method: "server/discover",
      params: {},
    });
    expect(status).toBe(200);
    const card = buildServerCard();
    expect(body.result?.["protocolVersions"]).toEqual(card.protocolVersions);
    expect(body.result?.["protocolVersions"]).toEqual([STABLE_VERSION, RC_VERSION]);
  });

  it("server/discover serverInfo.version matches the Server Card version", async () => {
    const { body } = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: 3,
      method: "server/discover",
      params: {},
    });
    const serverInfo = body.result?.["serverInfo"] as Record<string, unknown> | undefined;
    expect(serverInfo?.["version"]).toBe(buildServerCard().version);
  });

  it("server/discover advertises prompts while the Server Card declares prompts:true", async () => {
    const { body } = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: 4,
      method: "server/discover",
      params: {},
    });
    const capabilities = body.result?.["capabilities"] as Record<string, unknown> | undefined;
    expect(capabilities?.["prompts"]).toBeDefined();
    expect(buildServerCard().capabilities.prompts).toBe(true);
  });

  it("both .well-known Server Card endpoints serve identical, consistent documents", async () => {
    const primary = await fetch(`${baseUrl}/.well-known/mcp.json`);
    const alias = await fetch(`${baseUrl}/.well-known/mcp-server-card.json`);
    expect(primary.status).toBe(200);
    expect(alias.status).toBe(200);
    const primaryBody = (await primary.json()) as ReturnType<typeof buildServerCard>;
    const aliasBody = (await alias.json()) as ReturnType<typeof buildServerCard>;
    expect(primaryBody).toEqual(aliasBody);
    expect(primaryBody).toEqual(buildServerCard());
    expect(primaryBody.protocolVersions).toEqual([STABLE_VERSION, RC_VERSION]);
    expect(primaryBody.capabilities.prompts).toBe(true);
    expect(primaryBody.version).toBe("2.2.0");
    expect(primaryBody.auth).toEqual({ type: "none" });
    expect(primaryBody.auth).not.toHaveProperty("scopes");
  });
});

describe("POST /mcp Origin validation", () => {
  it("allows native clients without an Origin header", async () => {
    const { status, body } = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: 10,
      method: "tools/list",
      params: {},
    });
    expect(status).toBe(200);
    expect(toolNames(body).length).toBe(6);
  });

  it("allows Claude and ChatGPT web origins", async () => {
    for (const origin of [
      "https://claude.ai",
      "https://claude.com",
      "https://chatgpt.com",
      "https://chat.openai.com",
    ]) {
      const { status, headers } = await postMcp(
        baseUrl,
        { jsonrpc: "2.0", id: origin, method: "tools/list", params: {} },
        { Origin: origin },
      );
      expect(status, origin).toBe(200);
      expect(headers.get("access-control-allow-origin")).toBe(origin);
    }
  });

  it("handles OPTIONS /mcp CORS preflight for allowed origins", async () => {
    const res = await fetch(`${baseUrl}/mcp`, {
      method: "OPTIONS",
      headers: { Origin: "https://claude.com" },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("allow")).toBe("POST, OPTIONS");
    expect(res.headers.get("access-control-allow-origin")).toBe("https://claude.com");
    expect(res.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect(res.headers.get("access-control-allow-headers")).toContain("MCP-Protocol-Version");
    expect(res.headers.get("access-control-expose-headers")).toContain("Retry-After");
  });

  it("rejects other web origins with 403", async () => {
    const { status, body } = await postMcp(
      baseUrl,
      { jsonrpc: "2.0", id: 11, method: "tools/list", params: {} },
      { Origin: "https://evil.example" },
    );
    expect(status).toBe(403);
    expect(body.error?.message).toContain("Origin");
  });

  it("does not apply Origin validation to public non-MCP pages", async () => {
    const res = await fetch(`${baseUrl}/docs`, { headers: { Origin: "https://evil.example" } });
    expect(res.status).toBe(200);
  });
});

describe("tools/list public and Pro visibility", () => {
  it("lists only the six read-only tools for anonymous callers", async () => {
    const { status, body } = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: 20,
      method: "tools/list",
      params: {},
    });
    expect(status).toBe(200);
    expect(toolNames(body)).toEqual([
      "search_visa",
      "classify_procedure",
      "get_deadline_timeline",
      "list_visa_documents",
      "validate_zairyu_compatibility",
      "list_law_updates",
    ]);
    const tools = body.result?.["tools"];
    expect(Array.isArray(tools)).toBe(true);
    for (const tool of (tools ?? []) as Record<string, unknown>[]) {
      const annotations = tool["annotations"] as Record<string, unknown>;
      expect(Object.keys(annotations).sort()).toEqual(
        ["destructiveHint", "idempotentHint", "openWorldHint", "readOnlyHint", "title"].sort(),
      );
    }
    expect(body.result?._meta).toMatchObject({ ttlMs: 86_400_000, cacheScope: "public" });
  });

  it("lists read-only and Pro tools for authenticated Pro callers", async () => {
    __setTokenVerifierForTesting({
      verify: async (token) =>
        token === "reviewer.pro.token" ? PRO_AUTH_CONTEXT : ANONYMOUS_AUTH_CONTEXT,
    });

    const { status, body } = await postMcp(
      baseUrl,
      { jsonrpc: "2.0", id: 21, method: "tools/list", params: {} },
      { Authorization: "Bearer reviewer.pro.token" },
    );
    expect(status).toBe(200);
    expect(toolNames(body)).toEqual([
      "search_visa",
      "classify_procedure",
      "get_deadline_timeline",
      "list_visa_documents",
      "validate_zairyu_compatibility",
      "list_law_updates",
      "submit_gyoseishoshi_approval",
      "prepare_document_package",
      "get_package_status",
    ]);
    expect(body.result?._meta).toMatchObject({ ttlMs: 86_400_000, cacheScope: "private" });
  });
});

describe("inspector-style MCP contract", () => {
  it("runs initialize → tools/list → representative tools/call over stateless HTTP", async () => {
    const initialized = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    expect(initialized.status).toBe(200);
    expect(initialized.body.result?.["protocolVersion"]).toBe(STABLE_VERSION);

    const listed = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: "inspector-list",
      method: "tools/list",
      params: {},
    });
    expect(listed.status).toBe(200);
    expect(toolNames(listed.body)).toContain("list_law_updates");

    const called = await postMcp(baseUrl, {
      jsonrpc: "2.0",
      id: "inspector-call",
      method: "tools/call",
      params: {
        name: "list_law_updates",
        arguments: {
          language: "ja",
          category: "all",
          affecting_role: "all",
          limit: 3,
        },
      },
    });
    expect(called.status).toBe(200);
    expect(called.body.error).toBeUndefined();
    expect(called.body.result?.["structuredContent"]).toMatchObject({
      datasetReviewedDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it("handles MCP 2026-07-28 RC non-initialize requests with required resultType and cache hints", async () => {
    const rcList = await postMcp(
      baseUrl,
      { jsonrpc: "2.0", id: "rc-list", method: "tools/list", params: {} },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "tools/list",
      },
    );
    expect(rcList.status).toBe(200);
    expect(toolNames(rcList.body)).toContain("list_visa_documents");
    expect(rcList.body.result?.["resultType"]).toBe("complete");
    expect(rcList.body.result?.["ttlMs"]).toBe(CACHE_TIERS.A_PUBLIC_DAY.ttlMs);
    expect(rcList.body.result?.["cacheScope"]).toBe("public");

    const rcTemplates = await postMcp(
      baseUrl,
      { jsonrpc: "2.0", id: "rc-templates", method: "resources/templates/list", params: {} },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "resources/templates/list",
      },
    );
    expect(rcTemplates.status).toBe(200);
    expect(rcTemplates.body.error).toBeUndefined();
    expect(rcTemplates.body.result?.["resultType"]).toBe("complete");
    expect(rcTemplates.body.result?.["ttlMs"]).toBe(CACHE_TIERS.A_PUBLIC_DAY.ttlMs);
    expect(rcTemplates.body.result?.["cacheScope"]).toBe("public");

    const rcCall = await postMcp(
      baseUrl,
      {
        jsonrpc: "2.0",
        id: "rc-call-docs",
        method: "tools/call",
        params: {
          name: "list_visa_documents",
          arguments: {
            visaCategory: "tokutei_ginou_1",
            industry: "nursing_care",
            procedure: "coe",
            receiving_organization_profile: "listed_company",
            employment_arrangement: "direct",
            language: "ja",
          },
        },
      },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "tools/call",
        "Mcp-Name": "list_visa_documents",
      },
    );
    expect(rcCall.status).toBe(200);
    expect(rcCall.body.error).toBeUndefined();
    expect(rcCall.body.result?.["isError"]).toBeFalsy();
    expect(rcCall.body.result?.["resultType"]).toBe("complete");
    expect(rcCall.body.result?.["ttlMs"]).toBeUndefined();
    expect(rcCall.body.result?.["cacheScope"]).toBeUndefined();

    const rcCallValidationErr = await postMcp(
      baseUrl,
      {
        jsonrpc: "2.0",
        id: "rc-call-invalid",
        method: "tools/call",
        params: {
          name: "search_visa",
          arguments: {},
        },
      },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "tools/call",
        "Mcp-Name": "search_visa",
      },
    );
    expect(rcCallValidationErr.status).toBe(200);
    expect(rcCallValidationErr.body.result?.["isError"]).toBe(true);
    expect(rcCallValidationErr.body.result?.["resultType"]).toBe("complete");

    const rcPrompt = await postMcp(
      baseUrl,
      {
        jsonrpc: "2.0",
        id: "rc-prompt-get",
        method: "prompts/get",
        params: {
          name: "ssw_route_and_documents",
          arguments: {
            current_status: "技能実習2号",
            target_status: "特定技能1号",
            industry: "農業",
          },
        },
      },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "prompts/get",
        "Mcp-Name": "ssw_route_and_documents",
      },
    );
    expect(rcPrompt.status).toBe(200);
    expect(rcPrompt.body.error).toBeUndefined();
    expect(rcPrompt.body.result?.["resultType"]).toBe("complete");
    expect(rcPrompt.body.result?.["ttlMs"]).toBeUndefined();

    const rcRead = await postMcp(
      baseUrl,
      {
        jsonrpc: "2.0",
        id: "rc-read-manifest",
        method: "resources/read",
        params: { uri: "ssw://catalog/manifest" },
      },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "resources/read",
        "Mcp-Name": "ssw://catalog/manifest",
      },
    );
    expect(rcRead.status).toBe(200);
    expect(rcRead.body.error).toBeUndefined();
    expect(rcRead.body.result?.["resultType"]).toBe("complete");
    expect(rcRead.body.result?.["ttlMs"]).toBe(CACHE_TIERS.A_PUBLIC_DAY.ttlMs);
    expect(rcRead.body.result?.["cacheScope"]).toBe("public");
    const contents = rcRead.body.result?.["contents"] as Array<{ uri: string }> | undefined;
    expect(contents?.[0]?.uri).toBe("ssw://catalog/manifest");
  });

  it("does not inject top-level resultType on 2025-11-25 requests", async () => {
    const legacyCall = await postMcp(
      baseUrl,
      {
        jsonrpc: "2.0",
        id: "legacy-call",
        method: "tools/call",
        params: {
          name: "list_law_updates",
          arguments: { language: "ja", category: "all", affecting_role: "all", limit: 1 },
        },
      },
      { "MCP-Protocol-Version": STABLE_VERSION },
    );
    expect(legacyCall.status).toBe(200);
    expect(legacyCall.body.result?.["resultType"]).toBeUndefined();

    const legacyTemplates = await postMcp(
      baseUrl,
      { jsonrpc: "2.0", id: "legacy-templates", method: "resources/templates/list", params: {} },
      { "MCP-Protocol-Version": STABLE_VERSION },
    );
    expect(legacyTemplates.status).toBe(200);
    expect(legacyTemplates.body.result?.["resultType"]).toBeUndefined();
    expect(legacyTemplates.body.result?._meta).toMatchObject({
      ttlMs: CACHE_TIERS.A_PUBLIC_DAY.ttlMs,
      cacheScope: "public",
    });
  });

  it("handles whitespace-padded 2026-07-28 header, ping, and 202 notifications cleanly", async () => {
    const paddedCall = await postMcp(
      baseUrl,
      {
        jsonrpc: "2.0",
        id: "rc-padded-call",
        method: "tools/call",
        params: {
          name: "list_law_updates",
          arguments: { language: "ja", category: "all", affecting_role: "all", limit: 1 },
        },
      },
      {
        "MCP-Protocol-Version": ` ${RC_VERSION} `,
        "Mcp-Method": "tools/call",
        "Mcp-Name": "list_law_updates",
      },
    );
    expect(paddedCall.status).toBe(200);
    expect(paddedCall.body.error).toBeUndefined();
    expect(paddedCall.body.result?.["resultType"]).toBe("complete");

    const rcPing = await postMcp(
      baseUrl,
      { jsonrpc: "2.0", id: "rc-ping", method: "ping", params: {} },
      {
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "ping",
      },
    );
    expect(rcPing.status).toBe(200);
    expect(rcPing.body.error).toBeUndefined();
    expect(rcPing.body.result?.["resultType"]).toBe("complete");

    const notifRes = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": RC_VERSION,
        "Mcp-Method": "notifications/initialized",
      },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    expect(notifRes.status).toBe(202);
    expect(await notifRes.text()).toBe("");
  });
});

describe("stateless transport (no hidden per-connection state)", () => {
  it("rejects GET /mcp with 405 and Allow: POST", async () => {
    const res = await fetch(`${baseUrl}/mcp`, { method: "GET" });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
  });

  it("rejects DELETE /mcp with 405 and Allow: POST", async () => {
    const res = await fetch(`${baseUrl}/mcp`, { method: "DELETE" });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
  });

  it("does not issue an mcp-session-id on initialize (stateless)", async () => {
    const { headers } = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    expect(headers.get("mcp-session-id")).toBeNull();
    expect(headers.get("content-type")).toContain("application/json");
  });

  it("treats each POST as self-contained — two independent initialize calls both succeed", async () => {
    const first = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    const second = await postMcp(baseUrl, initializeRequest(STABLE_VERSION));
    expect(first.body.result?.["protocolVersion"]).toBe(STABLE_VERSION);
    expect(second.body.result?.["protocolVersion"]).toBe(STABLE_VERSION);
  });
});

describe("/v1/mcp alias (same handler as /mcp)", () => {
  it("POST /v1/mcp returns the same anonymous tools/list as /mcp", async () => {
    const res = await fetch(`${baseUrl}/v1/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 31, method: "tools/list", params: {} }),
    });
    expect(res.status).toBe(200);
    const body = parseJsonRpc(await res.text());
    const tools = toolNames(body);
    expect(tools).toEqual([
      "search_visa",
      "classify_procedure",
      "get_deadline_timeline",
      "list_visa_documents",
      "validate_zairyu_compatibility",
      "list_law_updates",
    ]);
  });

  it("rejects GET /v1/mcp with 405 and Allow: POST", async () => {
    const res = await fetch(`${baseUrl}/v1/mcp`, { method: "GET" });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
  });
});

describe("cache tier invariants (ttlMs / cacheScope)", () => {
  it("every cache tier declares a numeric ttlMs and a public/private scope", () => {
    for (const [name, tier] of Object.entries(CACHE_TIERS)) {
      expect(typeof tier.ttlMs, `${name}.ttlMs`).toBe("number");
      expect(tier.ttlMs, `${name}.ttlMs`).toBeGreaterThanOrEqual(0);
      expect(["public", "private"], `${name}.cacheScope`).toContain(tier.cacheScope);
    }
  });

  it("locks the three tier values (public-day / public-hour / private-no-store)", () => {
    expect(CACHE_TIERS.A_PUBLIC_DAY).toEqual({ ttlMs: 86_400_000, cacheScope: "public" });
    expect(CACHE_TIERS.B_PUBLIC_HOUR).toEqual({ ttlMs: 3_600_000, cacheScope: "public" });
    expect(CACHE_TIERS.C_PRIVATE_NO_STORE).toEqual({ ttlMs: 0, cacheScope: "private" });
  });
});
