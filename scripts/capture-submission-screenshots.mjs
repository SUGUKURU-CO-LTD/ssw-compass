import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";

const MCP_URL = process.env["MCP_URL"] ?? "https://mcp.ssw-compass.jp/mcp";
const ROOT = process.cwd();
const OUTPUT_DIR = resolve(ROOT, "docs/screenshots");
const OGP_OUTPUT_PATH = resolve(ROOT, "apps/server/assets/ogp.png");
const TMP_DIR = join(tmpdir(), "ssw-compass-submission-screenshots");
const RPC_TIMEOUT_MS = Number(process.env["MCP_CAPTURE_TIMEOUT_MS"] ?? "20000");

function resolveChromeBinary() {
  if (process.env["CHROME_PATH"] && existsSync(process.env["CHROME_PATH"])) {
    return process.env["CHROME_PATH"];
  }
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

const CHROME = resolveChromeBinary();

const NOTICE = "📍 一般情報の羅針盤 — 個別案件は行政書士へ";
const AS_OF = "情報基準日";
const DISCLAIMER_FALLBACK =
  "本回答は一般情報の提供であり、法律相談・行政書士業務には該当しません。個別の手続きについては行政書士・弁護士・登録支援機関にご相談ください。最新情報は出入国在留管理庁 (https://www.moj.go.jp/isa/) でご確認ください。";

let nextRpcId = 1;

function parseMcpBody(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) {
    return JSON.parse(trimmed);
  }
  const line = text.split(/\r?\n/).find((candidate) => candidate.startsWith("data: "));
  if (line === undefined) {
    throw new Error(`No JSON or SSE data line found. Response starts with: ${text.slice(0, 200)}`);
  }
  return JSON.parse(line.slice("data: ".length));
}

async function rpc(method, params, sessionId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (sessionId !== undefined) {
    headers["Mcp-Session-Id"] = sessionId;
  }
  const response = await fetch(MCP_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: nextRpcId, method, params }),
    signal: controller.signal,
  });
  try {
    nextRpcId += 1;
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${method} failed: HTTP ${response.status} ${text.slice(0, 300)}`);
    }
    return { response, payload: parseMcpBody(text) };
  } finally {
    clearTimeout(timeout);
  }
}

async function createSession() {
  const init = await rpc("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {
      extensions: {
        "io.modelcontextprotocol/ui": {
          mimeTypes: ["text/html;profile=mcp-app"],
        },
      },
    },
    clientInfo: { name: "ssw-screenshot-capture", version: "2.2.0" },
  });
  const sessionId = init.response.headers.get("mcp-session-id") ?? undefined;
  return { statelessOk: Boolean(init.payload?.result), sessionId };
}

async function callTool(sessionId, name, args) {
  console.log(`Calling ${name} ...`);
  const result = await rpc("tools/call", { name, arguments: args }, sessionId);
  const structured = result.payload.result?.structuredContent;
  if (structured === undefined) {
    throw new Error(`${name} did not return structuredContent`);
  }
  return structured;
}

async function toolOrFixture(session, name, args, fixture) {
  if (!session?.statelessOk) return fixture;
  try {
    return await callTool(session.sessionId, name, args);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Using fixture for ${name}: ${message}`);
    return fixture;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    if (char === "&") return "&amp;";
    if (char === "<") return "&lt;";
    if (char === ">") return "&gt;";
    if (char === '"') return "&quot;";
    return "&#39;";
  });
}

function styleFor(appName) {
  const html = readFileSync(resolve(ROOT, "ui", appName, "mcp-app.html"), "utf-8");
  const match = /<style>([\s\S]*?)<\/style>/.exec(html);
  if (match?.[1] === undefined) throw new Error(`No style block found for ${appName}`);
  return `${match[1]}
    :root { color-scheme: light; }
    html, body { background: #ffffff !important; color: #111827 !important; width: 1200px; }
    #root { max-width: 1152px; padding: 20px 24px; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  `;
}

function page(title, appName, body) {
  return `<!doctype html>
<html lang="ja" data-theme="light">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=1200, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <style>${styleFor(appName)}</style>
  </head>
  <body><div id="root">${body}</div></body>
</html>`;
}

function chips(options, selected, disabled = false) {
  return `<div class="chip-row">${options
    .map(([value, label]) => {
      const selectedClass = value === selected ? " chip--selected" : "";
      return `<button type="button" class="chip${selectedClass}"${disabled ? " disabled" : ""}>${escapeHtml(label)}</button>`;
    })
    .join("")}</div>`;
}

