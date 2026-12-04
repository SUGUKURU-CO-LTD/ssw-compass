# Changelog

All notable changes to SSW Compass are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [2.2.0] — 2026-12-04

### Added
- **A2UI v1.0 Declarative UI Payloads (`application/a2ui+json`)**: Implemented A2UI v1.0 schema/validator (`UAX31_IDENTIFIER_RE`, reachability checks, response-minimization PII/internal-field guards) and 8 surface builders (`search`, `classify`, `timeline`, `checklist`, `validate`, `law-updates`, `package`, `approval`) emitted on `content[1]` across all tools.
- **2 New Pro MCP Apps UIs (`ui/ssw-package`, `ui/ssw-approval`)**: Full 8-UI suite (`6` public + `2` Pro) with SHA-256 CSP hashes, `<= 512 KB` single-file bundles, SEP-1865 host theming, and MRTR round-trip approval controls.
- **Multi-Host Plugin & Registry Manifests**: Added `server.json` (`jp.co.sugu-kuru/ssw-compass`), `plugin.json`, `mcp_config.json`, `mcp.json`, `.mcp.json`, `.cursor-plugin/plugin.json`, `assets/logo.svg`, `skills/ssw-visa-compass/SKILL.md`, `rules/ssw-compass.md`, and `README.ja.md`.
- **Directory & Discovery Endpoints**: Added `/.well-known/openai-apps-challenge`, `/.well-known/ai-catalog.json`, `publicDiscoveryCors` on `/.well-known/*` & `/health`, `https://claude.com` in `ALLOWED_MCP_ORIGINS`, `OPTIONS /mcp` preflight, and Antigravity `_meta["com.google.antigravity/ui"].entrypoints` on `list_visa_documents`, `get_deadline_timeline`, and `list_law_updates`.
- **17th Active Field & Compliance Logic**: Added `リネンサプライ` (`linen_supply`) to workflow prompts, `employment_arrangement` / `employment_type` 2-field dispatch validation (`agriculture` & `fishery` only), and `renewal_application_accepted` (`特例期間` §20-6) warning handling.

### Changed
- **Unified `2.2.0` Release**: Synchronized version across root `package.json`, `apps/server/package.json`, `SERVER_INFO`, Server Card (`/.well-known/mcp.json`, `/.well-known/mcp-server-card.json`), `server/discover`, `openapi.json`, and `otel.ts`.
- **Route Gating & OAuth Hardening**: Gated `/pro*`, `/billing*`, `/oauth*`, and `/.well-known/oauth-*` behind `SSW_PRO_ROUTES_ENABLED === "true"` (default `GET /` redirects to `/docs`); added explicit `redirect_uri` allowlist validation on `/oauth/authorize`.
- **Finalized Legal & Docs Pages**: Finalized `/privacy`, `/terms`, `/docs`, `README.md`, `docs/internal-onboarding.md`, `docs/cloudflare-migration-runbook.md` (`Bot Fight Mode: OFF`), `SECURITY.md`, and `CONTRIBUTING.md` (`SUGUKURU CO., LTD.`, `info@sugu-kuru.co.jp`).
- **UI Modernization**: Updated `packages/ui-bridge` and all 6 public UIs for Japanese IME safety, `<progress>` CSP compliance, `safePrimaryHref` (`*.go.jp`), and 1-click TSV/Markdown export.

### Fixed
- **Infra Ingress Hardening (`infra/terraform/envs/prod/main.tf`)**: Set `ingress = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"` and updated `session_affinity = false` for stateless `/mcp`.
- **Security & Tool Edge Cases**: Stripped control characters before injection pattern checks in `output-sanitizer.ts`; enforced finite `exp` & non-empty `sub` in `token-verifier.ts`; preserved `sha256:` prefix in `submit_gyoseishoshi_approval`; fixed `contract_start` reference form (`参考様式第3-1-2号`).

---

## [Unreleased] — v2.2 (Pre-release history)

### Added
- `get_package_status` 新規ツール (L2、Pro + gyoseishoshi、`compass:draft`): prepare_document_package で生成済みのパッケージ状態を idempotency_key で照会し、完了済みなら新しい短期署名 URL を再発行する。呼び出し元 principal にスコープ (`sha256(authSubject) + idempotency_key`)。read-only (状態変更なし)。
- Server Card / ai-plugin を 9 ツール構成 (Pro-tier 3 ツール) に更新、`scripts/smoke-mcp.mjs` に `get_package_status` を追加

---

## [v2.1.0] — 2026-06-13 (MCP 2026-07-28 RC readiness)

