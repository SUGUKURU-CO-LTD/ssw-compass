import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Express, Request, Response } from "express";

const RESOURCE_URL = "https://mcp.ssw-compass.jp/mcp";
const TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60;
const ALLOWED_SCOPES = new Set(["compass:read", "compass:draft", "compass:approve"]);

type BillingPlan = "monthly" | "yearly";

type SignedAuthCode = {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  scope: string;
  iat: number;
  exp: number;
};

const EXACT_ALLOWED_OAUTH_REDIRECT_URIS = new Set([
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
  "https://chatgpt.com/connector_platform_oauth_redirect",
]);

export function isAllowedOAuthRedirectUri(raw: string): boolean {
  if (EXACT_ALLOWED_OAUTH_REDIRECT_URIS.has(raw)) {
    return true;
  }
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

function env(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value.length === 0 ? undefined : value;
}

function baseUrl(): string {
  return env("COMPASS_PUBLIC_BASE_URL") ?? "https://mcp.ssw-compass.jp";
}

function proUrl(): string {
  return `${baseUrl()}/pro`;
}

function stripePriceId(plan: BillingPlan): string | undefined {
  return plan === "yearly" ? env("STRIPE_PRO_YEARLY_PRICE_ID") : env("STRIPE_PRO_MONTHLY_PRICE_ID");
}

function base64UrlJson(value: object): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function jwtSecret(): string {
  const secret = env("SSW_JWT_SECRET");
  if (secret === undefined) throw new Error("SSW_JWT_SECRET is required for OAuth token issuance.");
  return secret;
}

function signHs256(payload: object, secret: string): string {
  const header = base64UrlJson({ alg: "HS256", typ: "JWT" });
  const body = base64UrlJson(payload);
  const signature = createHmac("sha256", Buffer.from(secret, "utf8"))
    .update(`${header}.${body}`)
    .digest("base64url");
  return `${header}.${body}.${signature}`;
}

function signAuthCode(code: SignedAuthCode): string {
  return signHs256(code, jwtSecret());
}

function verifyAuthCode(code: string): SignedAuthCode | null {
  const [header, body, signature] = code.split(".");
  if (header === undefined || body === undefined || signature === undefined) return null;
  const expected = createHmac("sha256", Buffer.from(jwtSecret(), "utf8"))
    .update(`${header}.${body}`)
    .digest("base64url");
  const signatureBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }
  const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as unknown;
  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (
    typeof record["client_id"] !== "string" ||
    typeof record["redirect_uri"] !== "string" ||
    typeof record["code_challenge"] !== "string" ||
    typeof record["scope"] !== "string" ||
    typeof record["iat"] !== "number" ||
    typeof record["exp"] !== "number"
  ) {
    return null;
  }
  if (record["exp"] < Math.floor(Date.now() / 1000)) return null;
  return {
    client_id: record["client_id"],
    redirect_uri: record["redirect_uri"],
    code_challenge: record["code_challenge"],
    scope: record["scope"],
    iat: record["iat"],
    exp: record["exp"],
  };
}

function verifiedClientIds(): Set<string> {
  return new Set(
    (env("SSW_OAUTH_VERIFIED_CLIENT_IDS") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value.length > 0),
  );
}

function sanitizeScope(scope: string | undefined): string {
  const requested = (scope ?? "compass:read compass:draft compass:approve").split(/\s+/);
  return requested.filter((value) => ALLOWED_SCOPES.has(value)).join(" ");
}

function pkceS256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function issueAccessToken(input: { clientId: string; scope: string }): string {
  const now = Math.floor(Date.now() / 1000);
  const verified = verifiedClientIds().has(input.clientId);
  return signHs256(
    {
      sub: `oauth:${input.clientId}`,
      tier: verified ? "pro" : "free",
      gyoseishoshi_verified: verified,
      auth_source: "oauth_client_credentials",
      scope: input.scope,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
      iss: baseUrl(),
      aud: RESOURCE_URL,
      jti: randomBytes(16).toString("base64url"),
    },
    jwtSecret(),
  );
}

