import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EXTENSION_ID, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  ANONYMOUS_AUTH_CONTEXT,
  type AuthContextType,
  LAW_UPDATES_DATASET_REVIEWED_DATE,
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from "@ssw/shared-types";
import type { Express, NextFunction, Request, Response } from "express";
import express from "express";
import { runWithAuthContext } from "./auth/auth-store.js";
import type { AuthedRequest } from "./auth/resolve-auth.js";
import { resolveAuth } from "./auth/resolve-auth.js";
import { buildWwwAuthenticate, hasScope, requiredScopeForTool } from "./auth/scopes.js";
import { buildScopeDenialBody } from "./auth/upgrade-notice.js";
import { CACHE_TIERS, type CacheMetadata, lawUpdatesCacheGeneration } from "./cache.js";
import {
  type IconAssetName,
  isScreenshotAssetName,
  loadIconAsset,
  loadScreenshotAsset,
} from "./icon-assets.js";
import { isLawUpdatesDatasetStale, lawUpdatesDatasetAgeDays } from "./law-updates/active-filter.js";
import { logger } from "./logger.js";
import { renderDocsPageWithCsp, renderPolicyPageWithCsp } from "./marketing/docs-page.js";
import { renderLlmsFullTxt, renderLlmsTxt } from "./marketing/llms-docs.js";
import { installProRoutes } from "./marketing/pro-routes.js";
import { getRegisteredSdkShutdown, initOtelSdk } from "./otel-sdk.js";
import { PRIVACY_POLICY_TEXT } from "./privacy/policy.js";
import { createMcpServer } from "./server.js";
import { buildServerCard } from "./server-card.js";
import { TERMS_OF_SERVICE_TEXT } from "./terms/policy.js";

const DEFAULT_PORT = 8080;
const MAX_BODY_BYTES = 1024 * 1024;
const RC_PROTOCOL_VERSION = "2026-07-28";
const ALLOWED_MCP_ORIGINS = new Set([
  "https://claude.ai",
  "https://claude.com",
  "https://chatgpt.com",
  "https://chat.openai.com",
]);

function publicDiscoveryCors(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (_req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
}

export function buildAiCatalog(): Record<string, unknown> {
  const card = buildServerCard();
  return {
    entries: [
      {
        type: "application/mcp-server-card+json",
        name: card.name,
        title: card.title ?? card.name,
        description: card.description,
        url: "https://mcp.ssw-compass.jp/.well-known/mcp.json",
      },
    ],
  };
}

function recordBody(body: unknown): Record<string, unknown> | null {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : null;
}

function bodyMethod(body: unknown): string | undefined {
  const record = recordBody(body);
  const method = record?.["method"];
  return typeof method === "string" ? method : undefined;
}

function bodyToolName(body: unknown): string | undefined {
  const record = recordBody(body);
  const params = recordBody(record?.["params"]);
  const name = params?.["name"];
  return typeof name === "string" ? name : undefined;
}

/**
 * MCP 2026-07-28 SEP-2243 の `Mcp-Name` ルーティング対象を抽出する。
 * - `tools/call`, `prompts/get`: `params.name`
 * - `resources/read`, `resources/subscribe`, `resources/unsubscribe`: `params.uri`
 * - `completion/complete`: `params.ref.name` または `params.ref.uri`
 */
function bodyRoutingTargetName(body: unknown): string | undefined {
  const method = bodyMethod(body);
  const record = recordBody(body);
  const params = recordBody(record?.["params"]);
  if (
    method === "resources/read" ||
    method === "resources/subscribe" ||
    method === "resources/unsubscribe"
  ) {
    const uri = params?.["uri"];
    return typeof uri === "string" ? uri : undefined;
  }
  if (method === "completion/complete") {
    const ref = recordBody(params?.["ref"]);
    const refName = ref?.["name"];
    if (typeof refName === "string") return refName;
    const refUri = ref?.["uri"];
    return typeof refUri === "string" ? refUri : undefined;
  }
  const name = params?.["name"];
  return typeof name === "string" ? name : undefined;
}

// host locale を best-effort で取得 (params.arguments.language)。既定は ja。
// Best-effort host locale from params.arguments.language; defaults to ja.
function bodyToolLanguage(body: unknown): SupportedLanguage {
  const record = recordBody(body);
  const params = recordBody(record?.["params"]);
  const args = recordBody(params?.["arguments"]);
  const lang = args?.["language"];
  return typeof lang === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(lang)
    ? (lang as SupportedLanguage)
    : "ja";
}

function cacheableListReadMetadata(
  method: string | undefined,
  authCtx: AuthContextType,
): CacheMetadata | null {
  if (method === "tools/list") {
    return canListProTools(authCtx)
      ? { ...CACHE_TIERS.A_PUBLIC_DAY, cacheScope: "private" }
      : CACHE_TIERS.A_PUBLIC_DAY;
  }
  if (
    method === "resources/list" ||
    method === "resources/templates/list" ||
    method === "prompts/list" ||
    method === "resources/read"
  ) {
    return {
      ...CACHE_TIERS.A_PUBLIC_DAY,
      cacheGeneration: lawUpdatesCacheGeneration(LAW_UPDATES_DATASET_REVIEWED_DATE),
    };
  }
  return null;
}

function addResultCacheMeta(
  payload: unknown,
  metadata: CacheMetadata | null,
  isRcProtocol: boolean,
): unknown {
  if (typeof payload !== "object" || payload === null) return payload;
  const rpc = payload as Record<string, unknown>;
  const result = rpc["result"];
  if (typeof result !== "object" || result === null) return payload;
  const resultRecord = result as Record<string, unknown>;
  const existingMeta = resultRecord["_meta"];
  const rcFields: Record<string, unknown> = {};
  if (isRcProtocol) {
    if (typeof resultRecord["resultType"] !== "string") {
      rcFields["resultType"] = "complete";
    }
    if (metadata !== null) {
      rcFields["ttlMs"] = metadata.ttlMs;
      rcFields["cacheScope"] = metadata.cacheScope;
    }
  }
  const nextResult: Record<string, unknown> = {
    ...resultRecord,
    ...rcFields,
  };
  if (metadata !== null) {
    nextResult["_meta"] = {
      ...(typeof existingMeta === "object" && existingMeta !== null
        ? (existingMeta as Record<string, unknown>)
        : {}),
      ttlMs: metadata.ttlMs,
      cacheScope: metadata.cacheScope,
      ...(metadata.cacheGeneration === undefined
        ? {}
        : { cacheGeneration: metadata.cacheGeneration }),
    };
  }
  return {
    ...rpc,
    result: nextResult,
  };
}

function addCacheMetaToResponseText(
  text: string,
  metadata: CacheMetadata | null,
  isRcProtocol: boolean,
): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return JSON.stringify(
          parsed.map((item) => addResultCacheMeta(item, metadata, isRcProtocol)),
        );
      }
      return JSON.stringify(addResultCacheMeta(parsed, metadata, isRcProtocol));
    } catch {
      return text;
    }
  }
  return text
    .split(/\r?\n/)
    .map((line) => {
      if (!line.startsWith("data:")) return line;
      const payload = line.slice("data:".length).trim();
      if (payload.length === 0 || payload === "[DONE]") return line;
      try {
        return `data: ${JSON.stringify(addResultCacheMeta(JSON.parse(payload), metadata, isRcProtocol))}`;
      } catch {
        return line;
      }
    })
    .join("\n");
}

