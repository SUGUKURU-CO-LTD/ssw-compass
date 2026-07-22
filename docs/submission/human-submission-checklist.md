# Human Submission Checklist / 人間による提出チェックリスト

This repository contains the submission artifacts and verification steps. Final dashboard submission must be completed by an authenticated human account in each vendor portal.

## Shared Values

- App name: `SSW Compass Japan`
- Production MCP endpoint: `https://mcp.ssw-compass.jp/mcp`
- Server Card: `https://mcp.ssw-compass.jp/.well-known/mcp.json`
- OpenAI manifest: `https://mcp.ssw-compass.jp/.well-known/ai-plugin.json`
- OpenAPI document: `https://mcp.ssw-compass.jp/.well-known/openapi.json`
- Documentation page (setup + 3+ example prompts): `https://mcp.ssw-compass.jp/docs`
- Privacy policy: `https://mcp.ssw-compass.jp/privacy`
- Terms of Service: `https://mcp.ssw-compass.jp/terms`
- Pro information page: `https://ssw-compass.jp/pro` (also served from `https://mcp.ssw-compass.jp/pro`)
- OAuth protected resource metadata: `https://mcp.ssw-compass.jp/.well-known/oauth-protected-resource`
- OAuth authorization server metadata: `https://mcp.ssw-compass.jp/.well-known/oauth-authorization-server`
- Support email: `a_kabe@sugu-kuru.co.jp`
- License: Apache-2.0
- Logo (self-hosted, matches tool `_meta.icons`): `https://mcp.ssw-compass.jp/.well-known/icon-512.png`
  (source file: `assets/logo/ssw-compass-icon-512.png`)
- Screenshots: the 5 PNG files listed in `docs/screenshots/manifest.json` (all 1200px wide)

## Positioning Text

Use this short description where the form asks for an app summary:

`SSW Compass provides official-source-grounded information for Japanese Specified Skilled Worker (特定技能) visa procedures. It offers six anonymous, read-only tools for search, procedure classification, deadlines, document checklists, law updates, and zairyu compatibility. Pro workflows add document package CSV values and gyoseishoshi approval evidence only after external OAuth authorization. Information only; not legal advice; no personal identifiers accepted.`

## Anthropic Connector Submission

1. Log in to the Anthropic connector submission dashboard with the owner account.
2. Enter the MCP endpoint and Server Card URL above.
3. Confirm that `auth.type` is `none` for anonymous read-only review.
4. Upload 3-5 PNG screenshots. Use the 5 files from `docs/screenshots/` and copy the paired prompt text from `docs/screenshots/manifest.json`.
5. Do not upload a demo video or GIF for Anthropic Directory review; current guidance accepts PNG carousel screenshots, not video assets.
6. Include `docs/submission/reviewer-instructions.md` as reviewer notes.
7. Submit only after the portal preview shows the six read-only tools and no Pro tools for anonymous access.
8. If the portal asks about paid features, state that Pro purchase and OAuth happen outside the connector; anonymous review remains `auth.type: none`.

## OpenAI Apps Submission

1. Log in to the OpenAI Apps submission dashboard with the owner account.
2. Use the manifest and OpenAPI URLs above.
3. Confirm the manifest shows `auth.type: none`, `contact_email`, `legal_info_url`, and the 512px logo URL.
4. Upload screenshots from `docs/screenshots/`.
5. Add the reviewer notes from `docs/submission/reviewer-instructions.md`.
6. Submit only after the app preview can call the six anonymous read-only tools and renders widgets with CSP intact.
7. Confirm there is no in-widget checkout UI. Upgrade notices may link to `https://ssw-compass.jp/pro` only.

## Pro / OAuth Reviewer Notes

- Anonymous users see only the six read-only Free tools.
- Pro tools require Bearer token scopes and HITL gates:
  `prepare_document_package`, `submit_gyoseishoshi_approval`, `get_package_status`.
- OAuth metadata is published for future Pro review. `SSW_OAUTH_VERIFIED_CLIENT_IDS`
  controls whether an OAuth client receives Pro claims; otherwise tokens remain Free.
- Stripe Checkout and Customer Portal are external redirects from `/pro`; the MCP widget does not embed billing UI.
- Document packages contain official form links and CSV values. Immigration PDFs are not modified and SSW Compass does not file documents with authorities.

## Optional Law Updates Screenshot Refresh

`list_law_updates` now has an MCP App widget. If the portal allows replacing one carousel image, capture `docs/screenshots/06-law-updates.png` with this prompt:

`外食業と入管法に関係する最新の制度変更フィードを見せて`

Keep the final submission to 3-5 PNG screenshots. The current 5-image carousel remains valid; use the law-updates image only as a replacement candidate.

## Human-Only Remainder

Before clicking submit, the human owner must:

- [ ] Approve the final `/privacy` wording.
- [ ] Obtain legal/gyoseishoshi approval for the `/terms` wording and remove its draft status.
- [ ] Confirm the current revision is deployed and all production URLs in “Shared Values” return 200.
- [ ] Verify anonymous `tools/list` and representative calls in Claude Desktop and Claude Web.
- [ ] Confirm the 17 active fields model (including linen supply) and the pending status of logistics warehouse/resource circulation still match the latest ISA notices.

The codebase cannot complete legal attestations or the authenticated portal click-submit. Those steps remain with the human owner.
