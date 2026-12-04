# 社内利用ガイド / Internal Onboarding / Panduan Onboarding Internal

スグクル株式会社（SUGUKURU CO., LTD.）のスタッフ（事業運営部・派遣/登録支援担当・行政書士連携担当）が SSW Compass を日常業務で使うための接続・利用手順です。

How Sugukuru staff connect to and use SSW Compass for daily work.  
Cara staf Sugukuru terhubung dan menggunakan SSW Compass untuk pekerjaan harian.

> 本ガイドは **開発者向けではない**。開発環境構築は [`onboarding.md`](onboarding.md) を参照。  
> **現行社内スタック正本**: 候補者・スタッフ・取引先・配置・ビザ案件の唯一の正本は **`ASSEN` / `Drapt`**、労務は **`freee人事労務`**、会計は **`freee会計`**、タスク管理は **`Linear`**（`SLA2` / `DRP`）＋公開 `Slack` スレッド、学習・到達度確認は **`Sugukuru AI Dojo`（`sugukuru-sensei`）** です。SSW Compass は公的一次情報に基づく事前調査・確認用であり、SSOT を直接書き換えません。

---

## 1. SSW Compass とは / What it is / Apa itu

特定技能（SSW）ビザ手続の**公式情報源（出入国在留管理庁 等 `*.go.jp`）に基づく情報**を返す MCP App（v2.2.0）です。

- **読み取り専用・匿名**で利用可能（公開 6 ツール・Free tier、認証不要）。
- 6 つの公開情報ツール: `search_visa` / `classify_procedure` / `get_deadline_timeline` / `list_visa_documents` / `validate_zairyu_compatibility` / `list_law_updates`（全 6 ツールに MCP Apps UI + A2UI v1.0 対応）。
- すべての回答に免責事項が付く。**法律相談・行政書士業務（改正行政書士法第19条）には該当しない**。

本番エンドポイント / Production endpoint:

```
https://mcp.ssw-compass.jp/mcp
```

---

## 2. 接続方法 / How to connect / Cara menghubungkan

### 2-1. Google Antigravity (AGY) — 社内標準プラグイン導入

```bash
agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass
```

スキル（`skills/ssw-visa-compass/SKILL.md`）とルール（`rules/ssw-compass.md`）が同時に導入され、`list_visa_documents` / `get_deadline_timeline` / `list_law_updates` の補助ペイン（`aux_pane`）も利用できます。

### 2-2. Claude Web / ChatGPT Web（ブラウザ利用）

1. **Claude** (`https://claude.ai`) → **Settings** → **Connectors** → **Add custom connector**（または **ChatGPT** → **Settings** → **Apps & Connectors** → **Add custom connector**）。
2. URL に `https://mcp.ssw-compass.jp/mcp` を入力して保存（公開 6 ツールは認証不要）。
3. 新しいチャットで SSW Compass を有効化して質問する。個人情報は絶対に入力しないこと（§5）。

### 2-3. Claude Desktop / Claude Code / Cursor / VS Code

- **Claude Code**:
  ```bash
  claude mcp add --transport http ssw-compass https://mcp.ssw-compass.jp/mcp
  ```
- **Cursor**（`~/.cursor/mcp.json`）: `"type": "streamable-http"`, `"url": "https://mcp.ssw-compass.jp/mcp"`
- **VS Code**（`.vscode/mcp.json`）: `"type": "http"`, `"url": "https://mcp.ssw-compass.jp/mcp"`
- **Claude Desktop**（GUI Connectors 推奨。設定ファイルを使う場合のみ `mcp-remote` ブリッジを使用）:
  ```json
  {
    "mcpServers": {
      "ssw-compass": {
        "command": "npx",
        "args": ["-y", "mcp-remote", "https://mcp.ssw-compass.jp/mcp"]
      }
    }
  }
  ```

---

## 3. 公開 MCP スイートとの社内連携フロー / Cross-Server Workflows

日常業務では、SSW Compass とスグクルの他 2 つの公開 MCP サーバーを組み合わせて使います（学習演習は `Sugukuru AI Dojo` の `sugukuru-sensei` と架空 GREEN データのみを使用）：

