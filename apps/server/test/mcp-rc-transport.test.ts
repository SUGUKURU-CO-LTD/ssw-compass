import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { handleServerDiscover, validateMcpRoutingHeaders } from "../src/index.js";

function makeReq(input: { body: unknown; headers?: Record<string, string> }): Request {
  return {
    body: input.body,
    header: (name: string) => input.headers?.[name] ?? input.headers?.[name.toLowerCase()],
  } as unknown as Request;
}

function makeRes(): { res: Response; holder: { status?: number; body?: unknown } } {
  const holder: { status?: number; body?: unknown } = {};
  const res = {
    status: (status: number) => {
      holder.status = status;
      return res;
    },
    json: (body: unknown) => {
      holder.body = body;
      return res;
    },
  } as unknown as Response;
  return { res, holder };
}

describe("MCP 2026-07-28 transport adapter", () => {
  it("rejects Mcp-Name mismatches with 400", () => {
    const req = makeReq({
      body: { jsonrpc: "2.0", method: "tools/call", params: { name: "search_visa" } },
      headers: { "Mcp-Method": "tools/call", "Mcp-Name": "classify_procedure" },
    });
    const { res, holder } = makeRes();

    expect(validateMcpRoutingHeaders(req, res)).toBe(false);
    expect(holder.status).toBe(400);
  });

  it("accepts Mcp-Name matching params.uri on resources/read (Claude-User SEP-2243)", () => {
    const req = makeReq({
      body: {
        jsonrpc: "2.0",
        method: "resources/read",
        params: { uri: "ui://compass/search/1.0.0.html" },
      },
      headers: {
        "MCP-Protocol-Version": "2026-07-28",
        "Mcp-Method": "resources/read",
        "Mcp-Name": "ui://compass/search/1.0.0.html",
      },
    });
    const { res } = makeRes();

    expect(validateMcpRoutingHeaders(req, res)).toBe(true);
  });

  it("rejects mismatched Mcp-Name on resources/read with 400", () => {
    const req = makeReq({
      body: {
        jsonrpc: "2.0",
        method: "resources/read",
        params: { uri: "ui://compass/search/1.0.0.html" },
      },
      headers: {
        "Mcp-Method": "resources/read",
        "Mcp-Name": "ui://compass/checklist/1.0.0.html",
      },
    });
    const { res, holder } = makeRes();

    expect(validateMcpRoutingHeaders(req, res)).toBe(false);
    expect(holder.status).toBe(400);
  });

  it("accepts Mcp-Name matching params.ref on completion/complete", () => {
    const req = makeReq({
      body: {
        jsonrpc: "2.0",
        method: "completion/complete",
        params: { ref: { type: "ref/resource", uri: "ssw://catalog/forms/{industry}" } },
      },
      headers: {
        "Mcp-Method": "completion/complete",
        "Mcp-Name": "ssw://catalog/forms/{industry}",
      },
    });
    const { res } = makeRes();

    expect(validateMcpRoutingHeaders(req, res)).toBe(true);
  });

  it("tolerates empty Mcp-Name header on parameterless methods like tools/list", () => {
    const req = makeReq({
      body: { jsonrpc: "2.0", method: "tools/list", params: {} },
      headers: {
        "MCP-Protocol-Version": "2026-07-28",
        "Mcp-Method": "tools/list",
        "Mcp-Name": "   ",
      },
    });
    const { res } = makeRes();

    expect(validateMcpRoutingHeaders(req, res)).toBe(true);
  });

  it("requires Mcp-Method for the RC protocol version", () => {
    const req = makeReq({
      body: { jsonrpc: "2.0", method: "tools/call", params: { name: "search_visa" } },
      headers: { "MCP-Protocol-Version": "2026-07-28" },
    });
    const { res, holder } = makeRes();

    expect(validateMcpRoutingHeaders(req, res)).toBe(false);
    expect(holder.status).toBe(400);
  });

  it("returns server/discover capabilities including MCP Apps extension", () => {
    const req = makeReq({
      body: { jsonrpc: "2.0", id: 1, method: "server/discover", params: {} },
    });
    const { res, holder } = makeRes();

    expect(handleServerDiscover(req, res)).toBe(true);
    expect(holder.status).toBe(200);
    expect(holder.body).toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      result: {
        serverInfo: { name: "ssw-mcp" },
        capabilities: {
          extensions: {
            "io.modelcontextprotocol/ui": {
              mimeTypes: ["text/html;profile=mcp-app"],
            },
          },
        },
      },
    });
    const result = (holder.body as { result: { capabilities: Record<string, unknown> } }).result;
    expect(result.capabilities["logging"]).toBeUndefined();
  });
});
