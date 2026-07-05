# ADR-027: UX 基盤・Pro 商品化・v2 検索運用

## Status

Accepted — 2026-07-06

## Context

SSW Compass は公開・匿名・一般情報中心の MCP App として、6 つの read-only tool を提供している。
Pro tier は ADR-024 で承認済みの 2 つの書き込み系 tool
(`prepare_document_package`, `submit_gyoseishoshi_approval`) と、
読み取りの `get_package_status` に限定される。

一方で、UI widget の bootstrap/skeleton/legal notice が重複し、
Pro artifact は JSON metadata 中心、Vertex AI Search は v2 store routing が
runtime に接続されていなかった。

## Decision

1. UI widget は `@ssw/ui-bridge` を共有基盤とし、language selection、L1 notice、
   disclaimer rendering、skeleton、bootstrap helper、CSS tokens を共通化する。
2. Pro の書類パッケージは入管様式 PDF を改変せず、公式様式リンクと記入値 CSV を
   artifact に含める。CSV は Pro + HITL 境界の中だけで扱う。
3. Pro 課金は MCP widget 内に置かず、`/pro` から Stripe Checkout / Customer Portal に
   外部遷移する。OAuth 2.1 PKCE metadata と token endpoint は MCP resource server 側に置くが、
   Pro token は verified client allowlist を満たす場合のみ発行する。
4. Vertex AI Search は `data/datastore-routing.json` を runtime で読み、tool/industry が渡す
   `dataStoreGroup` を v2 store ID に解決する。`SSW_VERTEX_DATASTORE_ROUTING=legacy` で旧挙動へ戻せる。
5. URL health と law-updates 候補検知は Cloud Scheduler + Cloud Run Job で月次実行する。
   自動 fixture 更新は行わず、人間レビューを必須にする。

## Consequences

- Free tool は引き続き匿名・read-only・情報提供のみで、公開 submission posture は維持される。
- Pro は「売れる中身」として CSV artifact、MRTR 承認開始、running/failed status を持つ。
- v2 store 切替は環境変数で戻せるため、retrieval 評価ハーネスの結果が悪い場合に即時 rollback できる。
- 課金と OAuth は外部導線に限定され、OpenAI/Anthropic widget 内課金 UI のリスクを避ける。
- law-updates は候補検知のみ自動化し、一次ソース確認と fixture 編集は人間が行う。

## Non-Goals

- 入管様式 PDF の改変、代理提出、個別法律判断は行わない。
- ADR-024 で承認されていない新規 mutation tool は追加しない。
- law-updates fixture の自動更新は行わない。