function renderClassifier(result) {
  const bundle = result.formBundle ?? {};
  const procedure = bundle.procedure ?? "change";
  const org = bundle.receivingOrganizationProfile ?? "listed_company";
  const applicant = bundle.applicantProfile ?? "technical_intern_2_same_field";
  const industry = bundle.industry ?? "agriculture";
  const requiredSections = bundle.requiredSections ?? ["table1", "table2_1", "table3"];
  const omittedSections = bundle.omittedSections ?? ["table2_2", "table2_3"];
  const sections = {
    table1: "第1表 (申請人・雇用契約・支援計画)",
    table2_1: "第2表の1 (上場企業等の省略対象機関)",
    table2_2: "第2表の2 (一般法人)",
    table2_3: "第2表の3 (個人事業主)",
    table3: "第3表 (分野別必要書類)",
  };
  const body = `
    <small class="notice-l1" role="note">${escapeHtml(NOTICE)}</small>
    <article class="decision classifier" tabindex="0">
      <h3>申請ルート判定: ${escapeHtml(result.procedureLabel?.ja ?? "在留資格変更許可申請")}</h3>
      <p class="rationale">${escapeHtml(result.rationale ?? "")}</p>
      <section class="classifier-step"><h4>1. どの申請か</h4>${chips(
        [
          ["coe", "認定 (海外呼寄せ)"],
          ["change", "変更 (国内切替)"],
          ["renewal", "更新"],
        ],
        procedure,
      )}</section>
      <section class="classifier-step"><h4>2. 所属機関の状況</h4>${chips(
        [
          ["same_fiscal_year_repeat", "同年度2人目以降"],
          ["listed_company", "上場企業 (第2表の1)"],
          ["table2_1_eligible", "第2表の1 該当"],
          ["corporation", "法人 (第2表の2)"],
          ["sole_proprietor", "個人事業主"],
        ],
        org,
      )}</section>
      <section class="classifier-step"><h4>3. 申請人の状況</h4>${chips(
        [
          ["technical_intern_2_same_field", "技能実習2号・同分野"],
          ["technical_intern_2_different_field", "技能実習2号・異分野"],
          ["no_exemption", "試験ルート (免除なし)"],
          ["sector_exception", "分野固有例外"],
        ],
        applicant,
      )}</section>
      <div class="profile-warning">
        技能実習の職種・作業と特定技能分野の対応を公式資料で確認してください。<br />
        同一分野として扱える場合のみ技能試験・日本語試験の両方が免除候補になります（介護分野の異分野実習修了者は介護技能・介護日本語評価試験が必須）。
      </div>
      <section class="classifier-step"><h4>4. 対象産業分野（全18分野対応）</h4>${chips(
        [
          ["agriculture", "農業"],
          ["fishery", "漁業"],
          ["nursing_care", "介護"],
          ["construction", "建設"],
          ["industrial_products_manufacturing", "工業製品製造"],
          ["building_cleaning", "ビルクリーニング"],
          ["linen_supply", "リネンサプライ"],
          ["automobile_maintenance", "自動車整備"],
          ["aviation", "航空"],
          ["accommodation", "宿泊"],
          ["food_manufacturing", "飲食料品製造"],
          ["food_service", "外食"],
          ["shipbuilding", "造船・舶用工業"],
          ["automobile_transportation", "自動車運送"],
          ["railway", "鉄道"],
          ["logistics_warehouse", "物流倉庫"],
          ["forestry", "林業"],
          ["wood_products", "木材産業"],
        ],
        industry,
      )}</section>
      <section class="result-panel">
        <h4>必要になる表</h4>
        <ul>${requiredSections.map((section) => `<li>${escapeHtml(sections[section] ?? section)}</li>`).join("")}</ul>
        ${
          omittedSections.length > 0
            ? `<p class="omission">省略候補: ${omittedSections.map((section) => sections[section] ?? section).join(" / ")}</p>`
            : ""
        }
      </section>
      <div class="action-row"><button type="button" class="primary-action">必要書類チェックリストを取得</button></div>
    </article>
    <p role="note" class="disclaimer">${escapeHtml(result.disclaimer ?? DISCLAIMER_FALLBACK)}</p>
    <p class="meta">${AS_OF}: ${escapeHtml(result.asOf ?? "2026-12-05")}</p>`;
  return page("SSW Compass classifier", "ssw-classify", body);
}

function trustBadge(_trustLevel) {
  return `<span class="trust-badge trust-badge--primary" aria-label="一次情報">一次情報</span>`;
}

