# スクリーンショット取得手順 / Screenshot Capture Guide / Panduan Pengambilan Tangkapan Layar

> 対象 / Target: Anthropic Connectors Directory（MCP Apps カルーセル）+ OpenAI Apps 提出用スクリーンショット。
> 本番エンドポイント / Production endpoint: `https://mcp.ssw-compass.jp/mcp`
>
> 既存の審査用 PNG は `docs/screenshots/` に 5 枚あります。
> `docs/submission/screenshots/` は提出ポータルへアップロードするコピーを置く作業場所です。

---

## 1. 要件 / Requirements / Persyaratan

- フォーマット: PNG。
- 幅: **1000px 以上**（推奨 1200px）。
- クロップ: **アプリ応答（ウィジェット）のみ**。プロンプト入力欄・チャット履歴・サイドバー・ブラウザクロームを含めない。
- PII を含めない（年月のみ・固有名詞なしのプロンプトを使う）。
- 枚数: **3〜5 枚の PNG**。本パケットは 5 枚を用意する。

---

## 2. 対象ツール → 期待ウィジェット 対応表 / Tool → Widget mapping

SSW Compass の公開読み取り専用 6 ツールすべてに MCP Apps UI ウィジェット（`ui/ssw-*`）と A2UI v1.0 ペイロードが対応しています（加えて Pro ツール用に 2 画面 `ssw-package` / `ssw-approval` があり、合計 8 UI 構成）。

| # | 対象ツール | ウィジェット（`ui/`） | UI Resource URI | 期待される表示 | ファイル名 |
|---|---|---|---|---|---|
| 1 | `classify_procedure` | `ui/ssw-classify` | `ui://compass/classify/1.0.0.html` | 4 ステップの申請種別判定 + 技能実習 分野マッピング警告 | `docs/screenshots/01-classifier.png` |
| 2 | `list_visa_documents` | `ui/ssw-checklist` | `ui://compass/checklist/1.0.0.html` | グループ化された必要書類チェックリスト（省略候補 + 多言語バッジ） | `docs/screenshots/02-documents-checklist.png` |
| 3 | `search_visa` | `ui/ssw-search` | `ui://compass/search/1.0.0.html` | サマリー優先の検索カード（公式ソースは折りたたみ） | `docs/screenshots/03-search-summary.png` |
| 4 | `get_deadline_timeline` | `ui/ssw-timeline` | `ui://compass/timeline/1.0.0.html` | 法定期限タイムライン（関連様式リンク付き） | `docs/screenshots/04-deadline-timeline.png` |
| 5 | `validate_zairyu_compatibility` | `ui/ssw-validate` | `ui://compass/validate/1.0.0.html` | 在留資格×就労の適合性判定（H06 不法就労アラート） | `docs/screenshots/05-zairyu-warning.png` |
| (alt) | `list_law_updates` | `ui/ssw-law-updates` | `ui://compass/law-updates/1.0.0.html` | 制度変動フィード（施行日・影響度・一次ソースリンク付き） | `docs/screenshots/06-law-updates.png` |

> 提出時は `01`〜`05` の 5 PNG（`docs/screenshots/manifest.json`）を使用します。`06-law-updates.png` は必要に応じて差し替え候補として使用します。

---

## 3. 各ウィジェットを出すプロンプト / Prompts that trigger each widget

1. `特定技能1号・農業の手続きで、まず何から確認すべき？` → `search_visa`
2. `技能実習2号から特定技能1号・農業へ変更したい。どの申請で、どの表が必要？` → `classify_procedure`
3. `支援計画を変更したときの届出期限と様式を確認して` → `get_deadline_timeline`
4. `特定技能1号・農業で必要書類チェックリストを見せて。省略できる書類も分けて` → `list_visa_documents`
5. `留学ビザの人を農業でフルタイム雇用してよいか確認して` → `validate_zairyu_compatibility`
6. （差し替え候補）`外食業と入管法に関係する最新の制度変更フィードを見せて` → `list_law_updates`

---

## 4. 受け入れチェック / Acceptance checks

- [ ] プロンプト文・チャット欄・サイドバー・ブラウザクロームが画像に写っていない。
- [ ] アプリカードの幅が 1000px 以上。
- [ ] `pnpm run check:submission:strict` が PASS する。
- [ ] PII（氏名・番号・完全な生年月日）が一切写っていない。