function chunkToBuffer(chunk: unknown, encoding: BufferEncoding): Buffer {
  if (Buffer.isBuffer(chunk)) return chunk;
  if (chunk instanceof Uint8Array) return Buffer.from(chunk);
  if (typeof chunk === "string") return Buffer.from(chunk, encoding);
  return Buffer.alloc(0);
}

function withoutContentLength(headers: unknown): unknown {
  if (Array.isArray(headers)) {
    const filtered: unknown[] = [];
    for (let i = 0; i < headers.length; i += 2) {
      const key = headers[i];
      if (typeof key === "string" && key.toLowerCase() === "content-length") {
        continue;
      }
      filtered.push(key);
      if (i + 1 < headers.length) {
        filtered.push(headers[i + 1]);
      }
    }
    return filtered;
  }
  if (typeof headers !== "object" || headers === null) {
    return headers;
  }
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (key.toLowerCase() === "content-length") continue;
    next[key] = value;
  }
  return next;
}

function installCacheMetaResponseWrapper(
  res: Response,
  metadata: CacheMetadata | null,
  isRcProtocol: boolean,
): void {
  const chunks: Buffer[] = [];
  const originalSetHeader = res.setHeader.bind(res) as (
    name: string,
    value: number | string | readonly string[],
  ) => Response;
  const originalWriteHead = res.writeHead.bind(res) as (...args: unknown[]) => Response;
  const originalEnd = res.end.bind(res) as (...args: unknown[]) => Response;

  res.setHeader = ((name: string, value: number | string | readonly string[]) => {
    if (name.toLowerCase() === "content-length") {
      return res;
    }
    return originalSetHeader(name, value);
  }) as typeof res.setHeader;

  res.writeHead = ((statusCode: number, reasonOrHeaders?: unknown, headers?: unknown) => {
    if (typeof reasonOrHeaders === "string") {
      return originalWriteHead(statusCode, reasonOrHeaders, withoutContentLength(headers));
    }
    return originalWriteHead(statusCode, withoutContentLength(reasonOrHeaders));
  }) as typeof res.writeHead;

  res.write = ((
    chunk: unknown,
    encodingOrCb?: BufferEncoding | ((err?: Error | null) => void),
    cb?: (err?: Error | null) => void,
  ) => {
    const callback = typeof encodingOrCb === "function" ? encodingOrCb : cb;
    const encoding = typeof encodingOrCb === "string" ? encodingOrCb : "utf8";
    chunks.push(chunkToBuffer(chunk, encoding));
    callback?.(null);
    return true;
  }) as typeof res.write;

  res.end = ((chunk?: unknown, encodingOrCb?: BufferEncoding | (() => void), cb?: () => void) => {
    const callback =
      typeof chunk === "function"
        ? (chunk as () => void)
        : typeof encodingOrCb === "function"
          ? encodingOrCb
          : cb;
    const encoding = typeof encodingOrCb === "string" ? encodingOrCb : "utf8";
    if (chunk !== undefined && typeof chunk !== "function") {
      chunks.push(chunkToBuffer(chunk, encoding));
    }
    if (chunks.length === 0) {
      return callback !== undefined ? originalEnd(callback) : originalEnd();
    }
    const raw = Buffer.concat(chunks).toString("utf8");
    const transformed = addCacheMetaToResponseText(raw, metadata, isRcProtocol);
    if (!res.headersSent) {
      res.removeHeader("Content-Length");
    }
    return callback !== undefined
      ? originalEnd(transformed, "utf8", callback)
      : originalEnd(transformed, "utf8");
  }) as typeof res.end;
}