async function stripeRequest(
  path: string,
  body: URLSearchParams,
): Promise<Record<string, unknown>> {
  const key = env("STRIPE_SECRET_KEY");
  if (key === undefined) throw new Error("STRIPE_SECRET_KEY is not configured.");
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": "2026-05-27.dahlia",
    },
    body,
  });
  const payload = (await response.json()) as unknown;
  if (!response.ok) {
    throw new Error(`Stripe request failed with status ${response.status}`);
  }
  return typeof payload === "object" && payload !== null
    ? (payload as Record<string, unknown>)
    : {};
}

function renderProPage(): string {
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SSW Compass Pro | 行政書士レビューに進める特定技能 MCP</title>
</head>
<body>
  <header>
    <p>SSW Compass Pro</p>
    <h1>特定技能の確認作業を、一次情報と承認証跡で短くする。</h1>
    <p>Free は匿名の一般情報。Pro は行政書士・登録支援機関・派遣会社のレビュー作業向けに、書類パッケージ CSV、承認 MRTR、監査証跡を提供します。</p>
    <p lang="en">Free remains anonymous general information. Pro adds document package CSVs, gyoseishoshi approval round-trips, and audit evidence for contracted workflows.</p>
  </header>
  <main>
    <section aria-labelledby="value">
      <h2 id="value">Pro でできること / What Pro Adds</h2>
      <ul>
        <li>申請区分・分野別の入管参考様式リンクと記入値 CSV を生成します。</li>
        <li>行政書士承認を MRTR で明示し、WORM 監査証跡に残します。</li>
        <li>生成中・失敗・完了の package status と短期署名 URL を確認できます。</li>
      </ul>
    </section>
    <section aria-labelledby="pricing">
      <h2 id="pricing">料金 / Pricing</h2>
      <p>Pro Monthly: ¥29,800 / month. Pro Yearly: ¥298,000 / year.</p>
      <form action="/billing/checkout" method="post">
        <button name="plan" value="monthly" type="submit">月額で申し込む / Start Monthly</button>
        <button name="plan" value="yearly" type="submit">年額で申し込む / Start Yearly</button>
      </form>
      <p>契約後、行政書士番号または組織内レビュー経路を確認して OAuth token を有効化します。</p>
    </section>
    <section aria-labelledby="boundary">
      <h2 id="boundary">境界 / Legal Boundary</h2>
      <p>SSW Compass は一般情報の提供のみです。法律相談、代理提出、官公署への申請代行は行いません。入管様式 PDF は改変せず、値 CSV と公式リンクのみを提供します。</p>
      <p>個人名、在留カード番号、パスポート番号、マイナンバー、完全な生年月日は入力しないでください。</p>
    </section>
    <section aria-labelledby="oauth">
      <h2 id="oauth">OAuth / MCP 接続</h2>
      <p>Protected Resource Metadata: <a href="/.well-known/oauth-protected-resource">/.well-known/oauth-protected-resource</a></p>
      <p>Authorization Server Metadata: <a href="/.well-known/oauth-authorization-server">/.well-known/oauth-authorization-server</a></p>
    </section>
  </main>
  <footer>
    <p>導入相談: <a href="mailto:info@sugu-kuru.co.jp">info@sugu-kuru.co.jp</a> / <a href="/privacy">Privacy</a></p>
  </footer>
</body>
</html>`;
}

export function installProRoutes(app: Express): void {
  app.get("/", (_req: Request, res: Response) => {
    res.redirect(302, "/pro");
  });

  app.get(["/pro", "/upgrade"], (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=300")
      .set(
        "Content-Security-Policy",
        "default-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; connect-src 'none'",
      )
      .type("text/html; charset=utf-8")
      .send(renderProPage());
  });

  app.post("/billing/checkout", async (req: Request, res: Response) => {
    try {
      const plan = req.body?.["plan"] === "yearly" ? "yearly" : "monthly";
      const priceId = stripePriceId(plan);
      if (priceId === undefined) {
        res.redirect(302, "mailto:info@sugu-kuru.co.jp?subject=SSW%20Compass%20Pro");
        return;
      }
      const body = new URLSearchParams({
        mode: "subscription",
        success_url: `${proUrl()}?checkout=success`,
        cancel_url: `${proUrl()}?checkout=cancelled`,
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
      });
      const session = await stripeRequest("checkout/sessions", body);
      const url = session["url"];
      res.redirect(303, typeof url === "string" ? url : proUrl());
    } catch {
      res.status(503).type("text/plain; charset=utf-8").send("Stripe Checkout is not available.");
    }
  });

  app.post("/billing/portal", async (req: Request, res: Response) => {
    try {
      const customer = typeof req.body?.["customer_id"] === "string" ? req.body["customer_id"] : "";
      if (!/^cus_[A-Za-z0-9]+$/.test(customer)) {
        res.status(400).type("text/plain; charset=utf-8").send("customer_id is required.");
        return;
      }
      const session = await stripeRequest(
        "billing_portal/sessions",
        new URLSearchParams({ customer, return_url: proUrl() }),
      );
      const url = session["url"];
      res.redirect(303, typeof url === "string" ? url : proUrl());
    } catch {
      res
        .status(503)
        .type("text/plain; charset=utf-8")
        .send("Stripe Customer Portal is not available.");
    }
  });

  app.get("/.well-known/oauth-protected-resource", (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .json({
        resource: RESOURCE_URL,
        authorization_servers: [baseUrl()],
        scopes_supported: [...ALLOWED_SCOPES],
        bearer_methods_supported: ["header"],
        resource_documentation: proUrl(),
      });
  });

  app.get("/.well-known/oauth-authorization-server", (_req: Request, res: Response) => {
    res
      .status(200)
      .set("Cache-Control", "public, max-age=3600")
      .json({
        issuer: baseUrl(),
        authorization_endpoint: `${baseUrl()}/oauth/authorize`,
        token_endpoint: `${baseUrl()}/oauth/token`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code"],
        code_challenge_methods_supported: ["S256"],
        scopes_supported: [...ALLOWED_SCOPES],
        token_endpoint_auth_methods_supported: ["none"],
      });
  });

  app.get("/oauth/authorize", (req: Request, res: Response) => {
    const clientId = typeof req.query["client_id"] === "string" ? req.query["client_id"] : "";
    const redirectUri =
      typeof req.query["redirect_uri"] === "string" ? req.query["redirect_uri"] : "";
    const challenge =
      typeof req.query["code_challenge"] === "string" ? req.query["code_challenge"] : "";
    const method = req.query["code_challenge_method"];
    const state = typeof req.query["state"] === "string" ? req.query["state"] : undefined;
    if (
      clientId.length === 0 ||
      redirectUri.length === 0 ||
      challenge.length === 0 ||
      method !== "S256"
    ) {
      res.status(400).type("text/plain; charset=utf-8").send("Invalid OAuth request.");
      return;
    }
    if (!isAllowedOAuthRedirectUri(redirectUri)) {
      res.status(400).type("text/plain; charset=utf-8").send("Invalid redirect_uri.");
      return;
    }
    const now = Math.floor(Date.now() / 1000);
    const code = signAuthCode({
      client_id: clientId,
      redirect_uri: redirectUri,
      code_challenge: challenge,
      scope: sanitizeScope(typeof req.query["scope"] === "string" ? req.query["scope"] : undefined),
      iat: now,
      exp: now + 10 * 60,
    });
    const callback = new URL(redirectUri);
    callback.searchParams.set("code", code);
    if (state !== undefined) callback.searchParams.set("state", state);
    res.redirect(302, callback.toString());
  });

  app.post("/oauth/token", (req: Request, res: Response) => {
    const grantType = typeof req.body?.["grant_type"] === "string" ? req.body["grant_type"] : "";
    const code = typeof req.body?.["code"] === "string" ? req.body["code"] : "";
    const verifier =
      typeof req.body?.["code_verifier"] === "string" ? req.body["code_verifier"] : "";
    const redirectUri =
      typeof req.body?.["redirect_uri"] === "string" ? req.body["redirect_uri"] : "";
    if (grantType !== "authorization_code" || code.length === 0 || verifier.length === 0) {
      res.status(400).json({ error: "invalid_request" });
      return;
    }
    const authCode = verifyAuthCode(code);
    if (
      authCode === null ||
      authCode.redirect_uri !== redirectUri ||
      pkceS256(verifier) !== authCode.code_challenge
    ) {
      res.status(400).json({ error: "invalid_grant" });
      return;
    }
    res.status(200).json({
      access_token: issueAccessToken({ clientId: authCode.client_id, scope: authCode.scope }),
      token_type: "Bearer",
      expires_in: TOKEN_TTL_SECONDS,
      scope: authCode.scope,
    });
  });
}