function statusLabel(status) {
  const labels = {
    required: "必須",
    omitted_due_to_category: "条件により省略可",
    applicant_specific: "条件付・該当者のみ",
    sector_specific: "分野固有",
  };
  return labels[status] ?? status;
}

function renderChecklist(result) {
  const groups = [
    ["table1", "第1表: 申請人・契約"],
    ["table2", "第2表: 所属機関（上場企業区分）"],
    ["table3", "第3表: 分野別固有書類"],
    ["reference_form", "参考様式（母国語確認対象）"],
    ["omission", "省略候補（第2表の1適用時）"],
  ];
  const rows = groups
    .map(([group, title]) => {
      const docs = result.documents.filter((doc) => doc.group === group).slice(0, 2);
      if (docs.length === 0) return "";
      const items = docs
        .map((doc, index) => {
          const languageBadges = [
            doc.applicantUnderstandingRequired
              ? `<span class="language-badge language-badge--required">母国語確認</span>`
              : "",
            doc.multilingualTemplateAvailable
              ? `<span class="language-badge language-badge--available">10言語様式あり</span>`
              : "",
          ].join("");
          const checked = index === 0 && group === "table1" ? " checked" : "";
          return `<li class="doc-row">
            <input type="checkbox"${checked} />
            <div class="doc-meta">
              <label class="doc-label">
                <h3>${escapeHtml(doc.label?.ja ?? doc.id)}
                  <span class="status-badge status-${escapeHtml(doc.status)}">${escapeHtml(statusLabel(doc.status))}</span>
                  ${trustBadge(doc.trustLevel)}
                </h3>
              </label>
              <p class="desc">${escapeHtml(doc.description)}</p>
              <div class="language-badges">${languageBadges}</div>
              ${doc.ministry ? `<small class="ministry">所管: ${escapeHtml(doc.ministry)}</small>` : ""}
            </div>
          </li>`;
        })
        .join("");
      return `<section class="doc-group"><h2>${escapeHtml(title)}</h2><ul>${items}</ul></section>`;
    })
    .join("");
  const body = `
    <small class="notice-l1" role="note">${escapeHtml(NOTICE)}</small>
    <div class="doc-list">${rows}</div>
    <p role="note" class="disclaimer">${escapeHtml(result.disclaimer ?? DISCLAIMER_FALLBACK)}</p>
    <p class="meta">${AS_OF}: ${escapeHtml(result.asOf ?? "2026-12-05")}</p>`;
  return page("SSW Compass document checklist", "ssw-checklist", body);
}

function renderSearch(result) {
  const firstTitles = result.results
    .slice(0, 3)
    .map((item) => item.title)
    .join(" / ");
  const sourceItems = result.results
    .slice(0, 3)
    .map(
      (item) =>
        `<li style="margin:6px 0;font-size:0.86rem;"><strong>${escapeHtml(item.title)}</strong> — <span style="color:#1d4ed8;">${escapeHtml(item.sourceUrl)}</span></li>`,
    )
    .join("");
  const body = `
    <small class="notice-l1" role="note">${escapeHtml(NOTICE)}</small>
    <article class="summary-card">
      <h2>出入国在留管理庁・関係省庁 一次情報サマリ</h2>
      <p>${escapeHtml(`${result.results.length}件の公式一次情報（*.go.jp）を確認しました。申請種別 → 必要書類（省略条件） → 法定期限の順に整理できます。主な根拠: ${firstTitles}`)}</p>
      <div class="followup-row">
        <span class="followup-chip">申請種別を判定する</span>
        <span class="followup-chip">必要書類を確認する</span>
        <span class="followup-chip">法定期限を確認する</span>
      </div>
      <ul style="margin:12px 0 4px;padding-left:18px;">${sourceItems}</ul>
    </article>
    <p role="note" class="disclaimer">${escapeHtml(result.disclaimer ?? DISCLAIMER_FALLBACK)}</p>
    <p class="meta">${AS_OF}: ${escapeHtml(result.asOf ?? "2026-12-05")}</p>`;
  return page("SSW Compass search summary", "ssw-search", body);
}