export function enforceScopes(req: Request, res: Response): boolean {
  if (bodyMethod(req.body) !== "tools/call") {
    return true;
  }
  const required = requiredScopeForTool(bodyToolName(req.body));
  if (required === undefined) {
    return true;
  }
  const authCtx = (req as AuthedRequest).authContext ?? ANONYMOUS_AUTH_CONTEXT;
  if (hasScope(authCtx, required)) {
    return true;
  }
  // 拒否契約 (403 + -32003 + WWW-Authenticate) は不変。ボディに graceful な
  // 上位移行説明 (Phase 2a) を上乗せするだけで、ゲートは弱めない (副作用ゼロ)。
  res
    .status(403)
    .set("WWW-Authenticate", buildWwwAuthenticate(required))
    .json(
      buildScopeDenialBody({
        tool: bodyToolName(req.body),
        requiredScope: required,
        id: recordBody(req.body)?.["id"],
        lang: bodyToolLanguage(req.body),
      }),
    );
  return false;
}

export function canListProTools(ctx: AuthContextType): boolean {
  return ctx.tier === "pro" || ctx.tier === "business";
}

export function validateMcpOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.header("Origin");
  if (origin === undefined || ALLOWED_MCP_ORIGINS.has(origin)) {
    next();
    return;
  }
  res.status(403).json({
    jsonrpc: "2.0",
    error: { code: -32003, message: "Forbidden: Origin is not allowed for POST /mcp" },
    id: recordBody(req.body)?.["id"] ?? null,
  });
}

function rejectHeaderMismatch(res: Response, message: string): void {
  res.status(400).json({
    jsonrpc: "2.0",
    error: { code: -32001, message },
    id: null,
  });
}

export function validateMcpRoutingHeaders(req: Request, res: Response): boolean {
  // MCP 2026-07-28 RC requires Mcp-Method / Mcp-Name routing headers.
  // Reference: https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/
  const protocolVersion = req.header("MCP-Protocol-Version")?.trim();
  const rawMethodHeader = req.header("Mcp-Method")?.trim();
  const methodHeader =
    rawMethodHeader !== undefined && rawMethodHeader.length > 0 ? rawMethodHeader : undefined;
  const rawNameHeader = req.header("Mcp-Name")?.trim();
  const nameHeader =
    rawNameHeader !== undefined && rawNameHeader.length > 0 ? rawNameHeader : undefined;
  const method = bodyMethod(req.body);

  if (protocolVersion === RC_PROTOCOL_VERSION && methodHeader === undefined) {
    rejectHeaderMismatch(res, "Missing Mcp-Method header for MCP 2026-07-28");
    return false;
  }
  if (methodHeader !== undefined && methodHeader !== method) {
    rejectHeaderMismatch(res, "Mcp-Method header does not match JSON-RPC method");
    return false;
  }
  if (nameHeader !== undefined && nameHeader !== bodyRoutingTargetName(req.body)) {
    rejectHeaderMismatch(res, "Mcp-Name header does not match JSON-RPC params.name or params.uri");
    return false;
  }
  return true;
}