| 確認対象 | 使用する MCP サーバー | 確認内容（ゼロ PII 原則） |
|---|---|---|
| 受入企業・派遣先 KYB | `@sugukuru/mcp-houjin-bangou`<br>(`https://houjin.mcp.sugu-kuru.co.jp/mcp`) | 第2表に記載する法人の 13 桁法人番号・正式商号・本店所在地・合併承継・適格請求書（`T`+13桁）登録状況 |
| 賃金・派遣単価・需給 | `ssw-workforce-intel-mcp`<br>(`https://japan-foreign-workforce-data-aeqvsod3aq-an.a.run.app/mcp`) | 47 都道府県の令和 8 年度最低賃金ベンチマーク、19 分野受入枠（805,700 人）、農業・漁業派遣の労働者派遣法第 23 条第 5 項マージン率試算 |
| ビザ手続・書類・期限 | `ssw-compass`<br>(`https://mcp.ssw-compass.jp/mcp`) | 申請区分判定、省略候補付きチェックリスト、14 日以内／定期届出期限、派遣 2 分野・特例期間リスク判定 |

---

## 4. 新人向け標準フロー（6 ツール ゴールデンパス） / New staff workflow

新人は、いきなり「必要書類を教えて」と聞くより、以下の順番で確認します（`ASSEN` / `Drapt` の案件情報を転記する際も、**氏名・番号・賃金単価などの RED/BLACK データは絶対に入力しない**こと）。

### 4-1. 最初の 5 分チェック / First 5-minute check

1. **条件を匿名で整理する**  
   現在の在留資格、海外/国内、希望分野（第17分野 `リネンサプライ` を含む現行有効分野）、雇用形態（直接雇用 / 派遣）を確認する。氏名・在留カード番号は入力しない。
2. **申請種別を判定する (`classify_procedure`)**  
   「認定 / 変更 / 更新」のどれに当たるか、技能実習 2 号/3 号からの試験免除・分野対応リスクがあるかを確認する。
3. **必要書類と省略条件を確認する (`list_visa_documents`)**  
   直接雇用（`direct`）か派遣（`dispatch`）かを明示し、第1表・第2表・第3表、分野別書類、省略候補、多言語参考様式を確認する。
4. **期限を確認する (`get_deadline_timeline`)**  
   年月（`YYYY-MM`）のみを渡し、更新申請、14 日以内随時届出、定期届出（4/1〜5/31）、通算 5 年上限を確認する。
5. **就労リスク・派遣 2 分野・特例期間を確認する (`validate_zairyu_compatibility`)**  
   - **派遣 2 分野制限**: 特定技能で労働者派遣が認められるのは **農業**・**漁業** のみ。他分野で派遣を想定している場合は即座に警告・停止する。
   - **特例期間（入管法第20条第6項）**: 期限超過・直前でも更新申請受理済み（`renewal_application_accepted: true`）か確認する。
6. **制度変動確認 (`list_law_updates`) ＋ 一次情報検索 (`search_visa`) ＋ Linear/上長エスカレーション**  
   最終確認結果を `Linear`（`SLA2` / `DRP`）または公開 `Slack` スレッドで共有し、個別案件の最終判断は行政書士・責任者が行う。

### 4-2. 新人用そのまま使える質問 / Copy-paste prompts

#### 申請種別を確認したい
```text
技能実習2号から特定技能1号・農業へ変更したい候補者がいます。
個人情報は入力しません。
どの申請種別になり、最初に確認すべき条件・必要な表・試験免除の注意点を順番に教えてください。
```

#### 必要書類を確認したい
```text
特定技能1号・農業（直接雇用）の在留資格変更で必要書類を確認したいです。
第1表・第2表・第3表、分野別書類、省略できる可能性がある書類、多言語参考様式を分けて教えてください。
```

#### 期限を確認したい
```text
特定技能1号の更新期限と届出期限を確認したいです。
基準年月は2026-12です。
更新申請、14日以内随時届出、定期届出を分けて、次に確認すべきことを教えてください。
```

#### 就労・派遣・特例期間を確認したい
```text
留学の在留資格の人を農業でフルタイム雇用してよいか確認したいです。
個人情報は入力しません。不法就労リスクと確認すべき許可を教えてください。
```

#### 制度変更を確認したい
```text
特定技能に関する最近の制度変更（リネンサプライや手数料・行政書士法改正など）を、
受入企業・登録支援機関・派遣元担当者向けに整理してください。
```

### 4-3. 回答の読み方とエスカレーション基準

