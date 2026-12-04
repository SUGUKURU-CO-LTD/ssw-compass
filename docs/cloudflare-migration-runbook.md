# Cloudflare 移行 Runbook

> **対象ドメイン**: `ssw-compass.jp`（お名前.com → Cloudflare）
> **現状**: お名前.com DNS で `mcp.ssw-compass.jp A → 34.149.148.76`
> **目標**: Cloudflare を DNS プロキシとして挟み、WAF + DDoS 保護を追加する（※ **Bot Fight Mode は必ず OFF** とし、MCP ホスト／クローラを誤遮断しない）

---

## Phase 1: Cloudflare 登録とドメイン追加

### Step 1: Cloudflare アカウント準備

1. <https://dash.cloudflare.com/> でスグクル株式会社管理アカウントにログイン
2. 「Add a Site」→ `ssw-compass.jp` を追加
3. プラン: **Free**（必要に応じて Pro へ変更）

### Step 2: 既存 DNS レコードを確認

Cloudflare が自動でお名前.com の DNS を読み込む。以下が正しくインポートされていることを確認:

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `mcp` | `34.149.148.76` | Auto |

### Step 3: Cloudflare ネームサーバーに切り替え

Cloudflare が提供する 2 つの NS を確認し、お名前.com の「ドメイン Navi → ネームサーバーの設定 → 他のネームサーバーを使用する」に設定する（伝播に最大 24〜48 時間）。

---

## Phase 2: Cloudflare 設定

### DNS レコード設定 (NS 変更後)

| Type | Name | Content | Proxy | TTL |
|---|---|---|---|---|
| A | `mcp` | `34.149.148.76` | **ON (オレンジ雲)** | Auto |
| CNAME | `www` | `mcp.ssw-compass.jp` | ON | Auto |

### セキュリティ設定（MCP 互換設定）

1. **SSL/TLS** → **Full (strict)** モード（Google Global HTTPS LB 側のマネージド証明書が ACTIVE のため）
2. **WAF** (Web Application Firewall) → Managed Rules を有効化
   - OWASP Core Ruleset: ON
   - Cloudflare Managed Rules: ON
3. **Bot Fight Mode**: **OFF**（`Settings → Security → Bots`）
   - **理由**: Bot Fight Mode を ON にすると、Anthropic (Claude)、OpenAI (ChatGPT)、Cursor、Google Antigravity 等の正規 MCP クライアントおよび `/.well-known/*` ディスカバリ取得が JS Challenge / 403 で誤遮断されるため。レート制限とアクセス制御は後段の **Cloud Armor WAF** (`ssw-waf-policy-prod`) とサーバー側の `ALLOWED_MCP_ORIGINS` / CORS で実施する。
4. **DDoS Protection** → デフォルトで有効（Free でも自動適用）
5. **Rate Limiting**（Pro プラン以降）: 必要に応じて `/mcp` に閾値を設定（Anthropic / OpenAI 共有 NAT IP を考慮し `600 rpm` 以上を維持）

### Cache Rules / Page Rules (Free プラン)

| URL | Setting | Value |
|---|---|---|
| `mcp.ssw-compass.jp/*` | Cache Level | **Bypass**（`/mcp` および `/.well-known/*` を含め常にオリジン応答を返す） |

---

## Phase 3: 動作確認

```bash
# Cloudflare 経由および Origin/CORS ヘッダ確認
curl -sI https://mcp.ssw-compass.jp/health
curl -sS https://mcp.ssw-compass.jp/.well-known/mcp.json
curl -sS https://mcp.ssw-compass.jp/.well-known/ai-catalog.json
curl -sS https://mcp.ssw-compass.jp/.well-known/openai-apps-challenge
```

---

## Cloud Armor との関係

| Layer | 役割 | 適用範囲 |
|---|---|---|
| **Cloudflare** | DNS Proxy + L3/L4/L7 DDoS + WAF（Bot Fight Mode: **OFF**） | `ssw-compass.jp` / `mcp.ssw-compass.jp` |
| **Google Cloud Armor** | Rate limit (`600 rpm`) + geo/IP 制御（`ssw-waf-policy-prod`） | Global HTTPS LB → Cloud Run (`INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER`) |

---

## 注意事項

- Bot Fight Mode を誤って ON にすると、ChatGPT / Claude Connectors 審査ツールおよび本番利用者の MCP 接続が失敗するため、運用チェックリストで常に **OFF** であることを確認すること。
- Google-managed SSL cert は Cloudflare proxy ON でも動作する（Flexible ではなく必ず Full strict を使用）。
- お名前.com の NS 戻しには最大 48 時間の DNS 伝播時間が必要。