function normalizeRcProtocolVersionForSdk(req: Request): void {
  if (req.header("MCP-Protocol-Version")?.trim() !== RC_PROTOCOL_VERSION) {
    return;
  }
  // @modelcontextprotocol/sdk 1.29.0 validates MCP-Protocol-Version against
  // SUPPORTED_PROTOCOL_VERSIONS (up to 2025-11-25) on non-initialize requests,
  // and @hono/node-server constructs Web Request headers from req.rawHeaders.
  // After RC routing headers are validated, normalize the transport header to
  // 2025-11-25 while leaving JSON-RPC initialize negotiation untouched.
  req.headers["mcp-protocol-version"] = "2025-11-25";
  if (Array.isArray(req.rawHeaders)) {
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      if (
        req.rawHeaders[i]?.toLowerCase() === "mcp-protocol-version" &&
        req.rawHeaders[i + 1]?.trim() === RC_PROTOCOL_VERSION
      ) {
        req.rawHeaders[i + 1] = "2025-11-25";
      }
    }
  }
}

export function handleServerDiscover(req: Request, res: Response): boolean {
  // MCP 2026-07-28 replaces initialize with server/discover for up-front discovery.
  // Returns DiscoverResult (resultType, supportedVersions, capabilities, _meta serverInfo,
  // ttlMs, cacheScope) while retaining protocolVersions/serverInfo for backward compatibility.
  if (bodyMethod(req.body) !== "server/discover") {
    return false;
  }
  const id = recordBody(req.body)?.["id"] ?? null;
  const serverInfo = { name: "ssw-mcp", version: "2.2.0" };
  const versions = ["2025-11-25", RC_PROTOCOL_VERSION];
  res.status(200).json({
    jsonrpc: "2.0",
    id,
    result: {
      resultType: "complete",
      supportedVersions: versions,
      protocolVersions: versions,
      // T10 ③: serverInfo.version は server.ts SERVER_INFO / Server Card と統一 (2.2.0)。
      serverInfo,
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
        extensions: {
          [EXTENSION_ID]: {
            mimeTypes: [RESOURCE_MIME_TYPE],
          },
        },
      },
      _meta: {
        "io.modelcontextprotocol/serverInfo": serverInfo,
      },
      ttlMs: 3_600_000,
      cacheScope: "public",
    },
  });
  return true;
}