### Added
- Supabase 承認状態ストア (`supabase/migrations/`: `drafts` / `approval_requests` / `document_package_tasks`、RLS deny-by-default + service_role 限定) と ADR-024
- 承認状態機械 (純粋関数) + アトミック CAS リポジトリ + MRTR ヘルパ (`requestState` = `ars_` 不透明トークン、TOCTOU/リプレイ/編集ループ3周→escalated)
- `prepare_document_package` 新規ツール (L2、GCS V4 署名 URL、Cloud Tasks opt-in 非同期化)
- キャッシュ階層 metadata (`_meta.ttlMs` / `cacheScope`、Tier A/B/C/D、法改正検知でキャッシュ世代更新)
- OTel: ツール引数 `_meta` の `traceparent`/`tracestate`/`baggage` 抽出、`requestState`/taskId スパン属性
- MCP 2026-07-28 RC トランスポートアダプタ: `server/discover`、`Mcp-Method`/`Mcp-Name` ヘッダ不一致 400
- 全 8 ツールに `outputSchema` + icons metadata (SDK `registerTool` 移行を含む)
- 10 言語エラー辞書 (`error.<kind>` 凍結キー × ja/en/id/zh-CN/zh-TW/vi/tl/th/km/my) + 全 5 UI の母語エラー表示・再試行ボタン
- UI Resource URI の semver 体系 `ui://compass/<feature>/1.0.0.html` (旧 URI はエイリアス併存)
- OAuth scope step-up (`compass:read/draft/approve/execute`、不足時 403 + `WWW-Authenticate`、既存 JWT tier 互換マッピング)
- `/.well-known/mcp-server-card.json` (protocolVersions / scopes / tools を自動導出)
- `docs/conformance-report.md`、`docs/supabase-approval-state-runbook.md`、`docs/proposals/read-only-rule-update-for-hitl.md`
- `classify_procedure` / `list_law_updates` の入力言語を 10 言語へ統一、classify 出力に `confidence`/`assumptions[]`

### Changed (v2.1)
- `submit_gyoseishoshi_approval`: MRTR `requestState`/`inputResponses` 経路を追加 (従来呼び出しは後方互換)
- ai-plugin / Server Card の説明を 8 ツール構成 (Pro-tier 2 ツール) に更新
- `scripts/smoke-mcp.mjs`: `prepare_document_package` と新 UI URI を検証対象に追加

---

## [Sprint 5]

### Added
- `toToolErrorResult` 共通ヘルパ: Vertex 障害 / `TierLimitError` / `HitlGateError` を `isError` + 利用者向けメッセージ + 免責に変換
- Vertex 実モードの信頼度スコア導出 (`relevanceScore` → `modelScores`、欠落時は中立既定値) と `confidenceThreshold (>=0.7)` 実フィルタ
- 制度変動データセットの鮮度メタデータ (`LAW_UPDATES_DATASET_REVIEWED_DATE`)、起動時の陳腐化 warning、`list_law_updates` 応答への「データ最終確認日」表示
- `docs/law-updates-maintenance-runbook.md` — 制度変動 fixture の更新手順
- `scripts/check-url-health.mjs` (`pnpm check:url-health`) — 公式 URL の死活確認 (403/401 と 404/410 を区別)
- `docs/internal-onboarding.md` — スグクル社内向け接続・利用ガイド
- `ui-bridge`: `renderNotice` / `extractToolResultText` (widget の空/エラー状態表示)
- OpenTelemetry NodeSDK の opt-in 起動 (`OTEL_SDK_ENABLED` / `OTEL_EXPORTER_OTLP_ENDPOINT`)
- `cd-prod.yml`: 公開エンドポイントへのデプロイ後スモークテスト
- Apache-2.0 license (`LICENSE`, `NOTICE` files)
- `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`
- `/privacy` endpoint (trilingual privacy policy, pending gyoseishoshi review)
- `/.well-known/ai-plugin.json` endpoint (OpenAI Apps SDK preparation)
- `fetchAuditEvents()` full implementation (`@google-cloud/logging`)
- `docs/gyoseishoshi-review-packet.md` — review materials for gyoseishoshi
- `docs/6-host-verification-sprint5.md` — 6-host test guide
- `docs/cloudflare-migration-runbook.md` — Cloudflare NS migration
- `docs/demo-script.md` — 60s demo script × ja/en/id
- `docs/connectors-directory-submission.md` — submission form metadata
- Dockerfile `HEALTHCHECK` instruction
- GitHub repo: description, 7 topics, homepage URL
- Logo assets: main logo, app icon (512/1024px), mono mark, lockup-sm
- Node.js actions upgrade: checkout@v5, auth@v3, setup-gcloud@v3
- README: CI/CD/license badges