- **公式情報源リンク**: 必ず `*.go.jp` の一次情報リンクを開いて裏取りする。
- **WARNING / ILLEGAL / 要確認**: 推測で進めず **アンドン停止** し、`Linear`（`SLA2`）経由で責任者・行政書士へエスカレーションする。
- **エスカレーション必須条件**: 在留資格と予定業務の不一致が疑われる / 就労制限がある資格（留学・家族滞在・短期滞在等） / 在留期限まで 30 日未満または特例期間確認が必要 / 農業・漁業以外での派遣相談 / 技能実習職種と特定技能分野の対応不明 / 初回受入企業 / 回答に `WARNING` または `ILLEGAL` が出た場合。

---

## 5. 個人情報の取り扱い・データ4色統制 (厳守) / PII & Data Governance

**BLACK・RED データを絶対に入力しないこと。** 入力すると PII ガードで自動ブロックされ、社内規程違反となります。

- **入力禁止（RED/BLACK）**: 氏名、在留カード番号、パスポート番号、マイナンバー、完全な生年月日（`YYYY-MM-DD`）、自宅住所、電話番号、メールアドレス、実在企業・取引先の非公開賃金単価、認証情報・API キー。
- **入力許可**: 年月のみ（例: `2026-12`）、抽象化された在留資格名、希望分野、雇用形態。
- **演習・Dojo 利用時**: `Sugukuru AI Dojo`（`sugukuru-sensei`）や社内練習では 100% 架空の GREEN データのみを使用すること。
- **メモリ保存禁止**: AI クライアントのメモリ機能に在留資格ステータス（`immigration status`）を保存しないこと。

---

## 6. Pro tier (L2 機能・契約者/管理者限定) / Pro tier

`prepare_document_package`・`submit_gyoseishoshi_approval`・`get_package_status` は **Pro tier + 行政書士認証 + HITL ゲート** が必要な L2 機能です。公開ホストでは `SSW_PRO_ROUTES_ENABLED="true"` の環境でのみ Pro ルートが有効化され、匿名セッションでは非表示です。

- トークン管理は管理者が Secret Manager (`ssw-jwt-secret`) を用いて発行し、社内パスワードマネージャ経由で共有します。**Slack や Linear に JWT を平文で貼らないでください。**

---

## 7. 社内での使い分け / Internal usage roles

| 役割 | 主な使い方 | 記録・管理正本 |
|---|---|---|
| 新人・派遣担当 | 申請種別、必要書類、派遣2分野制限、期限の一次確認 | `ASSEN` / `Drapt`・`Linear` (`SLA2`) |
| 登録支援担当 | 14日以内随時届出、支援計画変更、定期届出（4/1〜5/31）の確認 | `ASSEN` / `Drapt` |
| 労務・請求確認 | 賃金比較は `ssw-workforce-intel-mcp`、企業KYBは `mcp-houjin-bangou` を併用 | `freee人事労務` / `freee会計` |
| 行政書士・責任者 | SSW Compass の一次ソース結果を根拠確認に使い、最終判断・承認を実施 | `Linear` + 7年 WORM 監査ログ |

---

## 8. データの鮮度・トラブルシューティング

- 制度変動（`list_law_updates`）は応答に「データ最終確認日」を表示します（更新手順: [`law-updates-maintenance-runbook.md`](law-updates-maintenance-runbook.md)）。
- 公式 URL 死活監視は `pnpm check:url-health` で実施します。

| 症状 | 対処 |
|---|---|
| 接続できない | URL が `https://mcp.ssw-compass.jp/mcp`（末尾 `/mcp`）か確認 |
| 「個人情報は入力できません」と返る | 氏名・番号・完全な日付（`YYYY-MM-DD`）を入力していないか確認（§5） |
| 農業・漁業以外で派遣が拒否される | 仕様どおり。特定技能の派遣は農業・漁業の 2 分野のみ適法 |
| Pro 機能が拒否される | 契約/JWT/行政書士認証を確認（`SSW_PRO_ROUTES_ENABLED` 設定環境限定） |
| 回答が判断しきれない | `4-3. エスカレーション基準` に従い `Linear`（`SLA2`）で責任者へ回す |

運営・問い合わせ先: `info@sugu-kuru.co.jp`（スグクル株式会社 / `SUGUKURU CO., LTD.`）