export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: MAX_BODY_BYTES }));
  app.use(express.urlencoded({ extended: false, limit: MAX_BODY_BYTES }));

  app.options("/health", publicDiscoveryCors);
  app.get("/health", publicDiscoveryCors, (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok", service: "ssw-mcp" });
  });

  app.options("/robots.txt", publicDiscoveryCors);
  app.get("/robots.txt", publicDiscoveryCors, (_req: Request, res: Response) => {
    const commonRules = [
      "Allow: /docs",
      "Allow: /docs/screenshots/",
      "Allow: /llms.txt",
      "Allow: /llms-full.txt",
      "Allow: /ogp.png",
      "Allow: /privacy",
      "Allow: /terms",
      "Allow: /.well-known/",
      "Disallow: /mcp",
      "Disallow: /v1/mcp",
    ];
    const aiAgents = [
      "GPTBot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "ClaudeBot",
      "Claude-User",
      "PerplexityBot",
      "Google-Extended",
      "Applebot-Extended",
    ];
    const lines = [
      "User-agent: *",
      ...commonRules,
      "",
      ...aiAgents.flatMap((agent) => [`User-agent: ${agent}`, ...commonRules, ""]),
    ];
    res
      .status(200)
      .set("Cache-Control", "public, max-age=86400")
      .type("text/plain; charset=utf-8")
      .send(lines.join("\n"));
  });

  app.options("/llms.txt", publicDiscoveryCors);
  app.get("/llms.txt", publicDiscoveryCors, (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .type("text/markdown; charset=utf-8")
      .send(renderLlmsTxt());
  });

  app.options("/llms-full.txt", publicDiscoveryCors);
  app.get("/llms-full.txt", publicDiscoveryCors, (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .type("text/markdown; charset=utf-8")
      .send(renderLlmsFullTxt());
  });

  app.use("/.well-known", publicDiscoveryCors);

  // OpenAI Apps SDK domain verification endpoint
  app.options("/.well-known/openai-apps-challenge", publicDiscoveryCors);
  app.get(
    "/.well-known/openai-apps-challenge",
    publicDiscoveryCors,
    (_req: Request, res: Response) => {
      const trimmedToken = (process.env["OPENAI_APPS_CHALLENGE_TOKEN"] ?? "").trim();
      if (trimmedToken === "") {
        res.status(404).type("text/plain; charset=utf-8").send("Not Found");
        return;
      }
      res.status(200).type("text/plain; charset=utf-8").send(trimmedToken);
    },
  );

  // SEP-2127 AI Catalog discovery endpoint
  app.options("/.well-known/ai-catalog.json", publicDiscoveryCors);
  app.get("/.well-known/ai-catalog.json", publicDiscoveryCors, (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .type("application/json")
      .json(buildAiCatalog());
  });

  // Tool `_meta.icons` and the Server Card `icons` field reference these
  // paths. Directory review requires the icon URL to resolve (self-hosted,
  // per Anthropic Software Directory Policy F: developers must own/control
  // any endpoint their Software connects to or renders).
  const serveIcon =
    (name: IconAssetName) =>
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const buffer = await loadIconAsset(name);
        res
          .status(200)
          .set("Cache-Control", "public, max-age=86400")
          .type("image/png")
          .send(buffer);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "unknown";
        logger.error({ err: message, icon: name }, "icon_asset_load_failed");
        res.status(404).json({ error: "Icon asset not found" });
      }
    };
  app.get("/.well-known/icon-192.png", serveIcon("icon-192.png"));
  app.get("/.well-known/icon-512.png", serveIcon("icon-512.png"));
  app.get("/favicon.ico", serveIcon("icon-192.png"));
  app.options("/ogp.png", publicDiscoveryCors);
  app.get("/ogp.png", publicDiscoveryCors, serveIcon("ogp.png"));

  app.options("/docs/screenshots/:name", publicDiscoveryCors);
  app.get(
    "/docs/screenshots/:name",
    publicDiscoveryCors,
    async (req: Request, res: Response): Promise<void> => {
      const rawName = req.params["name"] ?? "";
      if (!isScreenshotAssetName(rawName)) {
        res.status(404).json({ error: "Screenshot not found" });
        return;
      }
      try {
        const buffer = await loadScreenshotAsset(rawName);
        res
          .status(200)
          .set("Cache-Control", "public, max-age=86400")
          .type("image/png")
          .send(buffer);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "unknown";
        logger.error({ err: message, screenshot: rawName }, "screenshot_asset_load_failed");
        res.status(404).json({ error: "Screenshot asset not found" });
      }
    },
  );

  if (process.env["SSW_PRO_ROUTES_ENABLED"] === "true") {
    installProRoutes(app);
  } else {
    app.get("/", (_req: Request, res: Response) => {
      res.redirect(302, "/docs");
    });
  }

  // OpenAI Apps SDK: ai-plugin.json manifest
  app.get("/.well-known/ai-plugin.json", (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .type("application/json")
      .json({
        schema_version: "v1",
        name_for_human: "SSW Compass Japan",
        name_for_model: "ssw_compass_japan",
        description_for_human:
          "Official-source visa information for Japanese Specified Skilled Worker (特定技能) procedures.",
        description_for_model:
          "Query Japanese SSW (特定技能) visa procedures grounded in 出入国在留管理庁 official documents. " +
          "Six anonymous, read-only information tools: search_visa, classify_procedure, " +
          "get_deadline_timeline, list_visa_documents, list_law_updates, validate_zairyu_compatibility. " +
          "Anonymous access for general information. Information only — not legal advice. " +
          "Always include the disclaimer in responses.",
        auth: { type: "none" },
        api: {
          type: "openapi",
          url: "https://mcp.ssw-compass.jp/.well-known/openapi.json",
        },
        logo_url: "https://mcp.ssw-compass.jp/.well-known/icon-512.png",
        contact_email: "info@sugu-kuru.co.jp",
        legal_info_url: "https://mcp.ssw-compass.jp/terms",
      });
  });

  // Minimal OpenAPI document for OpenAI Apps SDK submission. The actual MCP
  // transport remains Streamable HTTP at /mcp; this document gives reviewers a
  // stable public schema URL referenced by ai-plugin.json.
  app.get("/.well-known/openapi.json", (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .type("application/json")
      .json({
        openapi: "3.1.0",
        info: {
          title: "SSW Compass Japan MCP API",
          version: "2.2.0",
          description:
            "Streamable HTTP MCP endpoint for Japanese Specified Skilled Worker (SSW) visa procedural information. Information only — not legal advice.",
          license: { name: "Apache-2.0", url: "https://www.apache.org/licenses/LICENSE-2.0" },
        },
        servers: [{ url: "https://mcp.ssw-compass.jp" }],
        paths: {
          "/health": {
            get: {
              operationId: "health",
              summary: "Health check",
              responses: {
                "200": {
                  description: "Service healthy",
                  content: {
                    "application/json": {
                      schema: {
                        type: "object",
                        properties: {
                          status: { type: "string", const: "ok" },
                          service: { type: "string", const: "ssw-mcp" },
                        },
                        required: ["status", "service"],
                      },
                    },
                  },
                },
              },
            },
          },
          "/mcp": {
            post: {
              operationId: "mcpStreamableHttp",
              summary: "MCP Streamable HTTP JSON-RPC endpoint",
              requestBody: {
                required: true,
                content: { "application/json": { schema: { type: "object" } } },
              },
              responses: {
                "200": { description: "MCP JSON-RPC or SSE response" },
                "400": { description: "Invalid MCP request" },
              },
            },
          },
          "/.well-known/mcp.json": {
            get: {
              operationId: "serverCard",
              summary: "MCP server card",
              responses: { "200": { description: "Server metadata" } },
            },
          },
          "/privacy": {
            get: {
              operationId: "privacyPolicy",
              summary: "Privacy policy",
              responses: { "200": { description: "Privacy policy text" } },
            },
          },
          "/terms": {
            get: {
              operationId: "termsOfService",
              summary: "Terms of Service",
              responses: { "200": { description: "Terms of Service text" } },
            },
          },
          "/docs": {
            get: {
              operationId: "documentation",
              summary: "Connector setup and examples",
              responses: { "200": { description: "Public documentation page" } },
            },
          },
          "/llms.txt": {
            get: {
              operationId: "llmsSummary",
              summary: "LLM-friendly Markdown overview",
              responses: { "200": { description: "Markdown summary for AI crawlers and agents" } },
            },
          },
          "/llms-full.txt": {
            get: {
              operationId: "llmsFullSpec",
              summary: "LLM-friendly complete Markdown specification",
              responses: {
                "200": { description: "Complete Markdown specification of tools and 18 sectors" },
              },
            },
          },
          "/ogp.png": {
            get: {
              operationId: "openGraphImage",
              summary: "1200x630 Open Graph preview image",
              responses: { "200": { description: "PNG Open Graph card" } },
            },
          },
        },
      });
  });

  // Privacy policy endpoint — serves the full trilingual policy inline (no summary
  // placeholder, no external link for the body). The canonical text lives in
  // src/privacy/policy.ts; docs/privacy/*.md is the human-facing mirror.
  // 文面の確定は行政書士・人間レビューが必須 (AGENTS.md の免責境界)。
  app.get("/privacy", (req: Request, res: Response) => {
    if (req.accepts(["text/plain", "text/html"]) === "text/html") {
      const rendered = renderPolicyPageWithCsp(
        "SSW Compass — プライバシーポリシー / Privacy Policy",
        PRIVACY_POLICY_TEXT,
      );
      res
        .status(200)
        .set("Cache-Control", "public, max-age=86400")
        .set("Content-Security-Policy", rendered.csp)
        .type("text/html; charset=utf-8")
        .send(rendered.html);
      return;
    }
    res
      .status(200)
      .set("Cache-Control", "public, max-age=86400")
      .type("text/plain; charset=utf-8")
      .send(`${PRIVACY_POLICY_TEXT}\n`);
  });

  // Public documentation URL required by the Anthropic Software Directory
  // Policy / Connectors Directory submission form: a stable page with setup
  // steps and at least 3 example prompts a reviewer can test unaided.
  app.get("/docs", (_req: Request, res: Response) => {
    const rendered = renderDocsPageWithCsp();
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .set("Content-Security-Policy", rendered.csp)
      .type("text/html; charset=utf-8")
      .send(rendered.html);
  });

  // Terms of Service (see src/terms/policy.ts). Distinct from /privacy per
  // directory submission guidance; termsOfService in the Server Card points here.
  app.get("/terms", (req: Request, res: Response) => {
    if (req.accepts(["text/plain", "text/html"]) === "text/html") {
      const rendered = renderPolicyPageWithCsp(
        "SSW Compass — 利用規約 / Terms of Service",
        TERMS_OF_SERVICE_TEXT,
      );
      res
        .status(200)
        .set("Cache-Control", "public, max-age=86400")
        .set("Content-Security-Policy", rendered.csp)
        .type("text/html; charset=utf-8")
        .send(rendered.html);
      return;
    }
    res
      .status(200)
      .set("Cache-Control", "public, max-age=86400")
      .type("text/plain; charset=utf-8")
      .send(`${TERMS_OF_SERVICE_TEXT}\n`);
  });

  app.get("/.well-known/mcp.json", (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=300")
      .type("application/json")
      .json(buildServerCard());
  });

  app.get("/.well-known/mcp-server-card.json", (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=300")
      .type("application/json")
      .json(buildServerCard());
  });

  // ADR-013: resolveAuth resolves Free/Pro/Business tier from optional JWT.
  // No token → anonymous Free. Invalid token → 401.
  // Applied to POST /mcp only; health and .well-known remain public.
  //
  // Stateless Streamable HTTP (sessionIdGenerator: undefined): a fresh server +
  // transport is created per request. Cloud Run scales horizontally and routes
  // requests across the fleet, so in-memory session state cannot be relied upon
  // — Claude's `initialize` and follow-up `tools/list` can land on different
  // instances. Stateless mode makes every request self-contained, which is the
  // correct model for serverless. No `mcp-session-id` is issued.
  // 同一の MCP ハンドラを複数パスで提供する。/mcp が正本、/v1/mcp は安定エイリアス。
  // The same MCP handler is served on multiple paths; /mcp is canonical, /v1/mcp is a
  // stable alias (clients may register either resource URL).
  // Handler MCP yang sama disajikan di beberapa path; /mcp kanonik, /v1/mcp adalah alias.
  const MCP_PATHS = ["/mcp", "/v1/mcp"];
  const handleMcpPost = async (req: Request, res: Response): Promise<void> => {
    const rpcBody = recordBody(req.body);
    const rpcMethod = bodyMethod(req.body);
    const rpcParams = recordBody(rpcBody?.["params"]);
    const rpcClientInfo = rpcMethod === "initialize" ? recordBody(rpcParams?.["clientInfo"]) : null;
    logger.info(
      {
        event: "mcp_post_request",
        method: rpcMethod ?? null,
        bodyProtocolVersion:
          typeof rpcParams?.["protocolVersion"] === "string" ? rpcParams["protocolVersion"] : null,
        headerProtocolVersion: req.header("MCP-Protocol-Version") ?? null,
        accept: req.header("Accept") ?? null,
        hasMcpMethodHeader: req.header("Mcp-Method") !== undefined,
        hasMcpSessionId: req.header("Mcp-Session-Id") !== undefined,
        resourceUri:
          rpcMethod === "resources/read" && typeof rpcParams?.["uri"] === "string"
            ? rpcParams["uri"].slice(0, 128)
            : null,
        clientInfoName:
          typeof rpcClientInfo?.["name"] === "string" ? rpcClientInfo["name"].slice(0, 64) : null,
        clientInfoVersion:
          typeof rpcClientInfo?.["version"] === "string"
            ? rpcClientInfo["version"].slice(0, 32)
            : null,
        userAgent: req.header("User-Agent")?.slice(0, 80) ?? null,
      },
      "mcp_post_request",
    );
    if (!validateMcpRoutingHeaders(req, res)) {
      return;
    }
    if (handleServerDiscover(req, res)) {
      return;
    }
    if (!enforceScopes(req, res)) {
      return;
    }
    const isRcProtocol = req.header("MCP-Protocol-Version")?.trim() === RC_PROTOCOL_VERSION;
    normalizeRcProtocolVersionForSdk(req);
    const authCtx = (req as AuthedRequest).authContext ?? ANONYMOUS_AUTH_CONTEXT;
    const cacheMetadata = cacheableListReadMetadata(rpcMethod, authCtx);
    const shouldWrapRcResult = isRcProtocol && rpcMethod !== "initialize";
    if (cacheMetadata !== null || shouldWrapRcResult) {
      installCacheMetaResponseWrapper(res, cacheMetadata, shouldWrapRcResult);
    }
    const server = createMcpServer({ includeProTools: canListProTools(authCtx) });
    // Stateless: the SDK requires sessionIdGenerator to be explicitly undefined.
    // Its type is `sessionIdGenerator?: () => string`, so exactOptionalPropertyTypes
    // rejects `{ sessionIdGenerator: undefined }`; use a narrow cast around the SDK
    // option shape rather than weakening app code types.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    } as unknown as ConstructorParameters<typeof StreamableHTTPServerTransport>[0]);
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      // @ts-expect-error: SDK Transport interface declares onclose?: () => void,
      // but StreamableHTTPServerTransport implements onclose as (() => void) | undefined.
      // Under exactOptionalPropertyTypes:true these are incompatible. SDK type bug.
      await server.connect(transport);
      await runWithAuthContext(authCtx, () => transport.handleRequest(req, res, req.body));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "unknown";
      logger.error({ err: message, path: req.path }, "mcp_request_failed");
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null,
        });
      }
    }
  };
  const applyMcpCorsHeaders = (req: Request, res: Response): void => {
    const origin = req.header("Origin");
    if (origin !== undefined && ALLOWED_MCP_ORIGINS.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader(
      "Access-Control-Expose-Headers",
      "MCP-Protocol-Version, Mcp-Session-Id, Retry-After",
    );
  };
  app.options(MCP_PATHS, validateMcpOrigin, (req: Request, res: Response) => {
    applyMcpCorsHeaders(req, res);
    res
      .status(204)
      .set("Allow", "POST, OPTIONS")
      .set("Access-Control-Allow-Methods", "POST, OPTIONS")
      .set(
        "Access-Control-Allow-Headers",
        "Accept, Content-Type, Authorization, Last-Event-Id, MCP-Protocol-Version, Mcp-Session-Id, Mcp-Method, Mcp-Name",
      )
      .end();
  });
  app.post(
    MCP_PATHS,
    validateMcpOrigin,
    (req: Request, res: Response, next: NextFunction) => {
      applyMcpCorsHeaders(req, res);
      next();
    },
    resolveAuth,
    handleMcpPost,
  );

  // Stateless mode does not maintain server-initiated SSE streams or sessions,
  // so GET (stream) and DELETE (session teardown) are not applicable.
  const methodNotAllowed = (_req: Request, res: Response): void => {
    res
      .status(405)
      .set("Allow", "POST")
      .json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method Not Allowed: use POST for stateless MCP" },
        id: null,
      });
  };

  app.get(MCP_PATHS, methodNotAllowed);
  app.delete(MCP_PATHS, methodNotAllowed);

  return app;
}