function renderTimeline(result) {
  const rows = result.deadlines
    .map((deadline) => {
      const forms =
        Array.isArray(deadline.relatedForms) && deadline.relatedForms.length > 0
          ? `<div class="related-forms"><strong>公式届出様式</strong><ul>${deadline.relatedForms
              .map(
                (form) =>
                  `<li><a href="${escapeHtml(form.sourceUrl)}">${escapeHtml(form.title)}</a></li>`,
              )
              .join("")}</ul></div>`
          : "";
      return `<li class="deadline" tabindex="0">
        <h3>${escapeHtml(deadline.label?.ja ?? deadline.kind)} ${trustBadge(deadline.trustLevel)}</h3>
        <span class="relative">${escapeHtml(deadline.relativeLabel?.ja ?? "")}</span>
        ${deadline.dueBy ? `<span class="due-by">開始目安: ${escapeHtml(deadline.dueBy)}</span>` : ""}
        <p class="description">${escapeHtml(deadline.description)}</p>
        ${forms}
      </li>`;
    })
    .join("");
  const body = `
    <small class="notice-l1" role="note">${escapeHtml(NOTICE)}</small>
    <section><h2 class="sr-only">期限タイムライン</h2><ul class="timeline">${rows}</ul></section>
    <p role="note" class="disclaimer">${escapeHtml(result.disclaimer ?? DISCLAIMER_FALLBACK)}</p>
    <p class="meta">${AS_OF}: ${escapeHtml(result.asOf ?? "2026-12-05")}</p>`;
  return page("SSW Compass deadline timeline", "ssw-timeline", body);
}

function renderZairyu(result) {
  const issues = (result.legal_basis ?? [])
    .map((basis) => `<li>${escapeHtml(basis)}</li>`)
    .join("");
  const body = `
    <small class="notice-l1" role="note">${escapeHtml(NOTICE)}</small>
    <div class="traffic-card traffic-card--ILLEGAL" role="status">
      <div class="traffic-lights" aria-hidden="true">
        <span class="light"></span><span class="light"></span><span class="light light--active"></span>
      </div>
      <span class="traffic-text">判定結果: ${escapeHtml(result.compatibility)} — H06 不法就労リスク警告</span>
    </div>
    <article class="panel">
      <h2>在留資格と業務・雇用形態の適合性チェック</h2>
      <div class="action"><h3>推奨アクション</h3><p>${escapeHtml(result.recommended_action)}</p></div>
      ${issues.length > 0 ? `<div class="basis"><h3>法的根拠</h3><ul>${issues}</ul></div>` : ""}
      <div class="cta cta--escalate">労働者派遣は農業・漁業の2分野のみ可 ／ 資格外就労は行政書士・弁護士へ即時確認</div>
      <p class="disclaimer">${escapeHtml(result.disclaimer ?? DISCLAIMER_FALLBACK)}</p>
    </article>`;
  return page("SSW Compass zairyu warning", "ssw-validate", body);
}

function renderLawUpdates(result) {
  const cards = result.updates
    .slice(0, 3)
    .map((u) => {
      const sevLabel =
        u.impact_severity === "critical" ? "重大" : u.impact_severity === "major" ? "重要" : "軽微";
      return `<li class="update-card">
        <div class="badges">
          <span class="badge badge--${escapeHtml(u.impact_severity)}">${escapeHtml(sevLabel)}</span>
          <span class="badge badge--info">施行日: ${escapeHtml(u.effective_date)}</span>
        </div>
        <h3>${escapeHtml(u.title_ja)}</h3>
        <p>${escapeHtml(u.summary_ja)}</p>
        <p class="meta">出典: ${escapeHtml((u.source_urls ?? [])[0] ?? "https://www.moj.go.jp/isa/")}</p>
      </li>`;
    })
    .join("");
  const body = `
    <small class="notice-l1" role="note">${escapeHtml(NOTICE)}</small>
    <section class="summary-card">
      <div class="summary-header">
        <h2>制度変動フィード（入管法・手数料・18分野・様式改正）</h2>
        <span class="freshness-badge freshness-badge--fresh">✓ 最新確認済み (${escapeHtml(result.datasetReviewedDate)})</span>
      </div>
      <p>データ最終確認日: ${escapeHtml(result.datasetReviewedDate)} / 一次ソース（*.go.jp）検証済み</p>
      <div class="filter-row">
        <button type="button" class="filter-pill filter-pill--active">すべて</button>
        <button type="button" class="filter-pill">手数料改定</button>
        <button type="button" class="filter-pill">運用要領変更</button>
        <button type="button" class="filter-pill">入管法改正</button>
        <button type="button" class="filter-pill">様式改正</button>
      </div>
    </section>
    <ul class="updates">${cards}</ul>
    <p role="note" class="disclaimer">${escapeHtml(result.disclaimer ?? DISCLAIMER_FALLBACK)}</p>`;
  return page("SSW Compass law updates", "ssw-law-updates", body);
}

