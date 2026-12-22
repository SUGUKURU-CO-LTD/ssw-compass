# Japan Visa & SSW Compass — 公開ドキュメント / Public Documentation / Dokumentasi Publik

> **バージョン**: `2.2.1` (`2026-12-22`)
> **本番エンドポイント / Production endpoint**: `https://mcp.ssw-compass.jp/mcp`
> **ドキュメントページ / Documentation page**: `https://mcp.ssw-compass.jp/docs`

---

## 1. サービス概要 / Overview / Ikhtisar

Japan Visa & SSW Compass は、日本の**特定技能（SSW）ビザ手続き**に関する情報を、出入国在留管理庁などの**公的一次情報（`*.go.jp`）に基づいて**提供する、独立した民間の公開・匿名・読み取り中心 **MCP アプリ**です。Claude / ChatGPT / Google Antigravity / Cursor / VS Code などの AI アシスタントから接続して利用します。

- 提供主体 / Operator: スグクル株式会社（SUGUKURU CO., LTD.）, 〒899-4332 鹿児島県霧島市国分中央１丁目２−３２ ポーラビル３階
- 認証 / Auth: 公開読み取りツール 6 種は匿名・無料（Server Card `auth.type: "none"`）
- 言語 / Languages: 10 言語入力対応（`ja / en / id / zh-CN / zh-TW / vi / tl / th / km / my`）。Vertex grounding の本格対応は `ja` / `en` / `id`、全言語で定型免責事項を出力。
- ライセンス / License: Apache-2.0

**3 つの根本原則（不変）**
1. 個人情報を扱わない（氏名・在留カード番号・パスポート番号・マイナンバー・完全な生年月日は受け付けない。年月 `YYYY-MM` のみ）。
2. 法律行為はしない（情報提供のみ。全回答に免責事項を付与、改正行政書士法第19条遵守）。
3. 一次情報のみ（公式ソースかつ信頼度 `>= 0.7`。AI の推測にはフォールバックしない）。

---

## 2. 対応ツール（公開 6 + Pro 3） / Tools / Alat

### 公開読み取り専用ツール（6 種・匿名・無料 / L0・L1）

| ツール | 役割 | MCP Apps UI (`ui://`) | A2UI v1.0 |
|---|---|---|---|
| `search_visa` | 一次情報源から特定技能・関連手続きを検索 | `ui://compass/search/1.0.0.html` | `a2ui://ssw-compass/search/*` |
| `classify_procedure` | 現在資格・希望資格・所在地から必要な申請種別を判定 | `ui://compass/classify/1.0.0.html` | `a2ui://ssw-compass/classify/*` |
| `get_deadline_timeline` | 法定期限タイムライン（14日以内届出・定期届出・更新・通算5年上限等） | `ui://compass/timeline/1.0.0.html` | `a2ui://ssw-compass/timeline/*` |
| `list_visa_documents` | 申請区分・分野別の必要書類リスト（省略条件・直接/派遣対応） | `ui://compass/checklist/1.0.0.html` | `a2ui://ssw-compass/checklist/*` |
| `validate_zairyu_compatibility` | 在留資格と就労の適合性判定（H06・派遣2分野制限・特例期間） | `ui://compass/validate/1.0.0.html` | `a2ui://ssw-compass/validate/*` |
| `list_law_updates` | 入管法・手数料・様式改正の制度変動フィード | `ui://compass/law-updates/1.0.0.html` | `a2ui://ssw-compass/law-updates/*` |

公開 6 ツールすべてに MCP Apps インタラクティブ UI（`ui/ssw-*`）と A2UI v1.0 宣言的 UI ペイロード（`application/a2ui+json`）が付属します。

### Pro tier ツール（3 種・契約ユーザー向けゲート / L2, ADR-024）

Pro ツールは契約ユーザー向けです。匿名の `tools/list` には表示されず、認証済み Pro コンテキストでのみ表示されます（Pro 専用 UI 2 画面 `ui://compass/package/1.0.0.html`・`ui://compass/approval/1.0.0.html` と合わせ全 8 UI 構成）。

| ツール | 役割 | スコープ |
|---|---|---|
| `prepare_document_package` | 書類パッケージ生成 + GCS 署名 URL（冪等・CAS） | `compass:draft` |
| `submit_gyoseishoshi_approval` | 行政書士承認の記録（多段承認 MRTR・監査 7年保存） | `compass:approve` |
| `get_package_status` | パッケージ状態照会・完了時は新署名 URL 再発行 | `compass:draft` |

---

## 3. 使い方 / How to use / Cara penggunaan

- **Claude / ChatGPT**: Connectors 設定から `https://mcp.ssw-compass.jp/mcp` を追加（認証不要）。
- **Google Antigravity (AGY)**: `agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass`
- **Claude Code**: `claude mcp add --transport http ssw-compass https://mcp.ssw-compass.jp/mcp`
- 特定技能ビザ手続きについて自然言語で質問すると、一次情報に基づく回答・UI ウィジェット・標準免責事項が返ります。

> 個人情報（氏名・番号・完全な生年月日）は入力しないでください。検出時は自動でブロックされ、処理されません。

---

## 4. 制約・プライバシー / Constraints & Privacy

- **情報提供のみ**。法的助言・行政書士業務（改正行政書士法第19条）ではありません。
- **プライバシーポリシー**: `https://mcp.ssw-compass.jp/privacy`（個人情報を収集・保存せず、7 年間 WORM 監査ログにも PII を含めません。越境移転なし `asia-northeast1`）。
- **利用規約**: `https://mcp.ssw-compass.jp/terms`

---

## 5. 連絡先 / Contact / Kontak

- 運営 / Operator: スグクル株式会社（SUGUKURU CO., LTD.）
- 連絡先 / Contact: `info@sugu-kuru.co.jp`
- 所在地 / Address: 〒899-4332 鹿児島県霧島市国分中央１丁目２−３２ ポーラビル３階