/**
 * 制度変動データセットが陳腐化していれば起動時に warning を出す。
 * Warns at startup when the curated law-updates dataset is stale.
 * Memperingatkan saat startup bila dataset pembaruan peraturan sudah basi.
 */
function warnIfLawUpdatesStale(): void {
  if (isLawUpdatesDatasetStale()) {
    logger.warn(
      {
        event: "law_updates_dataset_stale",
        reviewed_date: LAW_UPDATES_DATASET_REVIEWED_DATE,
        age_days: lawUpdatesDatasetAgeDays(),
      },
      "law_updates_dataset_stale — docs/law-updates-maintenance-runbook.md を参照して更新してください",
    );
  }
}

type GracefulShutdownServer = {
  close(callback: (err?: Error) => void): void;
};

type ProcessExit = (code: number) => never;

/**
 * HTTP drain と OTel flush を順番に実行するシャットダウンハンドラを作る。
 * Creates a shutdown handler that drains HTTP first, then flushes OTel.
 * Membuat handler shutdown yang mengosongkan HTTP dulu, lalu flush OTel.
 */
export function createGracefulShutdownHandler({
  httpServer,
  shutdownOtel = getRegisteredSdkShutdown(),
  exitProcess = process.exit,
}: {
  httpServer: GracefulShutdownServer;
  shutdownOtel?: () => Promise<void>;
  exitProcess?: ProcessExit;
}): (signal: string) => void {
  let shutdownStarted = false;

  async function flushOtelAndExit(exitCode: number): Promise<void> {
    try {
      await shutdownOtel();
      logger.info("otel_sdk_flushed");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error({ err: message }, "otel_sdk_shutdown_error");
    }
    exitProcess(exitCode);
  }

  return (signal: string): void => {
    if (shutdownStarted) {
      logger.info({ signal }, "graceful_shutdown_already_started");
      return;
    }
    shutdownStarted = true;
    logger.info({ signal }, "graceful_shutdown_started");
    try {
      httpServer.close((err?: Error) => {
        if (err !== undefined) {
          logger.error({ err: err.message }, "http_server_close_error");
          void flushOtelAndExit(1);
          return;
        }
        logger.info("http_server_closed");
        void flushOtelAndExit(0);
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error({ err: message }, "http_server_close_error");
      void flushOtelAndExit(1);
    }
    // Cloud Run 側の猶予期限に任せ、アプリ内タイマーで処理中リクエストを切らない。
    // Let Cloud Run enforce the hard deadline; do not cut active requests locally.
    // Biarkan Cloud Run menegakkan batas keras; jangan memutus request aktif secara lokal.
  };
}

export async function startServer(port?: number): Promise<void> {
  // 可観測性: 有効時のみ OTel NodeSDK を起動 (span を実際にエクスポート)。
  await initOtelSdk();
  const app = createApp();
  warnIfLawUpdatesStale();
  const resolvedPort = port ?? Number(process.env["PORT"] ?? DEFAULT_PORT);
  const httpServer = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(resolvedPort, () => {
      logger.info({ port: resolvedPort, service: "ssw-mcp" }, "server_listening");
      resolve(s);
    });
  });

  // Bug 3 fix: Express と OTel SDK を協調してシャットダウンする。
  // Cloud Run は SIGTERM 後に一定時間を与えてからコンテナを強制終了するため、
  // インフライトリクエストを処理してから OTel を flush し、最後に exit する。
  // Coordinate Express and OTel SDK shutdown on SIGTERM/SIGINT.
  // Cloud Run sends SIGTERM and waits; drain in-flight requests first, then flush OTel.
  // Cloud Run mengirim SIGTERM; selesaikan permintaan yang ada, lalu flush OTel.
  const gracefulShutdown = createGracefulShutdownHandler({ httpServer });

  process.once("SIGTERM", () => {
    gracefulShutdown("SIGTERM");
  });
  process.once("SIGINT", () => {
    gracefulShutdown("SIGINT");
  });
}

export function checkIsMainModule(): boolean {
  const entry = process.argv[1];
  if (entry === undefined || entry.length === 0) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return import.meta.url === pathToFileURL(resolve(entry)).href;
  }
}

if (checkIsMainModule()) {
  startServer().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : "unknown";
    logger.fatal({ err: message }, "server_start_failed");
    process.exit(1);
  });
}
