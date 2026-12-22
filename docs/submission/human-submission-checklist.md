# Human Submission Checklist / 人間による提出チェックリスト

This repository contains the submission artifacts and verification steps. Final portal submission must be completed by an authenticated human account in each vendor portal.

## Shared Values (`v2.2.1`)

- App name: `Japan Visa & SSW Compass` (`jp.co.sugu-kuru/ssw-compass`)
- Production MCP endpoint: `https://mcp.ssw-compass.jp/mcp`
- Server Card: `https://mcp.ssw-compass.jp/.well-known/mcp.json` (and `/.well-known/mcp-server-card.json`)
- AI Catalog (SEP-2127): `https://mcp.ssw-compass.jp/.well-known/ai-catalog.json`
- OpenAI manifest: `https://mcp.ssw-compass.jp/.well-known/ai-plugin.json`
- OpenAI domain challenge: `https://mcp.ssw-compass.jp/.well-known/openai-apps-challenge` (`OPENAI_APPS_CHALLENGE_TOKEN`)
- OpenAPI document: `https://mcp.ssw-compass.jp/.well-known/openapi.json`
- Documentation page (setup + example prompts): `https://mcp.ssw-compass.jp/docs`
- LLM documentation: `https://mcp.ssw-compass.jp/llms.txt` and `https://mcp.ssw-compass.jp/llms-full.txt`
- Open Graph image (1200×630 PNG): `https://mcp.ssw-compass.jp/ogp.png`
- Privacy policy: `https://mcp.ssw-compass.jp/privacy`
- Terms of Service: `https://mcp.ssw-compass.jp/terms`
- Support email: `info@sugu-kuru.co.jp`
- Operator: `スグクル株式会社 (SUGUKURU CO., LTD.)`
- License: `Apache-2.0`
- Logo (self-hosted PNG + vector SVG): `https://mcp.ssw-compass.jp/.well-known/icon-512.png` (`assets/logo/ssw-compass-icon-512.png`) and `assets/logo.svg`
- Screenshots: the 5 PNG files listed in `docs/screenshots/manifest.json` (all 1200px wide)

## Positioning Text

Use this short description where the form asks for an app summary:

`SSW Compass provides official-source-grounded information for Japanese Specified Skilled Worker (特定技能) visa procedures. It offers six anonymous, read-only tools for search, procedure classification, deadlines, document checklists, law updates, and zairyu compatibility — with 6 interactive public MCP Apps UIs and A2UI v1.0 payloads. Information only; not legal advice; no personal identifiers accepted.`

## Anthropic Connector Submission

1. Log in to the Anthropic connector submission dashboard with the owner account (`info@sugu-kuru.co.jp`).
2. Enter the MCP endpoint (`https://mcp.ssw-compass.jp/mcp`) and Server Card URL (`https://mcp.ssw-compass.jp/.well-known/mcp.json`).
3. Confirm that `auth.type` is `none` for anonymous read-only review.
4. Upload 3–5 PNG screenshots. Use the 5 files from `docs/screenshots/` and copy the paired prompt text from `docs/screenshots/manifest.json`.
5. Do not upload a demo video or GIF for Anthropic Directory review; current guidance accepts PNG carousel screenshots only.
6. Include `docs/submission/reviewer-instructions.md` as reviewer notes.
7. Submit only after the portal preview shows the 6 read-only tools (and 6 public UIs + A2UI v1.0) and no Pro tools for anonymous access.

## OpenAI Apps Submission

1. Configure `OPENAI_APPS_CHALLENGE_TOKEN` in Cloud Run prod before domain verification so `GET /.well-known/openai-apps-challenge` returns `200 text/plain`.
2. Log in to the OpenAI Apps submission dashboard with the owner account.
3. Use `https://mcp.ssw-compass.jp/mcp`, `/.well-known/ai-plugin.json`, and `/.well-known/openapi.json`.
4. Confirm the manifest shows `auth.type: "none"`, `contact_email: "info@sugu-kuru.co.jp"`, `legal_info_url: "https://mcp.ssw-compass.jp/terms"`, and the 512px logo URL.
5. Upload screenshots from `docs/screenshots/` and add the reviewer notes from `docs/submission/reviewer-instructions.md`.
6. Confirm all 6 anonymous read-only tools render widgets (`openai/outputTemplate` -> `ui://compass/<feature>/1.0.0.html`) with strict CSP intact and zero in-widget checkout UI.

## Google Antigravity / Cursor / Official MCP Registry

1. **Google Antigravity**: Verify `agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass` installs `plugin.json`, `mcp_config.json`, `assets/logo.svg`, `skills/ssw-visa-compass/SKILL.md`, and `rules/AGENTS.md`. Verify `aux_pane` / `global` entrypoints open cleanly.
2. **Cursor Marketplace**: Verify `.cursor-plugin/plugin.json` (`publisher: "sugukuru"`, `./mcp.json`).
3. **Official MCP Registry**: Published `server.json` (`jp.co.sugu-kuru/ssw-compass`, `version: "2.2.1"`, `isLatest: true`) via HTTP domain verification (`https://sugu-kuru.co.jp/.well-known/mcp-registry-auth`).

## Pro / OAuth Reviewer Notes (Gated Off by Default)

- Anonymous users see only the 6 read-only Free tools.
- Pro routes (`/pro*`, `/billing*`, `/oauth*`, `/.well-known/oauth-*`) are disabled (`404`) by default unless `SSW_PRO_ROUTES_ENABLED="true"` is explicitly enabled.
- When enabled, Pro tools (`prepare_document_package`, `submit_gyoseishoshi_approval`, `get_package_status`) remain protected by OAuth scope checks, `gyoseishoshi_verified`, explicit OAuth `redirect_uri` allowlisting, and HITL gates.

## Human-Only Remainder

Before clicking submit:

- [x] Deploy `v2.2.1` to production (`ssw-mcp-prod-00080-hfc`, `537c1bb`) and verify all URLs in "Shared Values" return `200` (with Cloudflare Bot Fight Mode **OFF**).
- [x] Official MCP Registry updated to `v2.2.1` (`isLatest: true`, `2026-12-22`).
- [x] OpenAI plugin ZIP `v2.2.1` (`scripts/package-openai-plugin.mjs`) sanitized and uploaded by owner (`2026-12-22`).
- [ ] Verify anonymous `tools/list` (6 tools) and representative calls in Claude Web/Desktop, ChatGPT, and Google Antigravity, and complete Anthropic directory portal submission.
- [ ] Confirm the 19 designated sectors model (18 active including `リネンサプライ` / linen supply and `物流倉庫` / logistics warehouse [11 SSW-2 fields vs 7 SSW-1-only fields], plus `資源循環` / resource circulation pending appendix/table 3) matches the latest ISA notices.
- [x] Repository `https://github.com/SUGUKURU-CO-LTD/ssw-compass` is `PUBLIC` (synced at `717ae24` with Dependabot alerts reduced 241 → 10, 0 critical).