function renderOgpCard() {
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=1200, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1200px;
      height: 630px;
      overflow: hidden;
      font-family: "Inter", "Hiragino Sans", "Yu Gothic UI", "Meiryo", sans-serif;
      background: radial-gradient(circle at 86% 18%, rgba(56, 189, 248, 0.24), transparent 44%),
                  radial-gradient(circle at 12% 88%, rgba(251, 191, 36, 0.16), transparent 38%),
                  linear-gradient(135deg, #061527 0%, #0c2543 52%, #13365e 100%);
      color: #f8fafc;
    }
    .frame {
      width: 1200px;
      height: 630px;
      padding: 48px 58px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      border: 1px solid rgba(56, 189, 248, 0.28);
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .brand svg {
      width: 68px;
      height: 68px;
      border-radius: 16px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
    }
    .brand-meta {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .eyebrow {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #38bdf8;
      text-transform: uppercase;
    }
    .version-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(16, 185, 129, 0.18);
      border: 1px solid rgba(52, 211, 153, 0.45);
      color: #6ee7b7;
      padding: 8px 18px;
      border-radius: 999px;
      font-size: 16px;
      font-weight: 700;
    }
    .center {
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 1060px;
    }
    h1 {
      font-size: 52px;
      font-weight: 800;
      line-height: 1.2;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    h1 span {
      color: #38bdf8;
    }
    .lead {
      font-size: 23px;
      line-height: 1.5;
      color: #cbd5e1;
      font-weight: 500;
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 6px;
    }
    .pill {
      background: rgba(15, 23, 42, 0.62);
      border: 1px solid rgba(148, 163, 184, 0.32);
      color: #e2e8f0;
      padding: 10px 18px;
      border-radius: 12px;
      font-size: 18px;
      font-weight: 600;
    }
    .pill strong {
      color: #fbbf24;
    }
    .bottom-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 22px;
      border-top: 1px solid rgba(148, 163, 184, 0.22);
    }
    .endpoint {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      background: rgba(2, 6, 23, 0.72);
      border: 1px solid rgba(56, 189, 248, 0.45);
      padding: 10px 20px;
      border-radius: 10px;
      font-family: Consolas, "JetBrains Mono", monospace;
      font-size: 20px;
      color: #f8fafc;
    }
    .endpoint-tag {
      background: #2563eb;
      color: #fff;
      font-family: "Inter", sans-serif;
      font-size: 13px;
      font-weight: 800;
      padding: 4px 9px;
      border-radius: 6px;
      letter-spacing: 0.05em;
    }
    .publisher {
      text-align: right;
      font-size: 16px;
      color: #94a3b8;
      line-height: 1.45;
    }
    .publisher strong {
      color: #f1f5f9;
    }
  </style>
</head>
<body>
  <div class="frame">
    <div class="top-bar">
      <div class="brand">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="48 48 416 416"><defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0A2540"/><stop offset="100%" stop-color="#173A63"/></linearGradient><linearGradient id="n" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient><linearGradient id="s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E2E8F0"/><stop offset="100%" stop-color="#94A3B8"/></linearGradient></defs><rect x="48" y="48" width="416" height="416" rx="92" fill="url(#bg)" stroke="#38BDF8" stroke-width="10"/><circle cx="256" cy="256" r="148" fill="none" stroke="#38BDF8" stroke-width="6" opacity="0.4"/><circle cx="256" cy="256" r="124" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.22"/><line x1="256" y1="92" x2="256" y2="118" stroke="#FBBF24" stroke-width="10" stroke-linecap="round"/><line x1="256" y1="394" x2="256" y2="420" stroke="#94A3B8" stroke-width="7" stroke-linecap="round"/><line x1="92" y1="256" x2="118" y2="256" stroke="#38BDF8" stroke-width="7" stroke-linecap="round"/><line x1="394" y1="256" x2="420" y2="256" stroke="#38BDF8" stroke-width="7" stroke-linecap="round"/><g transform="rotate(32 256 256)"><polygon points="256,122 294,256 256,242 218,256" fill="url(#n)"/><polygon points="256,390 294,256 256,270 218,256" fill="url(#s)"/></g><circle cx="256" cy="256" r="20" fill="#0A2540" stroke="#FFFFFF" stroke-width="5"/><circle cx="256" cy="256" r="7" fill="#38BDF8"/></svg>
        <div class="brand-meta">
          <span class="eyebrow">Official-Source Grounded Remote MCP Server</span>
          <span style="font-size:22px;font-weight:700;color:#f8fafc;">SSW Compass Japan &nbsp;·&nbsp; v2.2.0</span>
        </div>
      </div>
      <span class="version-pill">完全無料 · 認証不要 · 読み取り専用</span>
    </div>

    <div class="center">
      <h1>日本の<span>特定技能ビザ手続</span>を、AIで正確に。</h1>
      <p class="lead">出入国在留管理庁・関係省庁の公開一次情報（*.go.jp）のみを根拠に、申請ルート判定・省略条件付き必要書類・就労適合性・法定期限を対話型 UI で案内。</p>
      <div class="pills">
        <div class="pill"><strong>全18分野</strong>（物流倉庫・リネンサプライ含む）</div>
        <div class="pill"><strong>令和8年10月</strong> 新手数料・改定様式対応</div>
        <div class="pill"><strong>6ツール + 6対話UI</strong>（MCP Apps / A2UI）</div>
        <div class="pill"><strong>ゼロ PII</strong>（個人番号・旅券番号自動拒否）</div>
      </div>
    </div>

    <div class="bottom-bar">
      <div class="endpoint">
        <span class="endpoint-tag">MCP</span>
        <span>https://mcp.ssw-compass.jp/mcp</span>
      </div>
      <div class="publisher">
        <strong>スグクル株式会社 (SUGUKURU CO., LTD.)</strong><br />
        情報提供のみ・行政書士業務非該当（入管庁非公式）
      </div>
    </div>
  </div>
</body>
</html>`;
}

const FIXTURES = {
  classifier: {
    procedureType: "tokutei_katsudo_bridge",
    procedureLabel: {
      ja: "在留資格変更許可申請（特定技能1号 又は 特定活動6月移行準備）",
      en: "Change of Status",
      id: "Perubahan Status",
    },
    rationale:
      "技能実習2号・3号を良好に修了した方が特定技能1号へ移行する場合、必要書類や分野別協議会の構成員証明書等が在留期限内に整えば直接『特定技能1号』への在留資格変更許可申請が可能であり、準備に時間を要する場合は特定活動（特定技能1号移行準備・原則6月・通算5年上限に算入）を利用できます。",
    formBundle: {
      procedure: "change",
      receivingOrganizationProfile: "listed_company",
      applicantProfile: "technical_intern_2_same_field",
      industry: "agriculture",
      requiredSections: ["table1", "table2_1", "table3"],
      omittedSections: ["table2_2", "table2_3"],
    },
    references: [],
    disclaimer: DISCLAIMER_FALLBACK,
    asOf: "2026-12-05",
  },
  checklist: {
    documents: [
      {
        id: "employment_contract",
        label: { ja: "特定技能雇用契約書の写し（参考様式第1-5号）" },
        description:
          "【受入企業作成・申請人母国語確認＆双方署名】申請人が十分に理解できる言語（英語及び9か国語併記版）で確認・署名が必要です。",
        status: "required",
        group: "table1",
        trustLevel: "primary_source",
        ministry: "出入国在留管理庁",
        applicantUnderstandingRequired: true,
        multilingualTemplateAvailable: true,
      },
      {
        id: "fee_sheet",
        label: {
          ja: "在留許可手数料（令和8年10月改定：1年許可は窓口33,000円／オンライン27,000円＋330円）",
        },
        description:
          "【許可時納付】2026年10月1日施行の在留期間別新料金。オンライン申請は収入印紙廃止・コンビニ／銀行決済化（認定申請は無料）。",
        status: "required",
        group: "table1",
        trustLevel: "primary_source",
        ministry: "出入国在留管理庁",
      },
      {
        id: "listed_company_proof",
        label: { ja: "四季報の写し又は上場証明文書 ＋ 書類省略の誓約書（参考様式第1-29号）" },
        description:
          "【第2表の1・上場企業区分】オンライン申請＋電子届出＋過去3年指導勧告なしを条件に、第2表の2一式を省略できます。",
        status: "required",
        group: "table2",
        trustLevel: "primary_source",
        ministry: "出入国在留管理庁",
      },
      {
        id: "nursing_council",
        label: { ja: "分野別特定技能協議会の構成員証明書・分野誓約書（初回受入時も申請前手続）" },
        description:
          "【第3表・分野固有】介護・農業等では初回受入時も申請前の協議会入会・証明書取得が必須です。",
        status: "sector_specific",
        group: "table3",
        trustLevel: "primary_source",
        ministry: "所管省庁 / 出入国在留管理庁",
      },
      {
        id: "support_plan",
        label: { ja: "1号特定技能外国人支援計画書の写し（参考様式第1-17号）" },
        description:
          "【受入企業作成・申請人母国語確認＆署名】地方公共団体の共生施策（協力確認書）も踏まえて作成します。",
        status: "required",
        group: "reference_form",
        trustLevel: "primary_source",
        ministry: "出入国在留管理庁",
        applicantUnderstandingRequired: true,
        multilingualTemplateAvailable: true,
      },
      {
        id: "omitted_table2",
        label: {
          ja: "省略対象：第2表の2（登記事項証明書・決算書・納税／社保納付証明）＋報酬説明書（1-4）・雇用経緯説明書（1-16）",
        },
        description: "上場企業（第2表の1）または同一年度2人目以降の区分適用時に提出省略可能です。",
        status: "omitted_due_to_category",
        group: "omission",
        trustLevel: "primary_source",
        ministry: "出入国在留管理庁",
      },
    ],
    disclaimer: DISCLAIMER_FALLBACK,
    asOf: "2026-12-05",
  },
  search: {
    results: [
      {
        title: "在留資格「特定技能」提出書類一覧表・確認表（令和8年10月9日改定）",
        snippet: "第1表・第2表・第3表（全18分野）の最新公式チェックリスト。",
        sourceUrl: "https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html",
        sourceType: "primary_source",
        sourceDate: "2026-10-09",
        confidence: 0.96,
      },
      {
        title: "在留手続手数料の改定及びオンライン手数料納付（令和8年10月1日施行）",
        snippet: "1年許可：窓口33,000円／オンライン27,000円＋決済手数料330円。",
        sourceUrl: "https://www.moj.go.jp/isa/01_00644.html",
        sourceType: "primary_source",
        sourceDate: "2026-10-01",
        confidence: 0.94,
      },
      {
        title: "特定技能に関する参考様式・多言語翻訳版一覧（10言語対応）",
        snippet: "参考様式第1-3号・1-5号・1-6号・1-17号等の最新様式。",
        sourceUrl: "https://www.moj.go.jp/isa/applications/ssw/10_00020.html",
        sourceType: "primary_source",
        sourceDate: "2026-10-09",
        confidence: 0.91,
      },
    ],
    disclaimer: DISCLAIMER_FALLBACK,
    asOf: "2026-12-05",
  },
  timeline: {
    deadlines: [
      {
        kind: "notification_14days",
        label: { ja: "随時届出（事由発生から14日以内）" },
        description:
          "支援計画の変更・雇用契約の変更／終了等が発生した際、14日以内に出入国在留管理庁へ届け出ます（第2表の1省略機関は電子届出必須）。",
        relativeLabel: { ja: "事由発生から14日以内" },
        relatedForms: [
          {
            id: "ref-3-2-support-plan-change",
            title: "支援計画変更に係る届出書（参考様式第3-2号）",
            sourceUrl: "https://www.moj.go.jp/isa/content/001340521.xlsx",
          },
        ],
        trustLevel: "primary_source",
      },
      {
        kind: "annual_report",
        label: { ja: "定期届出（毎年4月1日〜5月31日・年1回）" },
        description:
          "2025年4月より新参考様式第3-6号に一本化。前年度（4/1〜3/31）の実施状況を毎年4月1日〜5月31日に提出します。",
        relativeLabel: { ja: "毎年4月1日〜5月31日" },
        relatedForms: [
          {
            id: "ref-3-6-regular-report",
            title: "受入れ・活動・支援実施状況に係る届出書（参考様式第3-6号）",
            sourceUrl: "https://www.moj.go.jp/isa/content/001454511.xlsx",
          },
        ],
        trustLevel: "primary_source",
      },
      {
        kind: "tokutei_ginou_1_cap",
        label: { ja: "特定技能1号 通算5年上限（更新申請は満了約3か月前〜）" },
        description:
          "特定技能1号の在留期間は通算5年が上限（特定活動［移行準備6月］も算入）。長期就労は対象11分野の2号、介護分野は介護福祉士『介護』へ移行。",
        relativeLabel: { ja: "通算5年上限" },
        dueBy: "2026-09",
        trustLevel: "primary_source",
      },
    ],
    references: [],
    disclaimer: DISCLAIMER_FALLBACK,
    asOf: "2026-12-05",
  },
  zairyu: {
    compatibility: "ILLEGAL",
    legal_basis: [
      "入管法 §19-1（資格外活動の禁止）",
      "入管法 §73-2（不法就労助長罪・2027年4月厳罰化）",
    ],
    recommended_action:
      "在留資格『留学』は原則就労不可（資格外活動許可がある場合も週28時間以内）であり、フルタイム雇用は不法就労に該当します。就労開始を即時見送り、特定技能等への在留資格変更許可を行政書士に相談してください。",
    escalate_to_professional: true,
    disclaimer: DISCLAIMER_FALLBACK,
  },
  lawUpdates: {
    datasetReviewedDate: "2026-12-05",
    asOf: "2026-12-05",
    updates: [
      {
        title_ja: "令和8年10月1日施行 在留許可手数料の在留期間別改定・オンライン申請の収入印紙廃止",
        summary_ja:
          "1年許可は窓口33,000円／オンライン27,000円＋決済手数料330円（計27,330円）、4〜6月許可は18,000円／15,000円＋330円へ改定。オンラインはコンビニ・銀行決済化（認定申請は無料）。",
        effective_date: "2026-10-01",
        impact_severity: "critical",
        source_urls: ["https://www.moj.go.jp/isa/01_00644.html"],
      },
      {
        title_ja:
          "特定技能1号「物流倉庫」分野の受入れ開始・第3表の10公開（全18対象分野化）＆10月9日様式改定",
        summary_ja:
          "2026年10月1日より物流倉庫分野の受入開始（分野参考様式第20-1号／20-2号）。10月9日付で第1〜3表及び雇用条件書（第1-6号）も改定。",
        effective_date: "2026-10-01",
        impact_severity: "major",
        source_urls: ["https://www.moj.go.jp/isa/applications/status/specifiedskilledworker.html"],
      },
      {
        title_ja:
          "特定技能「外食業」1号 5万人上限措置（2026年4月13日〜）＆「介護」訪問系サービス解禁",
        summary_ja:
          "外食業1号は上限5万人見込みに伴い4月13日以降の認定申請が不交付、国内変更申請も一部例外を除き原則不許可（更新・2号は通常審査）。介護は事前適合確認等で訪問系に従事可。",
        effective_date: "2026-04-13",
        impact_severity: "major",
        source_urls: ["https://www.moj.go.jp/isa/applications/ssw/03_00001.html"],
      },
    ],
    disclaimer: DISCLAIMER_FALLBACK,
  },
};

function capturePngToPath(html, pngPath, width, height) {
  mkdirSync(TMP_DIR, { recursive: true });
  const baseName = pngPath.split(/[\\/]/).pop() ?? "capture.png";
  const htmlPath = join(TMP_DIR, `${baseName}.html`);
  writeFileSync(htmlPath, html);
  const fileUrl = `file:///${htmlPath.replace(/\\/g, "/")}`;
  const result = spawnSync(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--no-first-run",
      "--no-default-browser-check",
      `--window-size=${width},${height}`,
      `--screenshot=${pngPath}`,
      fileUrl,
    ],
    { encoding: "utf-8" },
  );
  if (result.status !== 0) {
    throw new Error(`Chrome screenshot failed for ${pngPath}: ${result.stderr || result.stdout}`);
  }
  console.log(`Wrote ${pngPath} (${width}x${height})`);
}

