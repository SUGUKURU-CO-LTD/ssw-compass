# Multi-Directory Submission Packet (Claude / OpenAI ChatGPT / Google Antigravity)

> **正本**: [`docs/submission/human-submission-checklist.md`](submission/human-submission-checklist.md) と [`docs/submission/reviewer-instructions.md`](submission/reviewer-instructions.md)。
> 数値・メタデータは Server Card ([`apps/server/src/server-card.ts`](../apps/server/src/server-card.ts)) と同期する。
>
> **提出連絡先**: `info@sugu-kuru.co.jp`（スグクル株式会社 / `SUGUKURU CO., LTD.`）
> **現行バージョン**: `2.2.1`

---

## 1. 公開ディスカバリ & 検証エンドポイント

| 用途 | URL | 備考 |
|---|---|---|
| **MCP Endpoint (Streamable HTTP)** | `https://mcp.ssw-compass.jp/mcp` | Stateless, `OPTIONS` + `POST` CORS 対応 |
| **Server Card (Legacy / SEP)** | `https://mcp.ssw-compass.jp/.well-known/mcp.json` | `auth.type: "none"`, `version: "2.2.1"`, `protocolVersions: ["2025-11-25", "2026-07-28"]` |
| **Server Card (Canonical)** | `https://mcp.ssw-compass.jp/.well-known/mcp-server-card.json` | 同等ペイロード |
| **AI Catalog (SEP-2127)** | `https://mcp.ssw-compass.jp/.well-known/ai-catalog.json` | `mcp.json` を参照 |
| **OpenAI Plugin Manifest** | `https://mcp.ssw-compass.jp/.well-known/ai-plugin.json` | `auth.type: "none"`, `contact_email: "info@sugu-kuru.co.jp"` |
| **OpenAI Domain Challenge** | `https://mcp.ssw-compass.jp/.well-known/openai-apps-challenge` | `OPENAI_APPS_CHALLENGE_TOKEN` 設定時に `200 text/plain` |
| **OpenAPI Schema** | `https://mcp.ssw-compass.jp/.well-known/openapi.json` | 公開 HTTP ルート記述 |
| **Documentation / Privacy / Terms** | `https://mcp.ssw-compass.jp/docs`<br>`https://mcp.ssw-compass.jp/privacy`<br>`https://mcp.ssw-compass.jp/terms` | `text/html` および `text/plain` 両対応（確定版、`2026-12-04`） |
| **LLM Docs / OGP** | `https://mcp.ssw-compass.jp/llms.txt`<br>`https://mcp.ssw-compass.jp/llms-full.txt`<br>`https://mcp.ssw-compass.jp/ogp.png` | AI クローラ向け Markdown 仕様書 & 1200×630 OGP 画像 |
| **Icons** | `https://mcp.ssw-compass.jp/.well-known/icon-192.png`<br>`https://mcp.ssw-compass.jp/.well-known/icon-512.png` | 自ドメイン配信 PNG (`assets/logo/ssw-compass-icon-*.png`) + `assets/logo.svg` |

---

## 2. Anthropic Claude Connectors Directory 提出フォーム

| フィールド | 値 |
|---|---|
| **Connector name** | Japan Visa & SSW Compass |
| **Tagline (≤ 80 chars)** | The compass for Japanese visa procedures. Official sources, 10 languages. |
| **Description (≤ 400 chars)** | SSW Compass grounds Japanese Specified Skilled Worker (特定技能) visa questions in 出入国在留管理庁 official documents. 6 read-only tools cover search, procedure classification, deadlines, document checklists, law updates, and zairyu compatibility. Information only — no legal advice. |
| **Categories** | Legal & Compliance, Language & Communication, Productivity |
| **Homepage / Docs / Privacy / Terms** | `https://mcp.ssw-compass.jp` / `/docs` / `/privacy` / `/terms` |
| **License** | Apache-2.0 |
| **Contact Email** | `info@sugu-kuru.co.jp` |
| **Allowed link URIs** | `https://www.moj.go.jp`, `https://www.isa.go.jp`, `https://www.mhlw.go.jp`, `https://www.mlit.go.jp`, `https://www.maff.go.jp`, `https://www.meti.go.jp`, `https://laws.e-gov.go.jp`, `https://elaws.e-gov.go.jp` |
| **ALLOWED_MCP_ORIGINS** | `https://claude.ai`, `https://claude.com`, `https://chatgpt.com`, `https://chat.openai.com` |

---

## 3. OpenAI ChatGPT Connectors / Apps SDK 提出

