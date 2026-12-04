import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/index.js";
import {
  PRIVACY_POLICY_ADDRESS,
  PRIVACY_POLICY_CONTACT,
  PRIVACY_POLICY_LAST_UPDATED,
  PRIVACY_POLICY_OPERATOR,
  PRIVACY_POLICY_TEXT,
  REQUIRED_PRIVACY_SECTIONS,
} from "../../src/privacy/policy.js";

// プレースホルダ/要約配信の痕跡。完全版にはこれらが含まれてはならない。
// Placeholder / summary-delivery markers. The full version must contain none of these.
// Penanda placeholder / pengiriman ringkasan. Versi lengkap tidak boleh memuat ini.
const PLACEHOLDER_MARKERS = [
  "Full trilingual policy",
  "github.com/sugukurukabe/ssw-compass/tree",
  "placeholder",
  "Placeholder",
  "PLACEHOLDER",
  "TODO",
  "TBD",
  "for reference purposes only",
  "参考目的のみ",
];

describe("privacy policy text (full version)", () => {
  it("includes every required trilingual section", () => {
    for (const section of REQUIRED_PRIVACY_SECTIONS) {
      expect(PRIVACY_POLICY_TEXT, `missing section: ${section}`).toContain(section);
    }
  });

  it("contains no placeholder or summary-link markers", () => {
    for (const marker of PLACEHOLDER_MARKERS) {
      expect(PRIVACY_POLICY_TEXT, `placeholder marker present: ${marker}`).not.toContain(marker);
    }
  });

  it("states the 7-year WORM audit retention and PII-not-stored stance", () => {
    expect(PRIVACY_POLICY_TEXT).toContain("7 年");
    expect(PRIVACY_POLICY_TEXT).toContain("7 years");
    expect(PRIVACY_POLICY_TEXT).toContain("7 tahun");
    expect(PRIVACY_POLICY_TEXT).toContain("WORM");
  });

  it("keeps the §19 information-only legal posture without draft/review markers", () => {
    expect(PRIVACY_POLICY_TEXT).toContain("行政書士");
    expect(PRIVACY_POLICY_TEXT).toContain("Gyoseishoshi Act Article 19");
    expect(PRIVACY_POLICY_TEXT).not.toContain("行政書士レビュー要");
    expect(PRIVACY_POLICY_TEXT).not.toContain("Pending gyoseishoshi review");
    expect(PRIVACY_POLICY_TEXT).not.toContain("DRAFT");
    expect(PRIVACY_POLICY_TEXT).toContain(PRIVACY_POLICY_OPERATOR);
    expect(PRIVACY_POLICY_TEXT).toContain(PRIVACY_POLICY_ADDRESS);
  });

  it("includes the contact address and a last-updated date", () => {
    expect(PRIVACY_POLICY_CONTACT).toBe("info@sugu-kuru.co.jp");
    expect(PRIVACY_POLICY_LAST_UPDATED).toBe("2026-12-04");
    expect(PRIVACY_POLICY_TEXT).toContain(PRIVACY_POLICY_CONTACT);
    expect(PRIVACY_POLICY_TEXT).toContain(PRIVACY_POLICY_LAST_UPDATED);
  });
});

describe("GET /privacy", () => {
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

  it("returns 200 text/plain with the full policy body", async () => {
    const res = await fetch(`${baseUrl}/privacy`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    for (const section of REQUIRED_PRIVACY_SECTIONS) {
      expect(body, `endpoint missing section: ${section}`).toContain(section);
    }
    for (const marker of PLACEHOLDER_MARKERS) {
      expect(body, `endpoint placeholder marker present: ${marker}`).not.toContain(marker);
    }
  });

  it("supports Accept: text/html with strict CSP", async () => {
    const res = await fetch(`${baseUrl}/privacy`, { headers: { Accept: "text/html" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const body = await res.text();
    expect(body).toContain("info@sugu-kuru.co.jp");
  });

  it("redirects the root domain landing path to /docs and gates Pro/OAuth routes by default", async () => {
    const res = await fetch(`${baseUrl}/`, { redirect: "manual" });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/docs");

    for (const gated of [
      "/pro",
      "/upgrade",
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-authorization-server",
      "/oauth/authorize",
    ]) {
      const gatedRes = await fetch(`${baseUrl}${gated}`);
      expect(gatedRes.status, gated).toBe(404);
    }
  });
});

describe("Pro & OAuth routes when SSW_PRO_ROUTES_ENABLED=true", () => {
  let proServer: Server;
  let proBaseUrl: string;
  const prevProEnabled = process.env["SSW_PRO_ROUTES_ENABLED"];
  const prevJwtSecret = process.env["SSW_JWT_SECRET"];

  beforeAll(async () => {
    process.env["SSW_PRO_ROUTES_ENABLED"] = "true";
    process.env["SSW_JWT_SECRET"] = "test-oauth-secret-at-least-32-chars!!";
    const app = createApp();
    proServer = await new Promise<Server>((resolve) => {
      const s = app.listen(0, () => resolve(s as Server));
    });
    const { port } = proServer.address() as AddressInfo;
    proBaseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      proServer.close((err) => (err ? reject(err) : resolve()));
    });
    if (prevProEnabled === undefined) {
      delete process.env["SSW_PRO_ROUTES_ENABLED"];
    } else {
      process.env["SSW_PRO_ROUTES_ENABLED"] = prevProEnabled;
    }
    if (prevJwtSecret === undefined) {
      delete process.env["SSW_JWT_SECRET"];
    } else {
      process.env["SSW_JWT_SECRET"] = prevJwtSecret;
    }
  });

  it("redirects / to /pro and serves minimal Pro landing page without collecting PII", async () => {
    const rootRes = await fetch(`${proBaseUrl}/`, { redirect: "manual" });
    expect(rootRes.status).toBe(302);
    expect(rootRes.headers.get("location")).toBe("/pro");

    const res = await fetch(`${proBaseUrl}/pro`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const body = await res.text();
    expect(body).toContain("SSW Compass Pro");
    expect(body).toContain("一般情報の提供");
    expect(body).toContain("info@sugu-kuru.co.jp");
    expect(body).not.toContain("決済");
  });

  it("blocks open redirect in /oauth/authorize and allows only allowlisted redirect_uris", async () => {
    const evilRes = await fetch(
      `${proBaseUrl}/oauth/authorize?client_id=c1&redirect_uri=${encodeURIComponent(
        "https://evil.example/steal",
      )}&code_challenge=abc&code_challenge_method=S256`,
      { redirect: "manual" },
    );
    expect(evilRes.status).toBe(400);

    for (const allowed of [
      "https://claude.ai/api/mcp/auth_callback",
      "https://claude.com/api/mcp/auth_callback",
      "https://chatgpt.com/connector_platform_oauth_redirect",
      "http://127.0.0.1:4321/callback",
      "http://localhost:3000/callback",
    ]) {
      const okRes = await fetch(
        `${proBaseUrl}/oauth/authorize?client_id=c1&redirect_uri=${encodeURIComponent(
          allowed,
        )}&code_challenge=abc&code_challenge_method=S256&state=s1`,
        { redirect: "manual" },
      );
      expect(okRes.status, allowed).toBe(302);
      expect(okRes.headers.get("location"), allowed).toContain(allowed);
    }
  });
});
