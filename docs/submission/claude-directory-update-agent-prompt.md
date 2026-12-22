# Claude Directory & Glama Admin 更新用ブラウザエージェント指示書

> **目的**: 既に公開済みの Claude Connectors Directory 掲載ページ（`c10c05fe-6953-4da6-9ccb-b767af164677`）を旧日本語専用名 `特定技能ビザ手続コンパス` から英日併記 `Japan Visa & SSW Compass (特定技能・在留資格コンパス)` へ更新し、あわせて Glama Admin で `GLAMA_CLAIM_TOKEN` と Trust Center URL を設定するためのコピー＆ペースト用指示書です。

---

## Appendix A: Claude Connectors Directory 更新用プロンプト（そのままブラウザエージェントへ貼り付け）

```text
You are updating our live Anthropic Claude Connectors Directory listing for "Japan Visa & SSW Compass".

Target URLs:
- Management Console: https://claude.ai/directory/manage
- Public Listing: https://claude.ai/directory/c10c05fe-6953-4da6-9ccb-b767af164677
- MCP Endpoint: https://mcp.ssw-compass.jp/mcp
- Documentation: https://mcp.ssw-compass.jp/docs
- Privacy Policy: https://mcp.ssw-compass.jp/privacy
- Terms of Service: https://mcp.ssw-compass.jp/terms
- Security / Trust Center: https://mcp.ssw-compass.jp/security
- Support Email: info@sugu-kuru.co.jp

Safety & Access Rules:
1. If you are redirected to a login screen, 2FA prompt, Cloudflare challenge, or CAPTCHA, STOP immediately and ask the human user to sign in with the owner account (info@sugu-kuru.co.jp) or complete the verification directly. Do NOT attempt to solve or bypass any CAPTCHA or anti-bot gate.
2. Do NOT delete the connector, change auth settings away from "No auth / None", or modify unrelated connectors.
3. Do NOT click the final Save / Submit button until you show the human user a clear before/after diff summary and receive confirmation (unless the user explicitly instructed you to auto-submit).

Step 1 — Inspect & Record Baseline
Open https://claude.ai/directory/manage, locate connector ID c10c05fe-6953-4da6-9ccb-b767af164677 (currently titled "特定技能ビザ手続コンパス"), and record:
- Current Display Name / Title
- Current Tagline / Short Description
- Current Full Description
- Current Category / Tags
- Current Screenshots (count and language)
- Current Install count / Usage analytics / Review status (if shown)

Step 2 — Prepare Updated Metadata (Do NOT submit yet)
Update the form fields to the following exact values:
- Display Name:
  Japan Visa & SSW Compass (特定技能・在留資格コンパス)
  (Fallback ONLY if the field enforces a character limit under 45 chars: Japan Visa & SSW Compass)
- Tagline (79 chars, <= 80):
  Japan work & SSW visa guide: 19 sectors, 2026 ISA fees, checklists & deadlines.
- Description (<= 400 chars):
  Independent, primary-source (*.go.jp) guide for Japanese visas—Specified Skilled Worker (特定技能 19 sectors), Engineer/Specialist (技人国), Student 28h check, 2026 ISA fees & 2027 Ikusei Shuro. 6 free read-only tools + interactive MCP Apps UIs: procedure routing, checklists, 20-case deadline audits, compatibility & law updates. Info only; not legal advice; zero PII.
- Website / Docs URL: https://mcp.ssw-compass.jp/docs
- Privacy Policy URL: https://mcp.ssw-compass.jp/privacy
- Terms of Service URL: https://mcp.ssw-compass.jp/terms
- Support Contact: info@sugu-kuru.co.jp
- Categories (choose best matching options available in the portal):
  Legal & Compliance, Productivity (and Language & Communication if multi-select allows 3)
- Auth Type: None / Anonymous (must stay read-only, 6 public tools visible)

Step 3 — Screenshots Check
- Keep 3 to 5 PNG screenshots (minimum 1200px wide; no video/GIF).
- Reference local files under `docs/screenshots/` (manifest: `docs/screenshots/manifest.json`).
- Note in your report whether the currently uploaded screenshots are all Japanese-only; recommend replacing 2–3 with English UI screenshots when English captures are ready.

Step 4 — Confirm Before Saving
Present a table comparing BEFORE vs AFTER for every changed field plus the baseline analytics from Step 1, then pause and ask the user for confirmation before clicking Save / Submit for Review.
```

---

## Appendix B: Glama Admin 設定手順（`GLAMA_CLAIM_TOKEN` & Trust Center）

1. ブラウザで [Glama Connector ページ](https://glama.ai/mcp/connectors/jp.co.sugu-kuru/ssw-compass) を開き、オーナーアカウントでサインインします（すでに `Ownership verified` かつ `Apps` フィルタ掲載済み）。
2. Connector Admin / Settings から **Ownership verification token（`GLAMA_CLAIM_TOKEN`）** を取得します。
   - **重要**: 取得したトークン値はチャット・Git・公開ドキュメントに貼らないでください。
   - Cloud Run 本番サービス `ssw-mcp-prod` の環境変数または Secret Manager（Terraform `glama_claim_token`）へ設定し、`https://mcp.ssw-compass.jp/.well-known/glama.json` が `HTTP 200` を返すことを確認します。
3. Glama Connector Admin の **Trust Center URL** に以下を設定します：
   - `https://mcp.ssw-compass.jp/security`
4. あわせて [Glama Server ページ](https://glama.ai/mcp/servers/@SUGUKURU-CO-LTD/ssw-compass)（GitHub ミラー側）で **Claim** ボタンをクリックし、`SUGUKURU-CO-LTD/ssw-compass` に同期済みの `glama.json`（メンテナー: `kabebe`, `sugukurukabe`）による所有権認証を完了してください。
5. 設定後、Glama の再クロール（Refresh）を実行し、TDQS スコアと最新 README（`v2.3.0`）が反映されたことを確認します。

---

## Appendix C: 確認済みリンク一覧（提出フォーム共通）

| 項目 | URL / 値 |
| --- | --- |
| App Name | `Japan Visa & SSW Compass (特定技能・在留資格コンパス)` |
| Registry ID | `jp.co.sugu-kuru/ssw-compass` (`v2.3.0`) |
| MCP Endpoint | `https://mcp.ssw-compass.jp/mcp` |
| Docs | `https://mcp.ssw-compass.jp/docs` |
| Privacy | `https://mcp.ssw-compass.jp/privacy` |
| Terms | `https://mcp.ssw-compass.jp/terms` |
| Security / Trust Center | `https://mcp.ssw-compass.jp/security` |
| Sitemap | `https://mcp.ssw-compass.jp/sitemap.xml` |
| Support Email | `info@sugu-kuru.co.jp` |
| Icon (512px PNG) | `https://mcp.ssw-compass.jp/.well-known/icon-512.png` |
| Claude Directory Listing | `https://claude.ai/directory/c10c05fe-6953-4da6-9ccb-b767af164677` |
| Glama Connector | `https://glama.ai/mcp/connectors/jp.co.sugu-kuru/ssw-compass` |
| Glama Server | `https://glama.ai/mcp/servers/@SUGUKURU-CO-LTD/ssw-compass` |
| Public GitHub | `https://github.com/SUGUKURU-CO-LTD/ssw-compass` |