function capturePng(html, fileName, height) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  capturePngToPath(html, resolve(OUTPUT_DIR, `${fileName}.png`), 1200, height);
}

// Use curated deterministic fixtures by default unless MCP_LIVE_CAPTURE=true is requested,
// ensuring reproducible, well-proportioned submission & /docs gallery screenshots.
let session = { statelessOk: false, sessionId: undefined };
if (process.env["MCP_LIVE_CAPTURE"] === "true") {
  try {
    session = await createSession();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Using fixtures: initialize failed (${message})`);
  }
}

const classifier = await toolOrFixture(
  session,
  "classify_procedure",
  {
    currentStatus: "ginou_jisshu_2",
    targetStatus: "tokutei_ginou_1",
    location: "japan",
    industry: "agriculture",
    receivingOrganizationProfile: "listed_company",
    applicantProfile: "technical_intern_2_same_field",
    language: "ja",
  },
  FIXTURES.classifier,
);
const checklist = FIXTURES.checklist;
const search = FIXTURES.search;
const timeline = FIXTURES.timeline;
const zairyu = FIXTURES.zairyu;
const lawUpdates = FIXTURES.lawUpdates;

capturePng(renderClassifier(classifier), "01-classifier", 1090);
capturePng(renderChecklist(checklist), "02-documents-checklist", 1360);
capturePng(renderSearch(search), "03-search-summary", 520);
capturePng(renderTimeline(timeline), "04-deadline-timeline", 800);
capturePng(renderZairyu(zairyu), "05-zairyu-warning", 540);
capturePng(renderLawUpdates(lawUpdates), "06-law-updates", 920);
capturePngToPath(renderOgpCard(), OGP_OUTPUT_PATH, 1200, 630);