### Fixed
- 全ツールハンドラ: 空結果・PII ブロック・例外の全パスで免責事項 (`DISCLAIMER_BY_LANG`) を必ず付与
- ツールハンドラの外部呼び出しを `try/catch` で保護 (Vertex API 障害の未処理 rejection を防止)
- widget が空結果・エラー時に skeleton のまま固まる UX バグ (全 5 widget)
- prod Cloud Run を VPC connector に接続 (ADR-012 egress NAT pinning, staging と parity)
- README: License 節を Apache-2.0 に更新 (badge/LICENSE と不整合だった "TBD" を解消)
- Cloud DLP: `ZAIRYU_CARD_NUMBER` removed from `blockingInfoTypes` (custom type clash)
- Cloud DLP: `infoType` camelCase in `customInfoTypes` (snake_case not recognized by SDK)
- `AuthedRequest` type alias replaces `declare module` augmentation (Docker build fix)
- `fetchAuditEvents` stub replaced with full `@google-cloud/logging` implementation
- `source-index.jsonl`: 10 dead URLs replaced with live alternatives (2026-04-29)
- `source-index.jsonl`: 5 new entries added (visa_faq × 2, visa_legal × 3)
- prod Cloud Run: `allow_unauthenticated=true` (LB + Cloud Armor protect, JWT handles tiers)

---

## [4.0.0] — 2026-04-29 (Sprint 4 complete)

### Added
- **7 tools** (Sprint 4 v4): `list_law_updates`, `submit_gyoseishoshi_approval`,
  `validate_zairyu_compatibility` (+ 4 existing v3 tools)
- **HITL 12 controls** (ADR-014): H01 lockgate, H04 audit log, H06 illegal-work alert, H07 PII
- **Auth** (ADR-013): JWT bearer token, Free/Pro/Business tiers, `SSW_AUTH_MODE=jwt`
- **Audit log** (ADR-015): GCS bucket_lock 7-year WORM (`ssw-compass-audit-7y`)
- **10 languages** (ADR-018): ja/en/id full + zh-CN/TW/vi/tl/th/km/my disclaimer
- **Law updates fixture** (Batch 7): 6 entries, D1/D2 施行日確認済み
- **DLP tuning** (ADR-011): `minLikelihood=LIKELY`, removed EMAIL/PHONE/IBAN
- **prod deployment**: Global HTTPS LB + Cloud Armor + `mcp.ssw-compass.jp`
- **CSP enforce mode** (from Report-Only)
- `case_id` nanoid base36 (ADR-014)
- `assertDispatchAllowed` 2-industry restriction (ADR-017)
- PDF/CSV output gating L1→L2 escalation (ADR-020)
- `SswCompassToolAnnotation` v4 extension (legalLevel, tier, hitlControls)

### Changed
- `server-card.ts`: version `1.0.0` → `4.0.0`, auth `none` → `bearer`
- `publisher.url`: `sugu-kuru.co.jp` → `mcp.ssw-compass.jp`
- `DISCLAIMER_BY_LANG`: ja/en/id → 10 languages
- Cloud Run prod: `allow_unauthenticated=false` → `true` (LB-gated)

### Infrastructure
- Global HTTPS LB + serverless NEG (`modules/lb-https`)
- Cloud Armor WAF `ssw-waf-policy-prod` (Standard edition)
- VPC `ssw-vpc-prod` + NAT egress
- GCS audit bucket `ssw-compass-audit-7y` (is_locked=true)
- `ssw-jwt-secret` in Secret Manager
- Node.js actions upgrade to v5/v3

---

## [3.0.0] — 2026-04-28 (Sprint 3 complete)

### Added
- Terraform foundation (ADR-009): 9 modules, staging/prod envs, WIF, GCS state
- Cloud Run staging IAM-gated deploy with VPC egress pinned (136.110.117.132)
- GitHub Actions CI/CD with WIF (no long-lived keys)
- Cloud DLP 2nd-stage PII guard (ADR-011 reserved)
- Output sanitizer (Sprint 3 Batch 5)
- Hash-based CSP + Trusted Types (Report-Only)
- `safeFetch` URL allowlist (`apps/server/src/safety/url-guard.ts`)
- `process.env` index-access convention (ADR-008)
- Branch protection: PR + status checks required

---

## [2.0.0] — 2026-04-27 (Sprint 2 complete)

### Added
- 4 tools fully implemented: `search_visa`, `classify_procedure`,
  `get_deadline_timeline`, `list_visa_documents`
- 4 UI Resources (Vite + single-file HTML + DOMPurify + Trusted Types)
- Vertex AI Search DI seam (`SSW_VERTEX_MODE` env, ADR-006)
- PII guard skeleton (regex stage)
- Brand rename: SuguVisa Public → Visa Compass Japan → **SSW Compass** (ADR-007)
- Vitest in-memory transport test suite (~50 tests)

---

## [1.0.0] — 2026-04-26 (Sprint 1 complete)

### Added
- Monorepo scaffold (pnpm workspaces + Turborepo + Biome v2.4)
- `@modelcontextprotocol/sdk ^1.29` + `@modelcontextprotocol/ext-apps ^1.6`
- ADR-001 (pino v10) through ADR-005 (ext-apps evaluation)
- Design spec v2 (Comprehensive Research) + v3 supplement
- `SPEC-INDEX.md` + `docs/adr/` structure
- 4 tool skeletons (interfaces defined)
- Server Card `/.well-known/mcp.json`
