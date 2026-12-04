# Submission Readiness Audit

> **Date**: 2026-12-04 (`v2.2.0`)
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
| R6 | Multi-host plugin & registry manifests | Ready | `server.json`, `plugin.json`, `mcp_config.json`, `mcp.json`, `.mcp.json`, `.cursor-plugin/plugin.json`, `assets/logo.svg`, `skills/ssw-visa-compass`, `rules/ssw-compass.md` |
| R7 | Pro route gating & OAuth redirect allowlist | Ready | `SSW_PRO_ROUTES_ENABLED` defaults off (`404` on `/pro*`, `/billing*`, `/oauth*`, `/.well-known/oauth-*`); `GET /` redirects `302` to `/docs` |
| R8 | Demo video | Not required | Current Anthropic guidance accepts 3–5 PNG carousel screenshots only |
| R9 | Production deploy & live host probe | Pending deploy | Deploy `v2.2.0` to Cloud Run prod (with `OPENAI_APPS_CHALLENGE_TOKEN` if submitting to OpenAI) and run live smoke checks |

## Acceptance Checklist Before Portal Submit

- [x] `pnpm run build:ws` / `typecheck:ws` / `test:ws` pass locally
- [x] `pnpm run check:submission:strict` passes (5 PNGs + 512px icon + docs/privacy)
- [x] `server.json`, `plugin.json`, `mcp_config.json`, `mcp.json`, `.mcp.json`, `.cursor-plugin/plugin.json` valid JSON (`2.2.0`)
- [x] Zero retired internal stack references, draft banners, or unreviewed legal placeholders
- [ ] Deploy `v2.2.0` to Cloud Run prod (`INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER`)
- [ ] Verify live `curl` probes on `/health`, `/docs`, `/privacy`, `/terms`, `/.well-known/mcp.json`, `/.well-known/ai-catalog.json`, `/.well-known/ai-plugin.json`, `/.well-known/openai-apps-challenge`, `/.well-known/icon-512.png`
- [ ] Verify anonymous `tools/list` (6 public tools only) and UI rendering in Claude Web/Desktop, ChatGPT, and Google Antigravity (`agy plugin install`)
