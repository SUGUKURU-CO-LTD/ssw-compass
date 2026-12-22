# Japan Visa & SSW Compass (`jp.co.sugu-kuru/ssw-compass`)

> **出入国在留管理庁等の一次情報に基づき、日本の特定技能（SSW）および関連在留手続きを案内する MCP (Model Context Protocol) サーバー — 8 種の対話型 MCP Apps UI と A2UI v1.0 宣言的 UI ペイロードに対応。**

[![Add to Cursor](https://img.shields.io/badge/Cursor-Add_MCP_Server-111111?logo=cursor&logoColor=white)](https://cursor.com/install-mcp?name=ssw-compass&config=eyJ1cmwiOiJodHRwczovL21jcC5zc3ctY29tcGFzcy5qcC9tY3AifQ==)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_MCP-0098FF?logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect/mcp/install?name=ssw-compass&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.ssw-compass.jp%2Fmcp%22%7D)
[![Official MCP Registry](https://img.shields.io/badge/MCP_Registry-jp.co.sugu--kuru-1F4E79)](https://registry.modelcontextprotocol.io/v0/servers?search=jp.co.sugu-kuru/ssw-compass)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![CI](https://github.com/SUGUKURU-CO-LTD/ssw-compass/actions/workflows/ci.yml/badge.svg)](https://github.com/SUGUKURU-CO-LTD/ssw-compass/actions/workflows/ci.yml)
[![MCP Spec 2025-11-25 / 2026-07-28](https://img.shields.io/badge/MCP-2025--11--25%20%7C%202026--07--28-blue)](https://modelcontextprotocol.io/specification/2025-11-25)

🌐 English README: [README.md](README.md)  
🔗 ドキュメント・規約: [公開ドキュメント](https://mcp.ssw-compass.jp/docs) | [プライバシーポリシー](https://mcp.ssw-compass.jp/privacy) | [利用規約](https://mcp.ssw-compass.jp/terms)

<p align="center">
  <img src="assets/logo.svg" alt="SSW Compass ロゴ" width="128" height="128" />
</p>

## 30秒で接続（APIキー不要・公開ホスト版）

エンドポイント **`https://mcp.ssw-compass.jp/mcp`** を追加するだけで、匿名・無料の公開読み取りツール 6 種、実務プロンプト 4 種、カタログリソース 7 種、公開 MCP Apps UI 6 画面、および A2UI v1.0 を即座に利用できます（レジストリ識別子: `jp.co.sugu-kuru/ssw-compass`）。

- **Claude（Claude.ai / Claude Desktop）**:
  - 公式ディレクトリから追加: [Claude ディレクトリで開く ↗](https://claude.ai/directory/c10c05fe-6953-4da6-9ccb-b767af164677)
  - 手動追加: **設定（Settings）** → **コネクタ（Connectors）** → **カスタムコネクタを追加** で `https://mcp.ssw-compass.jp/mcp` を入力（公開 6 ツールは認証不要）。
- **ChatGPT（Web・デスクトップ / Apps & Connectors）**:
  1. **設定（Settings）** → **Apps & Connectors** → **カスタムコネクタを作成** を開く。
  2. サーバー URL に `https://mcp.ssw-compass.jp/mcp` を入力して接続（公開ツールは認証不要）。
- **Google Antigravity (AGY)**:
  ```bash
  agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass
  ```
- **Claude Code（1行コマンド）**:
  ```bash
  claude mcp add --transport http ssw-compass https://mcp.ssw-compass.jp/mcp
  ```
- **Cursor（`.cursor/mcp.json` または `~/.cursor/mcp.json`）**:
  ```json
  {
    "mcpServers": {
      "ssw-compass": {
        "type": "streamable-http",
        "url": "https://mcp.ssw-compass.jp/mcp"
      }
    }
  }
  ```
- **VS Code（`.vscode/mcp.json`）**:
  ```json
  {
    "servers": {
      "ssw-compass": {
        "type": "http",
        "url": "https://mcp.ssw-compass.jp/mcp"
      }
    }
  }
  ```

---

## 概要

SSW Compass は、日本の特定技能（SSW）および関連在留手続きについて、出入国在留管理庁（ISA）および関係省庁（`*.go.jp`）の公的一次情報のみを根拠に案内する、公開・匿名中心の MCP アプリです。

> **情報提供のみ・法律行為非該当（改正行政書士法第19条）**: SSW Compass は公式資料に基づく一般情報の羅針盤であり、法律相談や申請書類の作成・提出代理は行いません。また、在留カード番号・パスポート番号・マイナンバー・氏名・完全な生年月日等の個人情報は一切受け付けません。

### 主な機能

1. **申請種別判定 (`classify_procedure`)**: 現在の在留資格・国内外区分・希望資格・分野から「認定 / 変更 / 更新」を判定し、第1表・第2表・第3表の要否や技能実習2号/3号からの試験免除・分野対応リスクを整理します。
2. **省略条件対応チェックリスト (`list_visa_documents`)**: 第1表・第2表・第3表・分野別書類・参考様式をグループ化し、省略候補や直接雇用／派遣（`agriculture`・`fishery` の 2 分野限定）、多言語参考様式リンクを提示します。
3. **法定期限タイムライン (`get_deadline_timeline`)**: 14 日以内の随時届出、定期届出（4/1〜5/31）、在留期間更新目安（満了 3 か月前）、特定技能 1 号通算 5 年上限を `YYYY-MM` のみで算出します（複数案件一括サマリ対応）。
4. **在留資格適合性・不法就労アラート (`validate_zairyu_compatibility`)**: 予定業務・雇用形態（`direct` / `dispatch`）・更新申請受理状態（`特例期間` 入管法第20条第6項 `renewal_application_accepted`）に基づき、`OK` / `WARNING` / `ILLEGAL`（H06）を判定します。
5. **最新法改正・制度変動フィード (`list_law_updates`)**: 入管法・令和8年10月1日在留許可手数料改定・改正行政書士法・対象分野追加（`リネンサプライ`・`物流倉庫` の受入開始18分野＋`資源循環` の計19指定分野）を施行日・データ最終確認日・一次ソース付きで提供します。
6. **一次情報検索 (`search_visa`)**: 信頼度 `>= 0.7` の公式資料のみを対象に `ja` / `en` / `id` 中心（10 言語入力正規化＋標準免責付与）で検索します。

---

## ツール一覧（全 9 ツール：公開 6 + Pro 3）

### 公開読み取り専用ツール（匿名・無料 / L0・L1）

匿名の `tools/list` には以下の 6 ツール**のみ**が表示されます：

| ツール名 | 用途 | アノテーション (`readOnly` / `destructive` / `idempotent` / `openWorld`) | UI リソース (`ui://`) / Antigravity Entrypoints |
|---|---|---|---|
| `search_visa` | 一次情報源からの特定技能・ビザ手続検索 | `true` / `false` / `true` / `false` | `ui://compass/search/1.0.0.html` |
| `classify_procedure` | 申請種別（認定/変更/更新）と試験免除判定 | `true` / `false` / `true` / `false` | `ui://compass/classify/1.0.0.html` |
| `get_deadline_timeline` | 随時・定期届出、更新時期、通算5年上限の可視化 | `true` / `false` / `true` / `false` | `ui://compass/timeline/1.0.0.html` (`aux_pane`) |
| `list_visa_documents` | 第1〜3表・省略候補・多言語様式チェックリスト | `true` / `false` / `true` / `false` | `ui://compass/checklist/1.0.0.html` (`aux_pane`, `global`) |
| `validate_zairyu_compatibility` | 在留資格×業務適合性判定（H06・派遣2分野・特例期間） | `true` / `false` / `true` / `false` | `ui://compass/validate/1.0.0.html` |
| `list_law_updates` | 入管法・手数料・対象分野改正の制度変動フィード | `true` / `false` / `true` / `false` | `ui://compass/law-updates/1.0.0.html` (`aux_pane`) |

### Pro tier ツール（OAuth スコープ + `gyoseishoshi_verified` + HITL ゲート / L2, ADR-024）

認証済み Pro コンテキストでのみ可視化・実行可能です：

| ツール名 | 用途 | スコープ | アノテーション (`readOnly` / `destructive`) | UI リソース (`ui://`) |
|---|---|---|---|---|
| `prepare_document_package` | 冪等 CAS によるパッケージ値生成 + GCS 署名 URL | `compass:draft` | `false` / `false` | `ui://compass/package/1.0.0.html` |
| `submit_gyoseishoshi_approval` | 行政書士 MRTR 多段承認記録 + 7年 WORM 監査 | `compass:approve` | `false` / `false` | `ui://compass/approval/1.0.0.html` |
| `get_package_status` | パッケージ状態照会・完了時の新署名 URL 再発行 | `compass:draft` | `true` / `false` | `ui://compass/package/1.0.0.html` |

---

## プロンプト（4種）・カタログ（7種）・8 種の MCP Apps UI・A2UI v1.0

- **実務プロンプト（4種）**:
  - `ssw_new_staff_intake_check`: 新人・派遣担当向けのゼロ PII 5 ステップ初回確認フロー。
  - `ssw_route_and_documents`: 申請種別判定・第2表省略条件・多言語様式・期限確認の一貫フロー。
  - `ssw_notification_deadlines`: 14 日以内随時届出／定期届出（4/1〜5/31）と公式様式リンク確認。
  - `ssw_work_compatibility_check`: 在留資格×予定業務・勤務時間（週28時間上限等）・派遣2分野制限（H06）適合性チェック。
- **カタログリソース（`ssw://catalog/*`）**:
  - `ssw://catalog/source-index`, `ssw://catalog/forms-catalog`, `ssw://catalog/industry-resource-candidates`, `ssw://catalog/manifest`, `ssw://catalog/forms/{industry}`, `ssw://catalog/sources/{industry}`, `ssw://catalog/notifications/{eventContext}`。
- **MCP Apps インタラクティブ UI（全 8 画面：公開 6 + Pro 2）**:
  - 単一 HTML バンドル（`<= 512 KB`、SHA-256 CSP、Trusted Types、`unsafe-eval` なし、DOMPurify、SEP-1865 ホストテーマ追従、`_meta.ui.resourceUri` + `openai/outputTemplate` デュアル宣言）。
  - 公開 UI（6 画面）: `ssw-search`, `ssw-classify`, `ssw-timeline`, `ssw-checklist`, `ssw-validate`, `ssw-law-updates`（`ui://compass/<feature>/1.0.0.html` + 旧 `ui://ssw-*/mcp-app.html` エイリアス併存）。
  - Pro UI（2 画面）: `ssw-package`, `ssw-approval`（`includeProTools === true` 時のみ登録）。
- **A2UI v1.0 宣言的 UI ペイロード（`application/a2ui+json`）**:
  - 全ワークフローで [A2UI v1.0](https://a2ui.org/) 標準 Basic Catalog 準拠ペイロード（`[createSurface, updateComponents, updateDataModel]`）を `content[1]`（`mimeType: "application/a2ui+json"`, `uri: "a2ui://ssw-compass/<workflow>/<surfaceId>"`）として返却し、テキスト（`content[0]`）および `structuredContent` と両立します。

---

## スグクル公開 MCP スイートとの連携

他のスグクル公開 MCP サーバーと組み合わせることで、受入企業の確認から賃金・派遣単価チェック、ビザ手続き整理までをワンストップで運用できます：

- **受入企業 KYB・インボイス確認 — [`@sugukuru/mcp-houjin-bangou`](https://github.com/SUGUKURU-CO-LTD/mcp-houjin-bangou)** (`https://houjin.mcp.sugu-kuru.co.jp/mcp`): 13 桁法人番号・商号・本店所在地・合併承継・適格請求書発行事業者（`T`+13桁）の突合。
- **47 都道府県 賃金・受入枠・派遣マージン統計 — [`ssw-workforce-intel-mcp`](https://github.com/SUGUKURU-CO-LTD/ssw-workforce-intel-mcp)** (`https://japan-foreign-workforce-data-aeqvsod3aq-an.a.run.app/mcp`): 47 都道府県・19 分野の外国人雇用統計、令和 8 年度最低賃金ベンチマーク、農業・漁業派遣の労働者派遣法第 23 条第 5 項マージン率試算。
- **官公需入札ワークスペース — [`jp-bids-mcp`](https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp)** (`https://mcp.bid-jp.com/mcp`): 中小企業庁 KKJ API 連携の入札案件検索・評価。

---

## プライバシー・セキュリティ・プロトコル準拠

- **ゼロ PII 設計**: 在留カード番号・パスポート番号・マイナンバー・氏名・完全な生年月日等は入力段階（`scrubInputForPII` + Cloud DLP）と出力サニタイザで遮断。生年月日は一切受け付けず、タイムライン算出は年月（`YYYY-MM`）、在留期限残日数・改正日フィルタ（`expiry_date` / `since`）は `YYYY-MM-DD` のみ許可。
- **デュアルプロトコル方針**: 既定申告 `2025-11-25`、Server Card は `["2025-11-25", "2026-07-28"]` を広告し、RC 非対応クライアントへは `2025-11-25` へフォールバック。
- **7 年 WORM 監査ログ**: Pro 承認イベント等は東京リージョン（`asia-northeast1`）の GCS WORM バケットに 7 年間追記専用で保存（個人情報の越境移転なし）。
- **ディスカバリ & 公開ルート**: `/.well-known/mcp.json`, `/.well-known/mcp-server-card.json`, `/.well-known/ai-catalog.json`, `/.well-known/ai-plugin.json`, `/.well-known/openapi.json`, `/.well-known/openai-apps-challenge`, `/llms.txt`, `/llms-full.txt`, `/ogp.png`, `/docs`, `/privacy`, `/terms`, `/health`。

---

## ローカル開発

前提条件: Node 22 LTS (`>=22`), pnpm 10 (`>=10`)。

```bash
# 1. クローン & 依存導入
git clone https://github.com/SUGUKURU-CO-LTD/ssw-compass.git
cd ssw-compass && pnpm install

# 2. 全ワークスペースビルド (shared-types -> ui-bridge -> 8 UI -> CSP ハッシュ -> server)
pnpm run build:ws

# 3. 型チェック & テスト
pnpm run typecheck:ws
pnpm run test:ws

# 4. 提出アセット・分野ルーティング検証
pnpm run check:submission
pnpm run check:industry-routing

# 5. ローカル MCP サーバー起動 (http://localhost:8080/mcp)
pnpm -F @ssw/server dev
```

---

## 免責事項

- **日本語**: 本サービスは一般的な情報提供のみを目的とし、法律相談・行政書士業務（改正行政書士法第19条）には該当しません。個別の手続きについては行政書士又は弁護士にご相談ください。
- **English**: This service provides general information only and does not constitute legal advice or gyoseishoshi services under Japanese law. For individual cases, consult a certified gyoseishoshi or attorney.
- **Bahasa Indonesia**: Layanan ini hanya menyediakan informasi umum dan bukan merupakan nasihat hukum atau layanan gyoseishoshi. Untuk kasus individu, silakan berkonsultasi dengan gyoseishoshi bersertifikat atau pengacara.

## ライセンス・運営事業者

- **ライセンス**: [Apache-2.0](LICENSE)（[NOTICE](NOTICE) 参照）© 2026 スグクル株式会社（SUGUKURU CO., LTD., 鹿児島県霧島市）
- **Webサイト**: [https://sugu-kuru.co.jp](https://sugu-kuru.co.jp) | [公開ドキュメント](https://mcp.ssw-compass.jp/docs)
- **連絡先**: `info@sugu-kuru.co.jp`
