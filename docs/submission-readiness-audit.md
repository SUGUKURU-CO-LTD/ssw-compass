# Submission Readiness Audit

> **Date**: 2026-12-22 (`v2.2.1`)
> **Scope**: Anthropic Connectors Directory + OpenAI Apps SDK + Google Antigravity Plugin + Cursor Marketplace + Official MCP Registry
> **Status**: Technical & legal text readiness complete locally — ready for production deploy and portal submission verification

## Readiness Matrix

| ID | Area | Status | Notes |
|---|---|---|---|
| R1 | Privacy policy & Terms (`/privacy`, `/terms`) | Ready | Finalized (`2026-12-04`, `SUGUKURU CO., LTD.`, `info@sugu-kuru.co.jp`), draft markers removed, HTML & plain-text responses supported |
| R2 | Vertex real mode | Ready | Prod returns real-source `*.go.jp` results (`confidence >= 0.7`) |
| R3 | 5 compliant PNG screenshots | Ready | Committed under `docs/screenshots/`, 1200px width, `pnpm run check:submission:strict` passes |
| R4 | Public 6 UIs + Pro 2 UIs (8 total) + A2UI v1.0 | Ready | `ui://compass/<feature>/1.0.0.html` (all `<= 512 KB`, SHA-256 CSP, Trusted Types) + `application/a2ui+json` on `content[1]` |
| R5 | Discovery endpoints & CORS | Ready | `/.well-known/mcp.json`, `/.well-known/mcp-server-card.json`, `/.well-known/ai-catalog.json`, `/.well-known/ai-plugin.json`, `/.well-known/openapi.json`, `/.well-known/openai-apps-challenge`, `/.well-known/icon-*.png` |
| R6 | Multi-host plugin & registry manifests | Ready | `server.json`, `plugin.json`, `mcp_config.json`, `mcp.json`, `.mcp.json`, `.cursor-plugin/plugin.json`, `assets/logo.svg`, `skills/ssw-visa-compass`, `rules/AGENTS.md` |
| R7 | Pro route gating & OAuth redirect allowlist | Ready | `SSW_PRO_ROUTES_ENABLED` defaults off (`404` on `/pro*`, `/billing*`, `/oauth*`, `/.well-known/oauth-*`); `GET /` redirects `302` to `/docs` |
| R8 | Demo video | Not required | Current Anthropic guidance accepts 3–5 PNG carousel screenshots only |
| R9 | Production deploy & live host probe | Ready | Deployed `v2.2.1` (`ssw-mcp-prod-00080-hfc`, `537c1bb`); live health, `.well-known/*`, `initialize`, and `OPENAI_APPS_CHALLENGE_TOKEN` verified HTTP 200 |

## Acceptance Checklist Before Portal Submit

- [x] `pnpm run build:ws` / `typecheck:ws` / `test:ws` pass locally
- [x] `pnpm run check:submission:strict` passes (5 PNGs + 512px icon + docs/privacy)
- [x] `server.json`, `plugin.json`, `mcp_config.json`, `mcp.json`, `.mcp.json`, `.cursor-plugin/plugin.json` valid JSON (`2.2.1`)
- [x] Zero retired internal stack references, draft banners, or unreviewed legal placeholders
- [x] Deploy `v2.2.1` to Cloud Run prod (`INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER`, revision `ssw-mcp-prod-00080-hfc`)
- [x] Verify live probes on `/health`, `/docs`, `/privacy`, `/terms`, `/.well-known/mcp.json`, `/.well-known/ai-catalog.json`, `/.well-known/ai-plugin.json`, `/.well-known/openai-apps-challenge`, `/.well-known/icon-512.png`
- [x] Official MCP Registry updated to `v2.2.1` (`isLatest: true`, `2026-12-22`) and OpenAI plugin ZIP `v2.2.1` uploaded
- [ ] Verify anonymous `tools/list` (6 public tools only) and UI rendering in Claude Web/Desktop, ChatGPT, and Google Antigravity (`agy plugin install`), and submit Anthropic directory listing
