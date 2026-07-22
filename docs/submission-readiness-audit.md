# Submission Readiness Audit

> **Date**: 2026-07-22
> **Scope**: Anthropic Connectors Directory + OpenAI Apps SDK readiness
> **Status**: Not ready for final submission until blockers are resolved

## Blockers

| ID | Blocker | Status | Owner |
|---|---|---|---|
| B1 | Privacy policy final check | Pending | Wall |
| B2 | Vertex real mode | Resolved — prod returns 5 real-source results | Engineering |
| B3 | 5 compliant screenshots for redesigned MCP Apps (PNG, width ≥1000, app response only) | Resolved — committed under `docs/screenshots/`, 1200px width | Engineering |
| B4 | 6-host verification (Claude Desktop + Web minimum) | Pending | Wall |
| B5 | Internal `_ssw_checklist_schema` visible in tools/list | Resolved — removed from public registration | Engineering |
| B6 | Demo video ≤120 seconds | Not required — current Anthropic guidance accepts a PNG screenshot carousel only; no video/GIF upload field in the submission form | — |
| B7 | Icon `_meta.icons` 404 in production (`/.well-known/icon-192.png`) | Implemented locally — production deploy and 200/image/png verification pending | Engineering |
| B8 | No public documentation URL (`/docs` 404) | Implemented locally — production deploy and 200/text-html verification pending | Engineering |
| B9 | `termsOfService` aliased to `/privacy` | Implemented locally — deploy pending; wording requires gyoseishoshi/legal review | Wall + gyoseishoshi |
| B10 | Production revision does not contain current submission routes/catalog | Pending — deploy only after all automated checks pass | Engineering |

## Ready items

| Area | Status |
|---|---|
| HTTPS public endpoint | Pass |
| SSL certificate | ACTIVE |
| Health endpoint | Pass |
| Logo assets | Pass |
| Apache-2.0 license | Pass |
| SECURITY / CONTRIBUTING / CHANGELOG | Pass |
| Privacy endpoint | Pass — live 200 |
| ai-plugin endpoint | Pass — live 200 |
| OpenAPI endpoint | Pass — live 200 |
| Tool annotations | Pass — public tools/list is read-only and internal helper removed |
| MCP tools/resources/prompts | Pass — tools, UI resources, catalog resources, prompts verified by `smoke:mcp` |
| Vertex source import | Pass — `visa_legal_core_v2` 139 docs, `visa_forms_v2` 118 docs imported |
| Vertex real mode | Pass — prod search_visa returns source-index URLs |
| MCP Apps UX redesign | Pass — production deployed |
| Screenshots | Pass — 5 PNG files committed, `pnpm check:submission:strict` passes |
| Icon routes | Local pass; production verification pending |
| Documentation endpoint | Local pass; production verification pending |
| Terms endpoint | Local pass (draft); production and legal/gyoseishoshi verification pending |

## Acceptance checklist before submission

- [x] `curl -fsS https://mcp.ssw-compass.jp/privacy` returns complete non-placeholder policy
- [x] `curl -fsS https://mcp.ssw-compass.jp/.well-known/ai-plugin.json` returns 200 JSON
- [x] `curl -fsS https://mcp.ssw-compass.jp/.well-known/openapi.json` returns 200 JSON
- [x] `/.well-known/mcp.json` includes license/privacy/terms URLs live
- [ ] Production `/.well-known/mcp.json` includes `websiteUrl` / `documentation` / `icons` (192x192, 512x512)
- [ ] `curl -fsS https://mcp.ssw-compass.jp/.well-known/icon-192.png` returns 200 image/png
- [ ] `curl -fsS https://mcp.ssw-compass.jp/docs` returns 200 HTML with connect steps + example prompts
- [ ] `curl -fsS https://mcp.ssw-compass.jp/terms` returns 200 after wording review
- [x] `data/source-index.jsonl` has zero `__PLACEHOLDER__` values
- [x] Vertex real mode returns source URLs from ingested content
- [x] MCP `tools/list`, `resources/list`, `prompts/list`, and catalog resources pass smoke
- [x] 5 redesigned MCP Apps screenshots committed under `docs/screenshots/`
- [x] `pnpm check:submission:strict` passes
- [ ] Privacy policy has no placeholders and is final-checked
- [ ] `/terms` draft wording reviewed by gyoseishoshi/legal before final submission
- [x] Tool inventory reviewed; public tools are read-only informational tools
- [ ] Claude Desktop + Claude Web verification pass

## Recommendation

Do not submit until the current revision is deployed and every unchecked production probe passes. After deployment, the remaining human blockers are the privacy sign-off, `/terms` legal/gyoseishoshi review, and Claude Desktop/Web verification. A demo video is not required by current Anthropic guidance.
