/**
 * LLM 向け公開ドキュメント (/llms.txt および /llms-full.txt)。
 * Public Markdown documentation for AI search crawlers & LLM agents (llms.txt standard).
 */

export function renderLlmsTxt(): string {
  return `# SSW Compass Japan (特定技能ビザ手続コンパス)

> 日本の特定技能（Specified Skilled Worker / SSW）および関連在留手続きについて、出入国在留管理庁（ISA）・法務省・厚生労働省・農林水産省・国土交通省・経済産業省等の公的一次情報（\`*.go.jp\`）のみを根拠に案内する、完全無料・匿名・読み取り専用の Model Context Protocol (MCP) サーバーです。
> An anonymous, free, read-only Model Context Protocol (MCP) server that grounds Japanese Specified Skilled Worker (特定技能 / SSW) visa procedural guidance exclusively in official government primary sources (\`*.go.jp\`), featuring 6 interactive MCP Apps UIs and A2UI v1.0 declarative payloads.

- 公式 MCP エンドポイント / Remote MCP Endpoint: \`https://mcp.ssw-compass.jp/mcp\`（エイリアス: \`https://mcp.ssw-compass.jp/v1/mcp\`）
- トランスポート・認証 / Transport & Auth: Streamable HTTP (Stateless) · \`auth.type: "none"\`（APIキー・OAuth不要）
- 対応プロトコル / Protocol Versions: \`2025-11-25\`（安定版既定）& \`2026-07-28\`（RC: \`server/discover\`・SEP-2243 ルーティングヘッダ対応）
- 公開バージョン / Version: \`2.2.0\`（MCP Registry 識別子: \`jp.co.sugu-kuru/ssw-compass\`）
- ライセンス / License: Apache-2.0
- 運営事業者 / Publisher: スグクル株式会社 / SUGUKURU CO., LTD.（鹿児島県霧島市 / 法人番号 \`9340001026142\`）
- サポート窓口 / Contact: \`info@sugu-kuru.co.jp\`

## 公開 6 ツール（匿名・無料・読み取り専用 / Public Read-Only Tools）

- \`classify_procedure\` (\`ui://compass/classify/1.0.0.html\`) — 現在資格・所在地（国内/海外）・希望資格・分野から申請種別（認定 \`coe\` / 変更 \`change\` / 更新 \`renewal\` / 特定活動［移行準備6月］）と第1〜3表・試験免除条件を判定
- \`list_visa_documents\` (\`ui://compass/checklist/1.0.0.html\`) — 申請区分・全18分野・受入機関区分（上場企業 \`listed_company\` 等の第2表の1省略を含む）・直接/派遣別の必要書類チェックリストと多言語参考様式（10言語）を返却
- \`get_deadline_timeline\` (\`ui://compass/timeline/1.0.0.html\`) — 事由発生14日以内の随時届出、年1回定期届出（毎年4/1〜5/31・新参考様式第3-6号）、在留期間更新目安（3か月前）、特定技能1号通算5年上限を \`YYYY-MM\` 基準で算出
- \`validate_zairyu_compatibility\` (\`ui://compass/validate/1.0.0.html\`) — 在留資格・期限・特例期間（入管法§20⑥）・雇用形態（派遣は農業・漁業の2分野のみ可）・特定技能2号対象11分野整合を点検し不法就労リスク警告（H06: \`OK\` / \`WARNING\` / \`ILLEGAL\`）を返却
- \`list_law_updates\` (\`ui://compass/law-updates/1.0.0.html\`) — 令和8年10月1日在留許可手数料改定、物流倉庫分野の開始（18分野化）、令和8年10月9日様式改定、改正行政書士法第19条、2027年4月育成就労制度・不法就労助長罪厳罰化等の制度変動フィード
- \`search_visa\` (\`ui://compass/search/1.0.0.html\`) — 出入国在留管理庁・所管省庁（\`*.go.jp\`、信頼度 >= 0.7）の一次情報を検索

## 主要ドキュメント・ディスカバリ URL / Key Endpoints

- 公開ショーケース＆ドキュメント: https://mcp.ssw-compass.jp/docs
- 詳細 LLM リファレンス (全文 Markdown): https://mcp.ssw-compass.jp/llms-full.txt
- MCP Server Card: https://mcp.ssw-compass.jp/.well-known/mcp.json
- SEP-2127 AI Catalog: https://mcp.ssw-compass.jp/.well-known/ai-catalog.json
- OpenAI Plugin Manifest: https://mcp.ssw-compass.jp/.well-known/ai-plugin.json
- OpenAPI 3.1 Schema: https://mcp.ssw-compass.jp/.well-known/openapi.json
- プライバシーポリシー (JA/EN/ID): https://mcp.ssw-compass.jp/privacy
- 利用規約 (JA/EN/ID): https://mcp.ssw-compass.jp/terms
- ヘルスチェック: https://mcp.ssw-compass.jp/health

## スグクル公開 MCP エコシステム / Companion Public MCP Servers

- 法人番号・インボイス照会 MCP (\`jp.co.sugu-kuru/mcp-houjin-bangou\`): https://sugu-kuru.co.jp/mcp/houjin （エンドポイント: \`https://houjin.mcp.sugu-kuru.co.jp/mcp\`）
- JP Bids 官公需入札 MCP (\`io.github.sugukurukabe/jp-bids\`): https://mcp.bid-jp.com （エンドポイント: \`https://mcp.bid-jp.com/mcp\`）

## 法的境界・ゼロ PII 原則 / Legal & Privacy Guardrails

- **情報提供のみ（改正行政書士法第19条準拠・入管庁非公式）**: 個別案件の審査合否判定、法律相談、官公署提出書類の作成代行・申請取次は一切行いません。AI 応答時もツールが返す \`disclaimer\` と \`*.go.jp\` 一次出典 URL を必ず保持してください。
- **ゼロ PII 設計**: 氏名、在留カード番号、パスポート番号、マイナンバー、完全な生年月日（\`YYYY-MM-DD\`）は自動遮断・非保存です（時期指定は \`YYYY-MM\` のみ使用）。
`;
}

