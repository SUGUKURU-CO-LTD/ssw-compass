# 審査フォーム要件チェックリスト / Review Submission Checklist / Daftar Periksa Pengajuan

> Anthropic Connectors Directory、OpenAI Apps、Google Antigravity Marketplace、Cursor Marketplace 提出確認項目（`v2.2.1`）。
> 本番エンドポイント / Production endpoint: `https://mcp.ssw-compass.jp/mcp`
> サポート / Support: `info@sugu-kuru.co.jp`

---

## 0. 主要審査要件への対応 / Core Readiness

| 要件 | 状況 | 備考 |
|---|---|---|
| プライバシーポリシー & 利用規約 | Ready | `/privacy`・`/terms` ともに最終確定文面（`2026-12-04`, `SUGUKURU CO., LTD.`, `info@sugu-kuru.co.jp`）。HTML・プレーンテキスト両対応。 |
| ツールアノテーション | Ready | 全9ツールの公開 wire annotations は MCP 標準項目のみ。読み取り6ツール + `get_package_status` は `readOnlyHint: true`。 |
| 公開 UI 6 画面 + Pro UI 2 画面 + A2UI v1.0 | Ready | 公開 6 ツールは `ui://compass/<feature>/1.0.0.html`（SHA-256 CSP, `<= 512 KB`）＋ `application/a2ui+json` 出力に対応。 |

---

## 1. Anthropic Connectors Directory 要件

| 要件 | 状況 | 備考 |
|---|---|---|
| `/.well-known/mcp.json` / `mcp-server-card.json` / `ai-catalog.json` | Ready | Server Card 公開済み。`auth.type: "none"`, `version: "2.2.1"`, `protocolVersions: ["2025-11-25", "2026-07-28"]`。 |
| CORS & Origin | Ready | `ALLOWED_MCP_ORIGINS` に `https://claude.ai`, `https://claude.com`, `https://chatgpt.com`, `https://chat.openai.com`。`/.well-known/*` は `Origin: *`。 |
| 匿名アクセス可能 | Ready | `tools/list` は匿名で 6 個の読み取り専用ツールのみ返す（Pro 3 ツールは非表示）。 |
| health check が 200 | Ready | `/health`。 |
| 全レスポンスに免責事項 | Ready | `DISCLAIMER_BY_LANG`（改変・弱体化なし）。 |
| プライバシーポリシー / 利用規約 URL | Ready | `https://mcp.ssw-compass.jp/privacy`, `https://mcp.ssw-compass.jp/terms`。 |
| ライセンス明示 | Ready | Apache-2.0。 |
| ロゴ PNG（≥ 512×512） & SVG | Ready | `assets/logo/ssw-compass-icon-512.png` (`/.well-known/icon-512.png`) + `assets/logo.svg`。 |
| スクリーンショット 3〜5 枚 | Ready | `docs/screenshots/` に 5 PNG (`pnpm run check:submission:strict` 合格)。 |
| デモ動画 | Not required | 現行の Anthropic 提出ガイダンスは 3〜5 枚の PNG カルーセルを使用。 |

---

## 2. OpenAI Apps 要件

| 要件 | 状況 | 備考 |
|---|---|---|
| `/.well-known/openai-apps-challenge` | Ready | `OPENAI_APPS_CHALLENGE_TOKEN` 設定時に `200 text/plain` を返却。 |
| `/.well-known/ai-plugin.json` / `openapi.json` | Ready | `auth.type: "none"`, `contact_email: "info@sugu-kuru.co.jp"`, `legal_info_url: "https://mcp.ssw-compass.jp/terms"`。 |
| `openai/outputTemplate` | Ready | 公開 6 ツールすべてで dual-key（`_meta.ui.resourceUri` + `openai/outputTemplate`）設定済み。 |
| Widget CSP & `redirect_domains` | Ready | `ui.csp` と `openai/widgetCSP` に `*.go.jp` ドメインを設定。外部 fetch なし。 |
| `securitySchemes` | Ready | 公開 6 ツールに `[{ type: "noauth" }]` を宣言。 |

---

## 3. Google Antigravity / Cursor / Official MCP Registry 要件

| 要件 | 状況 | 備考 |
|---|---|---|
| Google Antigravity Plugin | Ready | `plugin.json`, `mcp_config.json`（公開 6 ツール `"eager": true`）, `assets/logo.svg`, `skills/ssw-visa-compass`, `rules/AGENTS.md`。 |
| Antigravity UI Entrypoints | Ready | `list_visa_documents` (`aux_pane`, `global`), `get_deadline_timeline` (`aux_pane`), `list_law_updates` (`aux_pane`)。 |
| Cursor Marketplace | Ready | `.cursor-plugin/plugin.json` (`publisher: "sugukuru"`, `./mcp.json`)。 |
| Official MCP Registry | Published | `server.json` (`jp.co.sugu-kuru/ssw-compass`, `version: "2.2.1"`, `isLatest: true`, HTTP auth `sugu-kuru.co.jp/.well-known/mcp-registry-auth`, `2026-12-22`)。 |

---

## 4. 人間が行う提出前作業 / Human Submission Actions

- [x] `v2.2.1` を本番環境へデプロイ済み（`ssw-mcp-prod-00080-hfc`, `537c1bb`）。
- [x] OpenAI プラグイン ZIP `v2.2.1` をサニタイズ・アップロード済み（`2026-12-22`）。
- [ ] Claude Web / Desktop、ChatGPT、Google Antigravity で本番 URL の接続・UI 表示を確認する。
- [ ] Anthropic / Antigravity / Cursor のポータルから最終送信を行う（Glama 所有権クレームは任意で `GLAMA_CLAIM_TOKEN` を設定）。