- **Domain Verification**: `GET /.well-known/openai-apps-challenge`（環境変数 `OPENAI_APPS_CHALLENGE_TOKEN` を設定して 200 `text/plain` を返却）
- **Manifest**: `https://mcp.ssw-compass.jp/.well-known/ai-plugin.json` (`auth.type: "none"`, `contact_email: "info@sugu-kuru.co.jp"`, `legal_info_url: "https://mcp.ssw-compass.jp/terms"`)
- **Widget & A2UI**: 公開 6 ツールすべてに dual-key（`_meta.ui.resourceUri` + `openai/outputTemplate`、`ui://compass/<feature>/1.0.0.html`）、厳格な `widgetCSP`（`redirect_domains` に `*.go.jp` を登録）、および A2UI v1.0 (`application/a2ui+json`) を付与。

---

## 4. Google Antigravity Plugin / Marketplace & Cursor Marketplace

- **Antigravity Plugin**: `plugin.json` (`name: "ssw-compass"`, `version: "2.2.1"`, `logo: "assets/logo.svg"`, JA/EN/ID `suggestedPrompts` × 3)、`mcp_config.json`（公開 6 ツール `"eager": true`）、`agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass`。
- **Antigravity UI Entrypoints**:
  - `list_visa_documents`: `_meta["com.google.antigravity/ui"] = { entrypoints: ["aux_pane", "global"] }`
  - `get_deadline_timeline`: `_meta["com.google.antigravity/ui"] = { entrypoints: ["aux_pane"] }`
  - `list_law_updates`: `_meta["com.google.antigravity/ui"] = { entrypoints: ["aux_pane"] }`
- **MCP Registry (`server.json`)**: `jp.co.sugu-kuru/ssw-compass` (`version: "2.2.1"`, `isLatest: true`, HTTP auth `https://sugu-kuru.co.jp/.well-known/mcp-registry-auth`, published `2026-12-22`).
- **Cursor Plugin (`.cursor-plugin/plugin.json`)**: `publisher: "sugukuru"`, `mcpServers: "./mcp.json"`, `skills/ssw-visa-compass`, `rules/AGENTS.md`.

---

## 5. 提供ツール (公開 6 読み取り専用ツール + 6 公開 UI + A2UI v1.0)

| Tool | UI Resource URI | A2UI Workflow | 説明 |
|---|---|---|---|
| `search_visa` | `ui://compass/search/1.0.0.html` | `a2ui://ssw-compass/search/*` | 特定技能・関連ビザの一次情報検索 |
| `classify_procedure` | `ui://compass/classify/1.0.0.html` | `a2ui://ssw-compass/classify/*` | 申請種別（認定/変更/更新）と試験免除判定 |
| `get_deadline_timeline` | `ui://compass/timeline/1.0.0.html` | `a2ui://ssw-compass/timeline/*` | 法定期限タイムライン（14日・定期・更新・5年上限） |
| `list_visa_documents` | `ui://compass/checklist/1.0.0.html` | `a2ui://ssw-compass/checklist/*` | 必要書類チェックリスト（省略候補・直接/派遣対応） |
| `validate_zairyu_compatibility` | `ui://compass/validate/1.0.0.html` | `a2ui://ssw-compass/validate/*` | 在留資格×業務適合性（H06・派遣2分野・特例期間） |
| `list_law_updates` | `ui://compass/law-updates/1.0.0.html` | `a2ui://ssw-compass/law-updates/*` | 制度変動フィード（令和8年10月手数料改定・19指定分野［受入開始18＋資源循環］） |

> Pro tier 3 ツール（`prepare_document_package`, `submit_gyoseishoshi_approval`, `get_package_status` + `ui://compass/package/1.0.0.html`, `ui://compass/approval/1.0.0.html`）は認証済み Pro コンテキストのみ露出し、匿名 `tools/list` には含まれません。デフォルトで `/pro*`, `/billing*`, `/oauth*`, `/.well-known/oauth-*` ルートも無効（`SSW_PRO_ROUTES_ENABLED !== "true"` で 404）。

---

## 6. スクリーンショット (5 PNG, `docs/screenshots/manifest.json`)

Anthropic Connectors Directory は 3〜5 枚の PNG カルーセルを受理（動画・GIF は提出不可）。

| # | ファイル | プロンプト | Tool / UI |
|---|---|---|---|
| 1 | `docs/screenshots/01-classifier.png` | `技能実習2号から特定技能1号・農業へ変更したい。どの申請で、どの表が必要？` | `classify_procedure` / `ssw-classify` |
| 2 | `docs/screenshots/02-documents-checklist.png` | `特定技能1号・農業で必要書類チェックリストを見せて。省略できる書類も分けて` | `list_visa_documents` / `ssw-checklist` |
| 3 | `docs/screenshots/03-search-summary.png` | `特定技能1号・農業の手続きで、まず何から確認すべき？` | `search_visa` / `ssw-search` |
| 4 | `docs/screenshots/04-deadline-timeline.png` | `支援計画を変更したときの届出期限と様式を確認して` | `get_deadline_timeline` / `ssw-timeline` |
| 5 | `docs/screenshots/05-zairyu-warning.png` | `留学ビザの人を農業でフルタイム雇用してよいか確認して` | `validate_zairyu_compatibility` / `ssw-validate` |
