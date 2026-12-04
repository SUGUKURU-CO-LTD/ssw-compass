/**
 * 公開ドキュメントページ本文 (/docs)。
 * Public documentation page body served at /docs.
 * Isi halaman dokumentasi publik yang disajikan di /docs.
 *
 * Anthropic Software Directory Policy はレビュー担当者が事前知識なしに
 * 10分以内で接続とテストを完了できる、安定した公開 URL の掲示を要求する。
 * A stable public URL that lets a reviewer connect and test within 10 minutes
 * without prior product knowledge, per the Anthropic Software Directory Policy.
 * URL publik stabil yang memungkinkan reviewer terhubung dan menguji dalam
 * 10 menit tanpa pengetahuan produk sebelumnya.
 *
 * 内容は docs/submission/example-prompts.md および reviewer-instructions.md
 * のシナリオを再利用する。文面のドリフトを避けるため、変更時は両方を同期すること。
 * Content reuses the scenarios in docs/submission/example-prompts.md and
 * reviewer-instructions.md; keep both in sync when editing.
 */

const MCP_ENDPOINT = "https://mcp.ssw-compass.jp/mcp";

export function renderDocsPage(): string {
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SSW Compass ドキュメント / Documentation / Dokumentasi</title>
</head>
<body>
  <header>
    <h1>SSW Compass Japan — ドキュメント / Documentation / Dokumentasi</h1>
    <p>特定技能（SSW）ビザ手続きについて、出入国在留管理庁などの一次情報源に基づく情報を提供する匿名・読み取り専用の MCP サーバーです。法律相談や代理提出は行いません。</p>
    <p lang="en">SSW Compass is an anonymous, read-only MCP server that provides official-source-grounded information about Japanese Specified Skilled Worker (SSW / 特定技能) visa procedures. It offers information only and does not provide legal advice or file documents on a user's behalf.</p>
    <p lang="id">SSW Compass adalah server MCP anonim dan hanya-baca yang menyediakan informasi tentang prosedur visa Pekerja Berketerampilan Spesifik (SSW) Jepang, berdasarkan sumber resmi. Hanya bersifat informasi, bukan nasihat hukum, dan tidak mengajukan dokumen atas nama pengguna.</p>
  </header>
  <main>
    <section aria-labelledby="connect">
      <h2 id="connect">接続方法 / How to connect / Cara menghubungkan</h2>
      <p>MCP エンドポイント / Endpoint: <code>${MCP_ENDPOINT}</code>（認証不要・匿名アクセス、<code>auth.type: none</code>）</p>
      <h3>Antigravity</h3>
      <pre><code>agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass</code></pre>
      <h3>Claude</h3>
      <ol>
        <li>Claude の設定を開く: <code>Settings → Connectors → Add custom connector</code></li>
        <li>MCP エンドポイントを入力: <code>${MCP_ENDPOINT}</code></li>
        <li><code>Connect</code> をクリック（認証不要・匿名アクセス）。</li>
      </ol>
      <h3>ChatGPT</h3>
      <ol>
        <li>ChatGPT の設定を開く: <code>Settings → Apps &amp; Connectors → Create</code></li>
        <li>MCP エンドポイントを入力: <code>${MCP_ENDPOINT}</code></li>
        <li>認証なしで接続します。</li>
      </ol>
      <h3>Claude Code</h3>
      <pre><code>claude mcp add --transport http ssw-compass ${MCP_ENDPOINT}</code></pre>
      <h3>Cursor</h3>
      <p><code>.cursor/mcp.json</code> に以下を追加します:</p>
      <pre><code>{"mcpServers":{"ssw-compass":{"url":"${MCP_ENDPOINT}"}}}</code></pre>
      <h3>VS Code</h3>
      <p><code>.vscode/mcp.json</code> に以下を追加します:</p>
      <pre><code>{"servers":{"ssw-compass":{"type":"http","url":"${MCP_ENDPOINT}"}}}</code></pre>
      <p>Server Card: <a href="/.well-known/mcp.json">/.well-known/mcp.json</a> ／ AI Catalog: <a href="/.well-known/ai-catalog.json">/.well-known/ai-catalog.json</a> ／ Health check: <a href="/health">/health</a></p>
    </section>

    <section aria-labelledby="tools">
      <h2 id="tools">匿名で使える6つの読み取り専用ツール / Six anonymous read-only tools</h2>
      <ul>
        <li><code>search_visa</code> — 特定技能・関連手続きを一次情報源から検索</li>
        <li><code>classify_procedure</code> — 現在資格・希望資格・所在地から必要な申請種別を判定</li>
        <li><code>get_deadline_timeline</code> — 法定期限タイムライン（随時届出・定期届出・更新・通算5年上限）</li>
        <li><code>list_visa_documents</code> — 申請区分・分野別の必要書類リスト（省略条件適用）</li>
        <li><code>validate_zairyu_compatibility</code> — 在留資格と就労の適合性判定</li>
        <li><code>list_law_updates</code> — 入管法・手数料・様式改正の制度変動フィード</li>
      </ul>
    </section>

    <section aria-labelledby="examples">
      <h2 id="examples">動作例プロンプト / Example prompts / Contoh prompt</h2>

      <article aria-labelledby="ex1">
        <h3 id="ex1">1. 申請種別の判定 / Classify the procedure ( <code>classify_procedure</code> )</h3>
        <p lang="ja">「技能実習2号を農業分野で良好に修了しました。特定技能1号・農業に切り替えるには、どの申請（認定・変更・更新）が必要ですか？試験免除になるかも教えてください。」</p>
        <p lang="en">"I completed Technical Intern Training (ii) in agriculture in good standing. To move to Specified Skilled Worker (i) in agriculture, which application do I need — Certificate of Eligibility, Change of Status, or Extension? Also, am I exempt from the skills and language tests?"</p>
        <p lang="id">"Saya telah menyelesaikan Pemagangan Teknis (ii) di bidang pertanian dengan baik. Untuk pindah ke Pekerja Berketerampilan Spesifik (i) bidang pertanian, permohonan mana yang saya butuhkan? Apakah saya juga dibebaskan dari ujian keterampilan dan bahasa?"</p>
        <p>期待出力 / Expected output: 必要な申請種別と試験免除可能性を一次情報に基づいて説明し、免責事項を含めます。</p>
      </article>

      <article aria-labelledby="ex2">
        <h3 id="ex2">2. 必要書類の確認 / Check required documents ( <code>list_visa_documents</code> )</h3>
        <p lang="ja">「特定技能1号・農業の在留資格変更許可申請で必要な書類の一覧を見せてください。省略できる書類があれば、分けて表示してください。」</p>
        <p lang="en">"Show me the list of documents required for a Change of Status application to Specified Skilled Worker (i) in agriculture. If any documents can be omitted, please separate them out."</p>
        <p lang="id">"Tunjukkan daftar dokumen yang diperlukan untuk permohonan Perubahan Status ke Pekerja Berketerampilan Spesifik (i) bidang pertanian. Jika ada dokumen yang bisa dihilangkan, pisahkan daftarnya."</p>
        <p>期待出力 / Expected output: 申請人・所属機関・分野別資料の書類群を分け、省略可能な書類を「省略候補」として区別します。</p>
      </article>

      <article aria-labelledby="ex3">
        <h3 id="ex3">3. 期限タイムライン / Deadline timeline ( <code>get_deadline_timeline</code> )</h3>
        <p lang="ja">「支援計画を変更した場合の届出期限と様式を確認したいです。あわせて、定期届出や在留期間更新の時期、通算5年の上限についても整理して教えてください。」</p>
        <p lang="en">"I want to check the notification deadline and form for when a support plan changes. Also, please summarize the periodic notification window, the visa extension timing, and the cumulative 5-year cap."</p>
        <p lang="id">"Saya ingin memeriksa tenggat pemberitahuan dan formulir saat rencana dukungan berubah. Tolong rangkum juga periode pemberitahuan berkala, waktu perpanjangan visa, dan batas kumulatif 5 tahun."</p>
        <p>期待出力 / Expected output: 届出期限（事由発生から14日以内）・定期届出期間・更新目安・通算5年上限を時系列で整理します。</p>
      </article>

      <article aria-labelledby="ex4">
        <h3 id="ex4">4. 制度変動フィード / Law updates feed ( <code>list_law_updates</code> )</h3>
        <p lang="ja">「外食業と入管法に関係する最新の制度変更フィードを見せて。施行日、影響範囲、一次ソースも確認したいです。」</p>
        <p lang="en">"Show me the latest law-update feed related to food service and immigration law. I want to check effective dates, affected roles, and primary sources."</p>
        <p lang="id">"Tampilkan feed pembaruan peraturan terbaru terkait layanan makanan dan hukum imigrasi. Saya ingin memeriksa tanggal berlaku, peran terdampak, dan sumber resmi."</p>
        <p>期待出力 / Expected output: 施行日・公表日・影響度・対象ロール・一次ソースリンクを含む制度変動一覧を表示します。</p>
      </article>
    </section>

    <section aria-labelledby="boundary">
      <h2 id="boundary">境界 / Scope and limitations</h2>
      <p>いずれの回答も情報提供のみで、法的助言・行政書士業務ではありません。個人名・在留カード番号・パスポート番号・マイナンバー・完全な生年月日は入力できません（自動的に拒否されます）。すべての回答に免責事項が付与されます。</p>
      <p lang="en">All responses are informational only, not legal advice or gyoseishoshi services. Personal identifiers (names, residence card numbers, passport numbers, individual numbers, full dates of birth) are rejected automatically. Every response includes the standard disclaimer.</p>
    </section>
  </main>
  <footer>
    <p>
      <a href="/privacy">Privacy Policy</a> ·
      <a href="/terms">Terms of Service</a> ·
      <a href="mailto:info@sugu-kuru.co.jp">Support: info@sugu-kuru.co.jp</a>
    </p>
  </footer>
</body>
</html>`;
}