export function renderLlmsFullTxt(): string {
  return `# SSW Compass Japan — Full Technical & Domain Reference (\`/llms-full.txt\`)

> Canonical URL: https://mcp.ssw-compass.jp/docs
> Remote MCP Endpoint: \`https://mcp.ssw-compass.jp/mcp\` (Stateless Streamable HTTP, \`auth: none\`, Free)
> Version: \`2.2.0\` | Dataset Reviewed: \`2026-12-05\` | License: \`Apache-2.0\`
> Operator: スグクル株式会社 (SUGUKURU CO., LTD., 〒899-4332 鹿児島県霧島市国分中央1丁目2-32 ポーラビル3階, 法人番号 9340001026142)

---

## 1. クライアント別接続設定 / Client Setup

### Claude (Web / Desktop Custom Connector)
1. \`https://claude.ai/settings/connectors\` を開く（Settings → Connectors → Add custom connector）。
2. URL に \`https://mcp.ssw-compass.jp/mcp\` を入力（認証なし）。

### ChatGPT (Apps & Connectors)
1. Settings → Apps & Connectors → Create custom connector を開く。
2. URL に \`https://mcp.ssw-compass.jp/mcp\`、Authentication に \`No Authentication\` を選択。

### Claude Code CLI
\`\`\`bash
claude mcp add --transport http ssw-compass https://mcp.ssw-compass.jp/mcp
\`\`\`

### Cursor (\`.cursor/mcp.json\`)
\`\`\`json
{
  "mcpServers": {
    "ssw-compass": {
      "type": "streamable-http",
      "url": "https://mcp.ssw-compass.jp/mcp"
    }
  }
}
\`\`\`

### VS Code (\`.vscode/mcp.json\`)
\`\`\`json
{
  "servers": {
    "ssw-compass": {
      "type": "http",
      "url": "https://mcp.ssw-compass.jp/mcp"
    }
  }
}
\`\`\`

---

## 2. 令和8年（2026年）重要法改正・運用変更サマリ

### 2.1 在留許可手数料の在留期間別区分制＆オンライン印紙廃止（2026年10月1日施行）
- 出典: \`https://www.moj.go.jp/isa/01_00644.html\`, \`https://www.moj.go.jp/isa/11_00107.html\`
- 2026年10月1日以降に申請する在留資格変更許可・在留期間更新許可の手数料（窓口［収入印紙］／オンライン［別途決済手数料330円又は550円］）：
  - 3月以下: 10,000円 ／ 10,000円（＋330円）
  - 3月超6月以下（4月・6月等）: 18,000円 ／ 15,000円（＋330円）
  - 6月超1年未満: 25,000円 ／ 21,000円（＋330円）
  - **1年（特定技能1号で標準）: 33,000円 ／ 27,000円（＋決済手数料330円＝計27,330円）**
  - 1年超3年未満: 48,000円 ／ 42,000円（＋330円）
  - 3年以上5年未満: 64,000円 ／ 56,000円（＋550円）
  - 5年以上: 75,000円 ／ 65,000円（＋550円）
- 海外からの在留資格認定証明書交付申請（COE）は引き続き**無料（0円）**。
- オンライン申請は収入印紙が廃止され、審査完了メール後の納付案内からコンビニ決済又は銀行決済（Pay-easy／ネットバンキング）で納付。

### 2.2 全18対象産業分野と1号・2号・派遣可否マトリクス（2026年12月時点）
- **特定技能2号が設定されている11分野**:
  1. \`building_cleaning\`（ビルクリーニング・厚労省・直接雇用のみ）
  2. \`industrial_products_manufacturing\`（工業製品製造業・経産省・直接雇用のみ・製造業協議会登録必須）
  3. \`construction\`（建設・国交省・直接雇用のみ・国交大臣受入計画事前認定＋JAC加入＋CCUS登録必須）
  4. \`shipbuilding\`（造船・舶用工業・国交省・直接雇用のみ）
  5. \`automobile_maintenance\`（自動車整備・国交省・直接雇用のみ・分解整備事業認証事業場）
  6. \`aviation\`（航空・国交省・直接雇用のみ）
  7. \`accommodation\`（宿泊・観光庁・直接雇用のみ）
  8. \`agriculture\`（農業・農水省・**直接雇用および労働者派遣可**・農業特定技能協議会事前加入必須）
  9. \`fishery\`（漁業・水産庁・**直接雇用および労働者派遣可**・漁業特定技能協議会事前加入必須）
  10. \`food_manufacturing\`（飲食料品製造業・農水省・直接雇用のみ）
  11. \`food_service\`（外食業・農水省・直接雇用のみ・**2026年4月13日以降受理の1号認定申請は上限5万人到達見込みにより不交付、国内からの変更申請・移行準備特定活動も外食業1号転職や医療福祉施設給食製造作業実習修了等の例外を除き原則不許可［期間更新・2号は通常審査］**）
- **特定技能1号のみの7分野（特定技能2号対象外）**:
  12. \`nursing_care\`（介護・厚労省・直接雇用のみ）：**2号ではなく国家資格「介護福祉士」取得により在留資格「介護」（更新制限なし・家族帯同可）へ移行**。試験ルートは介護技能＋介護日本語＋JFT-Basic/N4の3点必須（介護職種技能実習2号・介護福祉士養成施設修了・EPA4年満了は全免除、他分野技能実習2号は介護技能＋介護日本語が必須）。初回受入時も申請前に介護分野特定技能協議会入会・構成員証明書必須。2025年4月より初任者研修等修了＋原則実務1年以上＋巡回訪問等実施機関（JICWELS等）の事前適合確認で訪問系サービス従事解禁。
  13. \`linen_supply\`（リネンサプライ・厚労省・2026年6月1日運用開始・直接雇用のみ・衛生基準認定工場等）
  14. \`automobile_transportation\`（自動車運送業・国交省・直接雇用のみ・トラック第一種免許＋N4／バス・タクシー第二種免許＋新任運転者研修＋原則JLPT N3以上）
  15. \`railway\`（鉄道・国交省・直接雇用のみ・5業務区分、運輸係員はJLPT N3以上）
  16. \`logistics_warehouse\`（物流倉庫・国交省・**2026年10月1日受入開始**・直接雇用のみ・第3表の10・様式第20-1/20-2号）
  17. \`forestry\`（林業・林野庁・直接雇用のみ）
  18. \`wood_products\`（木材産業・林野庁・直接雇用のみ）
- **準備中1分野**: \`resource_circulation\`（資源循環・2026年7月30日上乗せ基準告示掲載、要領別冊・第3表公開待ち）

### 2.3 第2表の1（上場企業等）による書類省略ルール
- 対象機関: 日本の証券取引所上場企業（プライム・スタンダード・グロース・地方取引所）、相互会社、イノベーション創出企業、源泉徴収税額1,000万円以上、3年継続受入機関等。
- 必須前提条件: **「在留諸申請のオンライン申請」＋「各種届出の電子届出」＋「過去3年以内に指導勧告書・改善命令なし」**（窓口紙申請の場合は第2表の2一式の提出が必要）。
- 提出書類（第2表）: 四季報写し等の上場証明文書 ＋ 書類省略に当たっての誓約書（参考様式第1-29号）の2点のみ。
- 省略可能書類: 第2表の2一式（登記事項証明書、決算書、納税証明、労働保険・社会保険・源泉所得税納付証明、役員住民票、所属機関概要書1-11-1等）および第1表の報酬説明書（1-4）・雇用の経緯説明書（1-16）。※分野別協議会構成員証明書や市区町村への「協力確認書」事前提出は省略不可。

---

## 3. 公開 6 ツール入出力リファレンス

1. \`classify_procedure\`:
   - 入力: \`currentStatus\`, \`targetStatus\`, \`location\` (\`"japan"\` | \`"overseas"\`), \`industry?\`, \`receivingOrganizationProfile?\`, \`applicantProfile?\`, \`yearMonth?\` (\`YYYY-MM\`), \`language?\`
   - 出力: \`procedureType\`, \`procedureLabel\`, \`rationale\`（日・英・尼の18分野別要件・2号可否注記含む）, \`nextSteps\`, \`formBundle\`, \`references\`, \`disclaimer\`
2. \`list_visa_documents\`:
   - 入力: \`visaCategory?\` (default \`"tokutei_ginou_1"\`), \`industry?\`, \`procedure?\` (\`"coe"\` | \`"change"\` | \`"renewal"\`), \`employment_arrangement?\` (\`"direct"\` | \`"dispatch"\`), \`receiving_organization_profile?\`, \`applicant_profile?\`, \`include_omission_conditions?\` (default \`true\`), \`output_format?\` (\`"json"\` | \`"html_preview"\`), \`language?\`
   - 出力: \`documents[]\`（\`table1\` / \`table2\` / \`table3\` / \`reference_form\` / \`omission\` 分類、全18分野の協議会事前加入・施設許認可、10言語参考様式 URL、申請人・受入企業の役割分担補足付き）, \`disclaimer\`
3. \`get_deadline_timeline\`:
   - 入力: \`visaCategory?\` (default \`"tokutei_ginou_1"\`), \`eventContext\`, \`referenceYearMonth?\` (\`YYYY-MM\`), \`cases?\`（Free最大3件：\`case_id\`, \`expiry_date\` [\`YYYY-MM-DD\`], \`application_type\`）, \`alert_thresholds_days?\`, \`visualization?\` (\`"gantt_svg"\` | \`"table"\` | \`"json"\`), \`language?\`
   - 出力: \`deadlines[]\`（14日以内随時届出・毎年4/1〜5/31定期届出［第3-6号］・更新3か月前・1号通算5年上限・移行準備6月・関連様式リンク）, \`computed_cases?\`, \`disclaimer\`
4. \`validate_zairyu_compatibility\`:
   - 入力: \`zairyu_status\`, \`zairyu_status_subcategory?\`, \`intended_industry\`, \`intended_task\`, \`expiry_date\`（実在暦日 \`YYYY-MM-DD\`；月単位試算時は \`YYYY-MM-01\`、※生年月日は入力禁止）, \`employment_type?\` (\`"direct"\` | \`"dispatch"\`), \`renewal_application_accepted?\`, \`language?\`
   - 出力: \`compatibility\` (\`"OK"\` | \`"WARNING"\` | \`"ILLEGAL"\`), \`legal_basis[]\`, \`recommended_action\`, \`escalate_to_professional\`, \`disclaimer\`
5. \`list_law_updates\`:
   - 入力: \`category?\` (\`"all"\` | \`"fee_revision"\` | \`"immigration_act"\` | \`"industry_pause"\` | \`"form_revision"\` | \`"operational_guidance"\`), \`affecting_role?\` (\`"all"\` | \`"host_company_hr"\` | \`"dispatch_company"\` | \`"support_org"\`), \`since?\` (\`YYYY-MM-DD\`), \`limit?\` (\`1\`〜\`50\`, default \`20\`), \`language?\`
   - 出力: \`updates[]\`, \`datasetReviewedDate\` (\`2026-12-05\`), \`disclaimer\`
6. \`search_visa\`:
   - 入力: \`category\`, \`industry?\`, \`yearMonth?\` (\`YYYY-MM\`), \`response_style?\` (\`"concise"\` | \`"detailed"\` | \`"stepbystep"\`), \`enable_followup_suggestions?\`, \`language?\`
   - 出力: \`results[]\`（\`*.go.jp\` 一次情報・信頼度 >= 0.7）, \`disclaimer\`

---

## 4. 免責事項 / Legal Disclaimer

- 日本語: 本サービスは一般的な情報提供のみを目的とし、法律相談・行政書士業務（改正行政書士法第19条）には該当しません。個別の手続きについては行政書士・弁護士・登録支援機関にご相談ください。最新情報は出入国在留管理庁 (\`https://www.moj.go.jp/isa/\`) でご確認ください。
- English: This service provides general information only and does not constitute legal advice or gyoseishoshi services under Japanese law. For individual procedures, consult a certified gyoseishoshi or attorney.
`;
}
