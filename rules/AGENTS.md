# SSW Compass Japan Rules (`ssw-compass`)

日本の特定技能（SSW）および関連在留手続きの調査・確認・顧客/受入企業向け案内を行う際は、`ssw-compass` MCP サーバー（`https://mcp.ssw-compass.jp/mcp`）を以下の規約に従って使用してください。

## 1. 6 ツール・ゴールデンパス（推奨実行順）

単純なキーワード検索（`search_visa`）だけで済ませず、実務質問には原則次の順で決定論的ツールを組み合わせてください：

1. `classify_procedure` — 現在の在留資格・居住地・希望資格・分野から申請区分（認定/変更/更新）と試験免除可能性を判定
2. `list_visa_documents` — 申請区分・分野・直接/派遣（`employment_arrangement`）・省略プロファイル別に必要書類と省略候補を取得
3. `get_deadline_timeline` — 基準年月（`YYYY-MM`）と届出事由（`eventContext`）から 14 日以内随時届出・定期届出・更新時期・通算 5 年上限を取得
4. `validate_zairyu_compatibility` — 予定業務・雇用形態（`employment_type`）・更新申請受理状態（`renewal_application_accepted`）で不法就労リスク（H06）を点検
5. `list_law_updates` — 直近の入管法・手数料・対象分野・行政書士法改正の影響を確認
6. `search_visa` — 個別要領や Q&A の補足根拠を公式ソースから検索

## 2. 厳守すべき境界（コンプライアンス・プライバシー・安全制御）

- **ゼロ PII 原則**: 氏名、在留カード番号、パスポート番号、マイナンバー、完全な生年月日（`YYYY-MM-DD`）、住所、電話番号、メールアドレスをツール引数やプロンプトに絶対に入れないでください。`yearMonth` / `referenceYearMonth` は `YYYY-MM`、`validate_zairyu_compatibility.expiry_date` 等は実在暦日 `YYYY-MM-DD`（月単位試算時は `YYYY-MM-01`）を使用してください。
- **派遣 2 分野制限**: 特定技能で労働者派遣（`dispatch`）が許可されるのは **農業（`agriculture`）** と **漁業（`fishery`）** のみです。他分野での派遣は不適合として即時警告してください。
- **18 分野の 1 号／2 号区分と分野特例**: 特定技能2号は 11 分野のみ対象であり、**介護**（介護福祉士国家試験合格による在留資格「介護」への移行ルートあり・2号なし）および鉄道・林業・木材産業・自動車運送業・物流倉庫・リネンサプライの 7 分野は特定技能1号のみです。全18分野で初回受入時も在留諸申請前の協議会加入・構成員証明書が必須、介護の訪問系サービス従事には令和7年4月施行要件（初任者研修＋原則実務1年以上＋巡回訪問等実施機関の適合確認書）が必要、外食業1号は令和8年4月13日以降受理の認定申請が不交付・国内変更申請も一部例外を除き原則不許可（更新・2号は通常審査）です。
- **特例期間（入管法第20条第6項）**: 在留期限超過が見込まれる場合でも、満了前の更新申請受理（`renewal_application_accepted: true`）を確認し、一律のオーバーステイ断定を避けて特例期間の案内を行ってください。
- **一次情報限定（`*.go.jp`）と免責保持**: 外部リンクはツール結果に含まれる出入国在留管理庁等の公式 URL（`*.go.jp`）のみを案内し、URL を推測生成しないでください。各レスポンスの `disclaimer`（法務相談・代理業務非提供、改正行政書士法第19条遵守）は絶対に削除・弱体化しないでください。
- **Pro ツール境界**: `prepare_document_package`・`submit_gyoseishoshi_approval`・`get_package_status` は認証・権限（OAuth scope + `gyoseishoshi_verified` + HITL）が必要な契約者向け機能です。匿名セッションでは呼び出さず、必要に応じて公式手順に従い人間・行政書士へエスカレーションしてください。

## 3. 他 MCP サーバーとの相互運用

- **受入企業・派遣先の法人確認（KYB）**: `@sugukuru/mcp-houjin-bangou`（`https://houjin.mcp.sugu-kuru.co.jp/mcp`）で 13 桁法人番号・正式商号・本店所在地・適格請求書（`T`+13桁）登録状況を確認。
- **賃金・派遣単価・需給統計確認**: `ssw-workforce-intel-mcp`（`https://japan-foreign-workforce-data-aeqvsod3aq-an.a.run.app/mcp`）で 47 都道府県・19 分野の外国人雇用統計、令和 8 年度最低賃金比較、労働者派遣法第 23 条第 5 項マージン率試算を確認。
