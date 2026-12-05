import { createHash } from "node:crypto";

/**
 * 公開ランディング＆ドキュメントページ (/docs) およびポリシー HTML レンダラ (/privacy, /terms)。
 * Public MCPR-style showcase & documentation page served at /docs, plus styled policy renderer.
 *
 * - CSP は `default-src 'none'` を維持したまま、インライン `<style>` / `<script>` の
 *   SHA-256 ハッシュのみを許可する（`'unsafe-inline'`・`'unsafe-eval'` 不使用）。
 * - 行政書士法第19条・入管庁非公式の立場を明確に表示し、PII 自動拒否方針を明示する。
 */

const MCP_ENDPOINT = "https://mcp.ssw-compass.jp/mcp";
const REPO_URL = "https://github.com/SUGUKURU-CO-LTD/ssw-compass";
const AGY_INSTALL_CMD = `agy plugin install ${REPO_URL}`;
const CLAUDE_CODE_CMD = `claude mcp add --transport http ssw-compass ${MCP_ENDPOINT}`;
const CURSOR_JSON = `{"mcpServers":{"ssw-compass":{"url":"${MCP_ENDPOINT}"}}}`;
const VSCODE_JSON = `{"servers":{"ssw-compass":{"type":"http","url":"${MCP_ENDPOINT}"}}}`;

function renderBrandMarkSvg(prefix: string): string {
  return `<svg class="brand-svg" xmlns="http://www.w3.org/2000/svg" viewBox="48 48 416 416" aria-hidden="true" focusable="false"><defs><linearGradient id="${prefix}-bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0A2540"/><stop offset="100%" stop-color="#173A63"/></linearGradient><linearGradient id="${prefix}-n" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient><linearGradient id="${prefix}-s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E2E8F0"/><stop offset="100%" stop-color="#94A3B8"/></linearGradient></defs><rect x="48" y="48" width="416" height="416" rx="92" fill="url(#${prefix}-bg)" stroke="#38BDF8" stroke-width="8"/><circle cx="256" cy="256" r="148" fill="none" stroke="#38BDF8" stroke-width="6" opacity="0.38"/><circle cx="256" cy="256" r="124" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.22"/><line x1="256" y1="92" x2="256" y2="118" stroke="#FBBF24" stroke-width="10" stroke-linecap="round"/><line x1="256" y1="394" x2="256" y2="420" stroke="#94A3B8" stroke-width="7" stroke-linecap="round"/><line x1="92" y1="256" x2="118" y2="256" stroke="#38BDF8" stroke-width="7" stroke-linecap="round"/><line x1="394" y1="256" x2="420" y2="256" stroke="#38BDF8" stroke-width="7" stroke-linecap="round"/><path d="M160 198 Q256 184 352 198" fill="none" stroke="#38BDF8" stroke-width="9" stroke-linecap="round" opacity="0.82"/><line x1="184" y1="220" x2="328" y2="220" stroke="#38BDF8" stroke-width="5" stroke-linecap="round" opacity="0.55"/><g transform="rotate(32 256 256)"><polygon points="256,122 294,256 256,242 218,256" fill="url(#${prefix}-n)"/><polygon points="256,390 294,256 256,270 218,256" fill="url(#${prefix}-s)"/></g><circle cx="256" cy="256" r="20" fill="#0A2540" stroke="#FFFFFF" stroke-width="5"/><circle cx="256" cy="256" r="7" fill="#38BDF8"/></svg>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sha256CspToken(source: string): string {
  const digest = createHash("sha256").update(source, "utf8").digest("base64");
  return `'sha256-${digest}'`;
}

const SHARED_STYLES = `
@layer base, theme, layout, components, utilities;

@layer theme {
  :root {
    color-scheme: light dark;
    --font-sans: "Inter", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", system-ui, -apple-system, sans-serif;
    --font-mono: "JetBrains Mono", "Cascadia Code", "SFMono-Regular", Consolas, "Liberation Mono", monospace;
    --bg-canvas: #f6f8fc;
    --bg-surface: #ffffff;
    --bg-elevated: #eef2f9;
    --bg-code: #0f172a;
    --text-code: #e2e8f0;
    --text-primary: #0f172a;
    --text-secondary: #334155;
    --text-muted: #64748b;
    --border-subtle: #dbe3ef;
    --border-strong: #cbd5e1;
    --accent: #1d4ed8;
    --accent-hover: #1e40af;
    --accent-soft: #dbeafe;
    --accent-text: #1e3a8a;
    --emerald-soft: #dcfce7;
    --emerald-text: #166534;
    --amber-soft: #fef3c7;
    --amber-text: #92400e;
    --purple-soft: #ede9fe;
    --purple-text: #5b21b6;
    --shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04);
    --shadow-md: 0 10px 30px -10px rgba(15, 23, 42, 0.12), 0 4px 12px -4px rgba(15, 23, 42, 0.06);
    --radius-sm: 8px;
    --radius-md: 12px;
    --radius-lg: 18px;
    --nav-h: 64px;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --bg-canvas: #090d16;
      --bg-surface: #111827;
      --bg-elevated: #1e293b;
      --bg-code: #060911;
      --text-code: #e2e8f0;
      --text-primary: #f1f5f9;
      --text-secondary: #cbd5e1;
      --text-muted: #94a3b8;
      --border-subtle: #1e293b;
      --border-strong: #334155;
      --accent: #60a5fa;
      --accent-hover: #93c5fd;
      --accent-soft: rgba(59, 130, 246, 0.18);
      --accent-text: #bfdbfe;
      --emerald-soft: rgba(34, 197, 94, 0.16);
      --emerald-text: #86efac;
      --amber-soft: rgba(245, 158, 11, 0.16);
      --amber-text: #fcd34d;
      --purple-soft: rgba(139, 92, 246, 0.18);
      --purple-text: #ddd6fe;
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.35);
      --shadow-md: 0 14px 34px -10px rgba(0, 0, 0, 0.55);
    }
  }

  @supports (color: light-dark(white, black)) {
    :root {
      &:has(> head > meta[name="color-scheme"][content="dark"]) {
        color-scheme: dark;
      }
      &:has(> head > meta[name="color-scheme"][content="light"]) {
        color-scheme: light;
      }
      --bg-canvas: light-dark(#f6f8fc, #090d16);
      --bg-surface: light-dark(#ffffff, #111827);
      --bg-elevated: light-dark(#eef2f9, #1e293b);
      --bg-code: light-dark(#0f172a, #060911);
      --text-primary: light-dark(#0f172a, #f1f5f9);
      --text-secondary: light-dark(#334155, #cbd5e1);
      --text-muted: light-dark(#64748b, #94a3b8);
      --border-subtle: light-dark(#dbe3ef, #1e293b);
      --border-strong: light-dark(#cbd5e1, #334155);
      --accent: light-dark(#1d4ed8, #60a5fa);
      --accent-hover: light-dark(#1e40af, #93c5fd);
      --accent-soft: light-dark(#dbeafe, rgba(59, 130, 246, 0.18));
      --accent-text: light-dark(#1e3a8a, #bfdbfe);
      --emerald-soft: light-dark(#dcfce7, rgba(34, 197, 94, 0.16));
      --emerald-text: light-dark(#166534, #86efac);
      --amber-soft: light-dark(#fef3c7, rgba(245, 158, 11, 0.16));
      --amber-text: light-dark(#92400e, #fcd34d);
      --purple-soft: light-dark(#ede9fe, rgba(139, 92, 246, 0.18));
      --purple-text: light-dark(#5b21b6, #ddd6fe);
    }
  }
}

@layer base {
  *, *::before, *::after {
    box-sizing: border-box;
  }

  html {
    scroll-padding-top: calc(var(--nav-h) + 20px);
    -webkit-text-size-adjust: 100%;
  }

  @media (prefers-reduced-motion: no-preference) {
    html {
      scroll-behavior: smooth;
    }
  }

  body {
    margin: 0;
    font-family: var(--font-sans);
    background: var(--bg-canvas);
    color: var(--text-primary);
    line-height: 1.65;
    font-size: 0.96875rem;
  }

  a {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  a:hover {
    color: var(--accent-hover);
  }

  :focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: 4px;
  }

  code, pre {
    font-family: var(--font-mono);
    font-size: 0.875em;
  }

  code {
    background: var(--bg-elevated);
    padding: 0.15em 0.42em;
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
  }

  pre {
    margin: 0;
    background: var(--bg-code);
    color: var(--text-code);
    padding: 0.85rem 1rem;
    border-radius: var(--radius-sm);
    overflow-x: auto;
    line-height: 1.5;
  }

  pre code {
    background: transparent;
    border: 0;
    padding: 0;
    color: inherit;
  }
}

@layer layout {
  .container {
    width: min(1160px, 100% - 2rem);
    margin-inline: auto;
  }

  .site-header {
    position: sticky;
    top: 0;
    z-index: 40;
    min-height: var(--nav-h);
    background: color-mix(in srgb, var(--bg-surface) 88%, transparent);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border-subtle);
  }

  .nav-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: var(--nav-h);
    flex-wrap: wrap;
    padding-block: 0.5rem;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    text-decoration: none;
    color: var(--text-primary);
    font-weight: 700;
    font-size: 1.02rem;
  }

  .brand img,
  .brand .brand-svg {
    width: 34px;
    height: 34px;
    border-radius: 9px;
    flex-shrink: 0;
  }

  .nav-links {
    display: flex;
    align-items: center;
    gap: 0.35rem 0.9rem;
    flex-wrap: wrap;
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.88rem;
  }

  .nav-links a {
    text-decoration: none;
    color: var(--text-secondary);
    font-weight: 500;
    padding: 0.3rem 0.45rem;
    border-radius: 6px;
  }

  .nav-links a:hover {
    color: var(--text-primary);
    background: var(--bg-elevated);
  }

  main {
    padding-block: 2rem 4rem;
    display: grid;
    gap: 2.5rem;
  }

  .grid-2 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr));
    gap: 1rem;
  }

  .grid-3 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
    gap: 1rem;
  }
}

@layer components {
  .skip-link {
    position: absolute;
    left: -9999px;
    top: 0.5rem;
    z-index: 100;
    background: var(--accent);
    color: #ffffff;
    padding: 0.55rem 1rem;
    border-radius: var(--radius-sm);
    text-decoration: none;
    font-weight: 600;
  }

  .skip-link:focus {
    left: 0.75rem;
  }

  .hero {
    background: linear-gradient(
      145deg,
      color-mix(in srgb, var(--accent-soft) 45%, var(--bg-surface)),
      var(--bg-surface) 62%
    );
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: clamp(1.35rem, 3vw, 2.25rem);
    box-shadow: var(--shadow-md);
    display: grid;
    gap: 1.25rem;
  }

  .badge-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    align-items: center;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.76rem;
    font-weight: 600;
    padding: 0.22rem 0.62rem;
    border-radius: 999px;
    border: 1px solid transparent;
    letter-spacing: 0.01em;
  }

  .badge--blue {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .badge--green {
    background: var(--emerald-soft);
    color: var(--emerald-text);
  }

  .badge--amber {
    background: var(--amber-soft);
    color: var(--amber-text);
  }

  .badge--purple {
    background: var(--purple-soft);
    color: var(--purple-text);
  }

  .hero-top {
    display: flex;
    align-items: flex-start;
    gap: 1.1rem;
    flex-wrap: wrap;
  }

  .hero-icon {
    width: 64px;
    height: 64px;
    border-radius: 16px;
    box-shadow: var(--shadow-sm);
    flex-shrink: 0;
    display: inline-flex;
  }

  .hero-icon .brand-svg {
    width: 64px;
    height: 64px;
  }

  .hero h1 {
    margin: 0 0 0.45rem;
    font-size: clamp(1.45rem, 2.8vw, 2.1rem);
    line-height: 1.25;
    letter-spacing: -0.015em;
  }

  .hero-lead {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.98rem;
  }

  .i18n-sub {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 0.75rem;
    padding-top: 0.25rem;
  }

  .i18n-card {
    background: color-mix(in srgb, var(--bg-elevated) 65%, var(--bg-surface));
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.75rem 0.95rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
    margin: 0;
  }

  .endpoint-box {
    background: var(--bg-code);
    color: var(--text-code);
    border-radius: var(--radius-md);
    padding: 0.85rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    flex-wrap: wrap;
    border: 1px solid #1e293b;
  }

  .endpoint-url {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
    font-family: var(--font-mono);
    font-size: 0.92rem;
    word-break: break-all;
  }

  .endpoint-url code {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid #334155;
    color: #f8fafc;
    padding: 0.22em 0.55em;
  }

  .method-pill {
    background: #2563eb;
    color: #ffffff;
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.18rem 0.5rem;
    border-radius: 6px;
    letter-spacing: 0.04em;
  }

  .copy-btn {
    appearance: none;
    border: 1px solid #334155;
    background: #1e293b;
    color: #f8fafc;
    font-family: var(--font-sans);
    font-size: 0.8rem;
    font-weight: 600;
    padding: 0.42rem 0.8rem;
    border-radius: 8px;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease;
    white-space: nowrap;
  }

  .copy-btn:hover {
    background: #334155;
    border-color: #475569;
  }

  .copy-btn[data-copied="true"] {
    background: #166534;
    border-color: #22c55e;
    color: #ffffff;
  }

  .stats-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
    gap: 0.75rem;
  }

  .stat-item {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.75rem 0.9rem;
  }

  .stat-value {
    display: block;
    font-weight: 700;
    font-size: 1.15rem;
    color: var(--text-primary);
  }

  .stat-label {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .compliance-banner {
    background: color-mix(in srgb, var(--amber-soft) 45%, var(--bg-surface));
    border: 1px solid color-mix(in srgb, var(--amber-text) 28%, var(--border-subtle));
    border-radius: var(--radius-md);
    padding: 0.85rem 1rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }

  .compliance-banner strong {
    color: var(--text-primary);
  }

  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .section-head h2 {
    margin: 0;
    font-size: clamp(1.2rem, 2.1vw, 1.45rem);
    letter-spacing: -0.01em;
  }

  .section-sub {
    margin: 0;
    font-size: 0.88rem;
    color: var(--text-muted);
  }

  .card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 1.1rem 1.15rem;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .card h3 {
    margin: 0;
    font-size: 1rem;
  }

  .card p, .card ol {
    margin: 0;
    font-size: 0.89rem;
    color: var(--text-secondary);
  }

  .card ol {
    padding-left: 1.25rem;
    display: grid;
    gap: 0.25rem;
  }

  .code-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-top: auto;
  }

  .code-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.76rem;
    color: var(--text-muted);
  }

  .tool-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: auto;
    padding-top: 0.35rem;
  }

  .case-spotlight {
    background: var(--bg-surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-lg);
    padding: clamp(1.2rem, 2.5vw, 1.75rem);
    box-shadow: var(--shadow-sm);
    display: grid;
    gap: 1rem;
  }

  .case-columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
    gap: 0.9rem;
  }

  .case-box {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.9rem 1rem;
    font-size: 0.87rem;
  }

  .case-box h3 {
    margin: 0 0 0.45rem;
    font-size: 0.94rem;
  }

  .case-box ul {
    margin: 0;
    padding-left: 1.15rem;
    display: grid;
    gap: 0.3rem;
    color: var(--text-secondary);
  }

  .theme-btn {
    appearance: none;
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-secondary);
    font-family: var(--font-sans);
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.32rem 0.65rem;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }

  .theme-btn:hover {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .quick-install-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    align-items: center;
  }

  .pill-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.42rem 0.85rem;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 0.82rem;
    font-weight: 600;
    text-decoration: none;
    box-shadow: var(--shadow-sm);
  }

  .pill-link:hover {
    background: var(--bg-elevated);
    color: var(--accent);
  }

  .filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.85rem;
  }

  .filter-input {
    flex: 1 1 280px;
    max-width: 460px;
    padding: 0.52rem 0.85rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-sans);
    font-size: 0.88rem;
  }

  .table-container {
    container-type: inline-size;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  .table-scroll {
    overflow: auto;
    max-inline-size: 100%;
    max-block-size: min(680px, 82vh);
  }

  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 0.86rem;
    --label-2: "状態";
    --label-3: "所管省庁";
    --label-4: "1号 / 2号";
    --label-5: "雇用形態";
    --label-6: "主な固有書類・最新運用ポイント";
  }

  caption {
    text-align: left;
    padding: 0.85rem 1rem;
    font-weight: 600;
    font-size: 0.88rem;
    color: var(--text-secondary);
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
  }

  th, td {
    padding: 0.65rem 0.9rem;
    text-align: left;
    border-bottom: 1px solid var(--border-subtle);
    vertical-align: top;
  }

  thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
  }

  thead th {
    background: var(--bg-elevated);
    font-weight: 700;
    color: var(--text-primary);
    white-space: nowrap;
  }

  tbody tr:hover {
    background: color-mix(in srgb, var(--bg-elevated) 55%, transparent);
  }

  tbody tr[hidden] {
    display: none;
  }

  @container (width < 640px) {
    table, tbody, tr, th, td {
      display: block;
    }

    thead {
      display: none;
    }

    tbody tr {
      margin: 0.75rem;
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      overflow: hidden;
    }

    tbody th {
      background: var(--bg-elevated);
      font-weight: 700;
    }

    tbody td:nth-child(2)::before { content: var(--label-2) ": "; font-weight: 600; color: var(--text-muted); }
    tbody td:nth-child(3)::before { content: var(--label-3) ": "; font-weight: 600; color: var(--text-muted); }
    tbody td:nth-child(4)::before { content: var(--label-4) ": "; font-weight: 600; color: var(--text-muted); }
    tbody td:nth-child(5)::before { content: var(--label-5) ": "; font-weight: 600; color: var(--text-muted); }
    tbody td:nth-child(6)::before { content: var(--label-6) ": "; font-weight: 600; color: var(--text-muted); }
  }

  details.prompt-item {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  details.prompt-item + details.prompt-item {
    margin-top: 0.75rem;
  }

  details.prompt-item summary {
    cursor: pointer;
    padding: 0.95rem 1.15rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    list-style: none;
  }

  details.prompt-item summary::-webkit-details-marker {
    display: none;
  }

  .summary-chevron {
    font-size: 0.8rem;
    color: var(--text-muted);
    transition: transform 160ms ease;
  }

  details[open] .summary-chevron {
    transform: rotate(180deg);
  }

  .prompt-body {
    padding: 0 1.15rem 1.15rem;
    border-top: 1px solid var(--border-subtle);
    display: grid;
    gap: 0.7rem;
  }

  .prompt-lang-row {
    display: grid;
    gap: 0.35rem;
    padding-top: 0.7rem;
  }

  .prompt-quote {
    margin: 0;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    padding: 0.7rem 0.85rem;
    font-size: 0.88rem;
    color: var(--text-primary);
  }

  .site-footer {
    border-top: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    padding-block: 1.75rem;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .footer-inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .policy-sheet {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: clamp(1.25rem, 3vw, 2rem);
    box-shadow: var(--shadow-sm);
  }

  .policy-sheet h1 {
    margin-top: 0;
    font-size: clamp(1.3rem, 2.4vw, 1.75rem);
  }

  .policy-pre {
    white-space: pre-wrap;
    word-break: break-word;
    background: var(--bg-elevated);
    color: var(--text-primary);
    border: 1px solid var(--border-subtle);
    padding: 1.1rem 1.25rem;
    border-radius: var(--radius-md);
    font-family: var(--font-sans);
    font-size: 0.9rem;
    line-height: 1.7;
  }
}

@layer utilities {
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
}
`.trim();

const COPY_SCRIPT = `
(() => {
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const themeBtn = document.getElementById("theme-toggle");
  const getSystemScheme = () =>
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const applyScheme = (stored) => {
    if (!metaScheme) return;
    const effective = stored === "light" || stored === "dark" ? stored : "light dark";
    metaScheme.setAttribute("content", effective);
    if (themeBtn) {
      const rendered = stored === "light" || stored === "dark" ? stored : getSystemScheme();
      themeBtn.textContent = rendered === "dark" ? "☀ Light" : "☾ Dark";
      themeBtn.setAttribute(
        "aria-label",
        rendered === "dark" ? "ライトモードに切替 / Switch to light theme" : "ダークモードに切替 / Switch to dark theme"
      );
    }
  };
  try {
    applyScheme(window.localStorage.getItem("color-scheme"));
  } catch {
    applyScheme(null);
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      let stored = null;
      try {
        stored = window.localStorage.getItem("color-scheme");
      } catch {}
      const rendered = stored === "light" || stored === "dark" ? stored : getSystemScheme();
      const target = rendered === "dark" ? "light" : "dark";
      const system = getSystemScheme();
      try {
        if (target === system) {
          window.localStorage.removeItem("color-scheme");
          applyScheme(null);
        } else {
          window.localStorage.setItem("color-scheme", target);
          applyScheme(target);
        }
      } catch {
        applyScheme(target);
      }
    });
  }
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      let stored = null;
      try {
        stored = window.localStorage.getItem("color-scheme");
      } catch {}
      applyScheme(stored);
    });
  }

  const filterInput = document.getElementById("sector-filter");
  const filterCount = document.getElementById("sector-filter-count");
  if (filterInput instanceof HTMLInputElement) {
    const rows = Array.from(document.querySelectorAll("#sector-tbody tr"));
    filterInput.addEventListener("input", () => {
      const q = filterInput.value.trim().toLowerCase();
      let visible = 0;
      for (const row of rows) {
        const text = (row.textContent || "").toLowerCase();
        const match = q === "" || text.includes(q);
        row.toggleAttribute("hidden", !match);
        if (match) visible += 1;
      }
      if (filterCount) {
        filterCount.textContent = visible + " / " + rows.length + " 分野を表示中";
      }
    });
  }

  const statusEl = document.getElementById("copy-live-status");
  document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest("button[data-copy]");
    if (!(button instanceof HTMLButtonElement)) return;
    const value = button.getAttribute("data-copy");
    if (!value || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(value);
      const original = button.textContent || "Copy";
      button.setAttribute("data-copied", "true");
      button.textContent = "コピー完了 / Copied";
      if (statusEl) {
        statusEl.textContent = "クリップボードにコピーしました / Copied to clipboard";
      }
      window.setTimeout(() => {
        button.removeAttribute("data-copied");
        button.textContent = original;
      }, 1800);
    } catch {}
  });
})();
`.trim();

interface SectorRow {
  readonly code: string;
  readonly ja: string;
  readonly en: string;
  readonly ministry: string;
  readonly levels: string;
  readonly employment: string;
  readonly note: string;
  readonly active: boolean;
}

const SECTOR_ROWS: readonly SectorRow[] = [
  {
    code: "nursing_care",
    ja: "介護",
    en: "Nursing Care",
    ministry: "厚生労働省",
    levels: "1号のみ（国家資格『介護福祉士』取得で在留資格『介護』へ移行可）",
    employment: "直接雇用のみ",
    note: "介護技能評価試験＋介護日本語評価試験＋JFT-Basic/N4必須。初回受入時も申請前に介護協議会入会・証明書取得必須。2025年4月より要件充足で訪問系サービス解禁。",
    active: true,
  },
  {
    code: "building_cleaning",
    ja: "ビルクリーニング",
    en: "Building Cleaning",
    ministry: "厚生労働省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "建築物清掃業登録または建築物環境衛生管理技術者選任等の事業所要件。令和8年8月28日分野誓約書（第2-1号）改定。",
    active: true,
  },
  {
    code: "linen_supply",
    ja: "リネンサプライ",
    en: "Linen Supply",
    ministry: "厚生労働省",
    levels: "1号",
    employment: "直接雇用のみ",
    note: "2026年6月1日運用要領・第3表公開。衛生基準認定工場等の施設要件・分野参考様式第19-1号。",
    active: true,
  },
  {
    code: "industrial_products_manufacturing",
    ja: "工業製品製造業",
    en: "Industrial Products Manufacturing",
    ministry: "経済産業省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "旧素形材・産業機械・電気電子情報関連の3分野統合。特定技能外国人受入事業実施法人（製造業協議会）登録が必要。",
    active: true,
  },
  {
    code: "construction",
    ja: "建設",
    en: "Construction",
    ministry: "国土交通省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "国土交通大臣による建設特定技能受入計画の事前認定・JAC加入・建設キャリアアップシステム（CCUS）登録が必須。",
    active: true,
  },
  {
    code: "shipbuilding",
    ja: "造船・舶用工業",
    en: "Shipbuilding & Marine Machinery",
    ministry: "国土交通省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "6業務区分への再編対応。協議会加入・分野参考様式第7-1号。",
    active: true,
  },
  {
    code: "automobile_maintenance",
    ja: "自動車整備",
    en: "Automobile Maintenance",
    ministry: "国土交通省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "地方運輸局長による自動車分解整備事業の認証を受けた事業場が対象。",
    active: true,
  },
  {
    code: "aviation",
    ja: "航空",
    en: "Aviation",
    ministry: "国土交通省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "空港グランドハンドリング・航空機整備。2026年7月・10月様式改定対応。",
    active: true,
  },
  {
    code: "accommodation",
    ja: "宿泊",
    en: "Accommodation",
    ministry: "国土交通省（観光庁）",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "旅館・ホテル営業許可施設でのフロント・企画広報・接客・レストランサービス等（風俗営業該当施設を除く）。",
    active: true,
  },
  {
    code: "automobile_transportation",
    ja: "自動車運送業",
    en: "Automobile Transportation",
    ministry: "国土交通省",
    levels: "1号",
    employment: "直接雇用のみ",
    note: "トラック・バス・タクシー。日本の運転免許・新任運転者研修・タクシー/バスはN3相当要件あり。令和8年10月9日様式改定。",
    active: true,
  },
  {
    code: "railway",
    ja: "鉄道",
    en: "Railway",
    ministry: "国土交通省",
    levels: "1号",
    employment: "直接雇用のみ",
    note: "軌道整備・電気設備整備・車両整備・車両製造・運輸係員。令和8年8月28日様式改定。",
    active: true,
  },
  {
    code: "logistics_warehouse",
    ja: "物流倉庫",
    en: "Logistics Warehouse",
    ministry: "国土交通省",
    levels: "1号",
    employment: "直接雇用のみ",
    note: "【2026年10月1日受入開始】2026年9月18日要領別冊・第3表の10（001471194.xlsx）・分野参考様式第20-1号／20-2号公開。",
    active: true,
  },
  {
    code: "agriculture",
    ja: "農業",
    en: "Agriculture",
    ministry: "農林水産省",
    levels: "1号・2号",
    employment: "直接雇用・労働者派遣可",
    note: "耕種農業・畜産農業。特定技能で労働者派遣形態が認められる2分野の1つ。農業特定技能協議会加入必須。",
    active: true,
  },
  {
    code: "fishery",
    ja: "漁業",
    en: "Fishery & Aquaculture",
    ministry: "水産庁（農林水産省）",
    levels: "1号・2号",
    employment: "直接雇用・労働者派遣可",
    note: "漁業・養殖業。労働者派遣形態が認められる2分野の1つ。漁業特定技能協議会加入必須。",
    active: true,
  },
  {
    code: "food_manufacturing",
    ja: "飲食料品製造業",
    en: "Food & Beverage Manufacturing",
    ministry: "農林水産省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "飲食料品製造全般（酒類除く、2024年より一部スーパー惣菜製造も対象拡大）。令和8年8月28日様式改定。",
    active: true,
  },
  {
    code: "food_service",
    ja: "外食業",
    en: "Food Service",
    ministry: "農林水産省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "1号の受入上限到達見込みに伴い2026年4月13日以降の認定証明書交付申請に運用制限あり（一次ソース必読）。令和8年10月26日様式改定。",
    active: true,
  },
  {
    code: "forestry",
    ja: "林業",
    en: "Forestry",
    ministry: "林野庁（農林水産省）",
    levels: "1号",
    employment: "直接雇用のみ",
    note: "育林・素材生産等。林業特定技能協議会加入・分野参考様式第17-1号。",
    active: true,
  },
  {
    code: "wood_products",
    ja: "木材産業",
    en: "Wood Industry",
    ministry: "林野庁（農林水産省）",
    levels: "1号",
    employment: "直接雇用のみ",
    note: "製材業・合板製造業等に係る木材加工。分野参考様式第18-1号。",
    active: true,
  },
  {
    code: "resource_circulation",
    ja: "資源循環（準備中）",
    en: "Resource Circulation (Pending)",
    ministry: "環境省・経済産業省",
    levels: "準備中",
    employment: "直接雇用予定",
    note: "2026年1月23日閣議決定・2026年7月30日上乗せ基準告示掲載済み。要領別冊および第3表公開待ち。",
    active: false,
  },
];

export interface RenderedHtmlWithCsp {
  readonly html: string;
  readonly csp: string;
}

export function renderDocsPageWithCsp(): RenderedHtmlWithCsp {
  const styleToken = sha256CspToken(SHARED_STYLES);
  const scriptToken = sha256CspToken(COPY_SCRIPT);
  const csp = [
    "default-src 'none'",
    `style-src ${styleToken}`,
    `script-src ${scriptToken}`,
    "img-src 'self' data:",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "connect-src 'none'",
  ].join("; ");

  const featuredPromptJa =
    "一部上場企業で、初めて特定技能1号（介護分野・直接雇用）を受け入れます。申請人が海外にいる場合（認定）と日本国内にいる場合（変更）で、申請人側・受入企業側それぞれどんな書類が必要で、何が省略できますか？";

  const sectorTableRows = SECTOR_ROWS.map((row) => {
    const statusBadge = row.active
      ? '<span class="badge badge--green">受付中</span>'
      : '<span class="badge badge--amber">準備中</span>';
    return `<tr>
              <th scope="row"><code>${escapeHtml(row.code)}</code><br>${escapeHtml(row.ja)} <span class="section-sub">(${escapeHtml(row.en)})</span></th>
              <td>${statusBadge}</td>
              <td>${escapeHtml(row.ministry)}</td>
              <td>${escapeHtml(row.levels)}</td>
              <td>${escapeHtml(row.employment)}</td>
              <td>${escapeHtml(row.note)}</td>
            </tr>`;
  }).join("\n");

  const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="description" content="日本の特定技能（SSW）ビザ手続きについて、出入国在留管理庁・関係省庁の一次情報のみを根拠に案内する匿名・読み取り専用の Remote MCP サーバー（令和8年10月手数料・様式改定・全18分野対応／提供：スグクル株式会社）。">
  <meta property="og:type" content="website">
  <meta property="og:title" content="SSW Compass Japan — 特定技能ビザ手続 Remote MCP サーバー">
  <meta property="og:description" content="出入国在留管理庁・関係省庁の公開一次情報のみを根拠に特定技能（全18分野・令和8年10月改定対応）の申請種別・必要書類・省略条件・法定期限を案内する匿名 Remote MCP サーバー。">
  <meta property="og:url" content="https://mcp.ssw-compass.jp/docs">
  <meta property="og:image" content="https://mcp.ssw-compass.jp/.well-known/icon-512.png">
  <link rel="canonical" href="https://mcp.ssw-compass.jp/docs">
  <link rel="icon" type="image/png" sizes="192x192" href="/.well-known/icon-192.png">
  <title>SSW Compass Japan — 特定技能ビザ手続 Remote MCP サーバー / Documentation / Dokumentasi</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <a class="skip-link" href="#main-content">本文へスキップ / Skip to main content</a>
  <span id="copy-live-status" class="sr-only" aria-live="polite"></span>

  <header class="site-header">
    <div class="container nav-inner">
      <a class="brand" href="/docs">
        ${renderBrandMarkSvg("nav")}
        <span>SSW Compass Japan</span>
        <span class="badge badge--blue">v2.2.0</span>
      </a>
      <nav aria-label="ページ内ナビゲーション / Primary navigation">
        <ul class="nav-links">
          <li><a href="#connect">接続方法</a></li>
          <li><a href="#tools">6つのツール</a></li>
          <li><a href="#highlights">2026最新改正</a></li>
          <li><a href="#spotlight">実務ケース解説</a></li>
          <li><a href="#sectors">全18対象分野</a></li>
          <li><a href="#examples">動作例プロンプト</a></li>
          <li><a href="#boundary">境界・仕様</a></li>
          <li><a href="/.well-known/mcp.json">Server Card</a></li>
          <li><button type="button" id="theme-toggle" class="theme-btn" aria-label="テーマ切替 / Toggle color theme">☾ Dark</button></li>
        </ul>
      </nav>
    </div>
  </header>

  <main id="main-content" class="container">
    <section class="hero" aria-labelledby="hero-title">
      <div class="badge-row">
        <span class="badge badge--green">Remote MCP · Streamable HTTP</span>
        <span class="badge badge--blue">Auth: None（匿名・認証不要）</span>
        <span class="badge badge--purple">Protocol: 2025-11-25 &amp; 2026-07-28 RC</span>
        <span class="badge badge--amber">令和8年10月入管庁様式・物流倉庫を含む18分野対応</span>
      </div>

      <div class="hero-top">
        <span class="hero-icon">${renderBrandMarkSvg("hero")}</span>
        <div>
          <h1 id="hero-title">SSW Compass Japan — 特定技能ビザ手続コンパス</h1>
          <p class="hero-lead">特定技能（SSW）ビザ手続きについて、出入国在留管理庁・関係省庁の公開一次情報源のみを根拠に案内する、匿名・読み取り専用の MCP（Model Context Protocol）サーバーです。法律相談や代理提出は行いません。</p>
        </div>
      </div>

      <div class="i18n-sub">
        <p class="i18n-card" lang="en"><strong>English:</strong> SSW Compass is an anonymous, read-only MCP server that provides official-source-grounded general information about Japanese Specified Skilled Worker (SSW / 特定技能) visa procedures across all 18 active sectors. Information only — not legal advice or filing representation.</p>
        <p class="i18n-card" lang="id"><strong>Bahasa Indonesia:</strong> SSW Compass adalah server MCP anonim dan hanya-baca yang menyediakan informasi umum prosedur visa Pekerja Berketerampilan Spesifik (SSW) Jepang berdasarkan sumber resmi pemerintah untuk 18 bidang aktif. Hanya informasi umum — bukan nasihat hukum dan tidak mewakili pengajuan dokumen.</p>
      </div>

      <div class="endpoint-box" role="region" aria-label="MCP Endpoint URL">
        <div class="endpoint-url">
          <span class="method-pill">STREAMABLE HTTP</span>
          <code>${MCP_ENDPOINT}</code>
        </div>
        <button type="button" class="copy-btn" data-copy="${MCP_ENDPOINT}">エンドポイント URL をコピー / Copy</button>
      </div>

      <div class="quick-install-row" aria-label="クイックリンク / Quick links">
        <a class="pill-link" href="https://cursor.com/install-mcp?name=ssw-compass&amp;config=eyJ1cmwiOiJodHRwczovL21jcC5zc3ctY29tcGFzcy5qcC9tY3AifQ==">⚡ Cursor にワンクリック追加</a>
        <a class="pill-link" href="https://vscode.dev/redirect/mcp/install?name=ssw-compass&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.ssw-compass.jp%2Fmcp%22%7D">⚡ VS Code にワンクリック追加</a>
        <a class="pill-link" href="${REPO_URL}">★ GitHub (${REPO_URL.replace("https://github.com/", "")})</a>
        <a class="pill-link" href="/.well-known/mcp.json">📄 MCP Server Card</a>
      </div>

      <div class="stats-strip">
        <div class="stat-item">
          <span class="stat-value">6 ツール</span>
          <span class="stat-label">匿名・無料・読み取り専用（L0/L1）</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">18 産業分野</span>
          <span class="stat-label">2026年10月開始「物流倉庫」まで完全網羅</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">10 言語対応</span>
          <span class="stat-label">日・英・尼・越・比・泰・緬・柬・中（簡/繁）</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">PII ゼロ保存</span>
          <span class="stat-label">在留カード番号・旅券番号・マイナンバー自動拒否</span>
        </div>
      </div>

      <div class="compliance-banner" role="note">
        <strong>提供主体・法令遵守に関する明示（行政書士法第19条準拠）：</strong>
        本サービスは<strong>スグクル株式会社（SUGUKURU CO., LTD.）</strong>が提供する民間情報ツールであり、出入国在留管理庁その他の行政機関の公式アプリ・公認サービスではありません。出入国在留管理庁（<code>moj.go.jp/isa</code>）等の公開一次情報に基づく一般的な手続情報の整理のみを行い、個別案件の審査合否判定・法律相談・官公署提出書類の作成代行・申請取次は一切行いません。
      </div>
    </section>

    <section aria-labelledby="connect">
      <div class="section-head">
        <h2 id="connect">接続方法 / How to connect / Cara menghubungkan</h2>
        <p class="section-sub">API キー・OAuth ログイン不要（<code>auth.type: none</code>）で即座に接続できます</p>
      </div>

      <div class="grid-2">
        <article class="card">
          <div class="card-head">
            <h3>Claude（Web / Desktop）</h3>
            <span class="badge badge--green">A2UI Widget 対応</span>
          </div>
          <ol>
            <li>Claude の設定を開く: <code>Settings → Connectors → Add custom connector</code></li>
            <li>MCP エンドポイントを入力: <code>${MCP_ENDPOINT}</code></li>
            <li><code>Connect</code> をクリック（認証不要・匿名アクセス）。</li>
          </ol>
          <div class="code-wrap">
            <div class="code-toolbar">
              <span>Remote MCP URL</span>
              <button type="button" class="copy-btn" data-copy="${MCP_ENDPOINT}">Copy URL</button>
            </div>
            <pre><code>${MCP_ENDPOINT}</code></pre>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3>ChatGPT（Apps &amp; Connectors）</h3>
            <span class="badge badge--green">Apps SDK 対応</span>
          </div>
          <ol>
            <li>ChatGPT の設定を開く: <code>Settings → Apps &amp; Connectors → Create</code></li>
            <li>MCP エンドポイントを入力: <code>${MCP_ENDPOINT}</code></li>
            <li>認証なし（<code>No Authentication</code>）を選択して接続します。</li>
          </ol>
          <div class="code-wrap">
            <div class="code-toolbar">
              <span>Remote MCP URL</span>
              <button type="button" class="copy-btn" data-copy="${MCP_ENDPOINT}">Copy URL</button>
            </div>
            <pre><code>${MCP_ENDPOINT}</code></pre>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3>Claude Code CLI</h3>
            <span class="badge badge--blue">1コマンド登録</span>
          </div>
          <p>ターミナルから Streamable HTTP トランスポートで直接追加します。</p>
          <div class="code-wrap">
            <div class="code-toolbar">
              <span>Terminal</span>
              <button type="button" class="copy-btn" data-copy="${CLAUDE_CODE_CMD}">Copy</button>
            </div>
            <pre><code>${CLAUDE_CODE_CMD}</code></pre>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3>Google Antigravity</h3>
            <span class="badge badge--blue">Plugin CLI</span>
          </div>
          <p>公開 GitHub リポジトリからプラグインとしてインストールします。</p>
          <div class="code-wrap">
            <div class="code-toolbar">
              <span>Terminal</span>
              <button type="button" class="copy-btn" data-copy="${AGY_INSTALL_CMD}">Copy</button>
            </div>
            <pre><code>${AGY_INSTALL_CMD}</code></pre>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3>Cursor</h3>
            <span class="badge badge--purple">mcp.json</span>
          </div>
          <p><code>.cursor/mcp.json</code> に以下を追加します:</p>
          <div class="code-wrap">
            <div class="code-toolbar">
              <span>.cursor/mcp.json</span>
              <button type="button" class="copy-btn" data-copy="${escapeHtml(CURSOR_JSON)}">Copy</button>
            </div>
            <pre><code>${escapeHtml(CURSOR_JSON)}</code></pre>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3>VS Code（GitHub Copilot）</h3>
            <span class="badge badge--purple">mcp.json</span>
          </div>
          <p><code>.vscode/mcp.json</code> に以下を追加します:</p>
          <div class="code-wrap">
            <div class="code-toolbar">
              <span>.vscode/mcp.json</span>
              <button type="button" class="copy-btn" data-copy="${escapeHtml(VSCODE_JSON)}">Copy</button>
            </div>
            <pre><code>${escapeHtml(VSCODE_JSON)}</code></pre>
          </div>
        </article>
      </div>
    </section>

    <section aria-labelledby="tools">
      <div class="section-head">
        <h2 id="tools">匿名で使える6つの読み取り専用ツール / Six anonymous read-only tools</h2>
        <p class="section-sub">全ツールが構造化出力（<code>structuredContent</code>）・一次情報リンク・免責文言を標準返却</p>
      </div>

      <div class="grid-3">
        <article class="card">
          <div class="card-head">
            <h3><code>search_visa</code></h3>
            <span class="badge badge--green">readOnly · L0</span>
          </div>
          <p>出入国在留管理庁（<code>moj.go.jp/isa</code>）や分野所管省庁の一次情報源から特定技能・関連手続きを検索し、信頼度スコアと出典 URL を返します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">category / industry</span>
            <span class="badge badge--purple">ui://compass/search/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>classify_procedure</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>現在資格・希望資格・所在地（海外／国内）から必要な申請種別（認定・変更・更新・特定活動［移行準備6月］）と第1表〜第3表の構成を判定します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">location / applicantProfile</span>
            <span class="badge badge--purple">ui://compass/classify/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>list_visa_documents</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>申請区分（認定 <code>coe</code>・変更 <code>change</code>・更新 <code>renewal</code>）・受入機関区分（上場企業 <code>listed_company</code> 等）・18分野別の必要書類と省略候補を第1表／第2表／第3表別に整理します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">procedure / receiving_organization_profile</span>
            <span class="badge badge--purple">ui://compass/checklist/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>get_deadline_timeline</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>事由発生から14日以内の随時届出、年1回の定期届出（毎年4月1日〜5月31日・参考様式第3-6号）、在留期間更新目安（3か月前）、1号通算5年上限を整理します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">eventContext / referenceYearMonth</span>
            <span class="badge badge--purple">ui://compass/timeline/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>validate_zairyu_compatibility</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>在留資格・期限・特例期間（入管法§20⑥）・雇用形態（派遣は農業・漁業のみ可）と業務分野の適合性を点検し、不法就労リスク警告（H06）を表示します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">intended_industry / employment_type</span>
            <span class="badge badge--purple">ui://compass/validate/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>list_law_updates</code></h3>
            <span class="badge badge--green">readOnly · L0</span>
          </div>
          <p>手数料改定、協力確認書（地域共生施策連携）、物流倉庫分野の開始、令和8年10月様式改定、2027年4月育成就労制度・不法就労助長罪厳罰化などの制度変動を返します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">category / affecting_role</span>
            <span class="badge badge--purple">Primary Source Verified</span>
          </div>
        </article>
      </div>
    </section>

    <section aria-labelledby="highlights">
      <div class="section-head">
        <h2 id="highlights">令和8年（2026年）入管庁最新改正の反映状況 / Latest 2026 ISA Updates</h2>
        <p class="section-sub">出入国在留管理庁（<code>moj.go.jp/isa</code>）一次資料を実機検証して収録（最終レビュー日：2026-12-05）</p>
      </div>
      <div class="grid-2">
        <article class="card">
          <div class="card-head">
            <h3>2026年10月1日 在留許可手数料の大幅改定・オンライン印紙廃止</h3>
            <span class="badge badge--amber">重要・2026-10-01施行</span>
          </div>
          <p>変更・更新許可の手数料が在留期間別区分制へ改定されました（<strong>1年許可：窓口33,000円／オンライン27,000円＋決済手数料330円＝計27,330円</strong>、4月・6月：18,000円／15,000円＋330円）。オンライン申請は収入印紙が廃止され、審査完了メール後にコンビニ決済又は銀行決済で納付します（認定申請は引き続き無料）。</p>
        </article>
        <article class="card">
          <div class="card-head">
            <h3>2026年10月1日「物流倉庫」受入開始（全18対象分野化）＆10月9日様式改定</h3>
            <span class="badge badge--green">18分野対応済み</span>
          </div>
          <p>リネンサプライ（2026年6月）に続き、<strong>物流倉庫（<code>logistics_warehouse</code>）</strong>の要領別冊・第3表の10（認定 <code>001471194.xlsx</code>・変更 <code>001471211.xlsx</code>）・分野参考様式第20-1号／20-2号と、令和8年10月9日改定の第1表・第2表・雇用条件書（第1-6号 <code>001472154.docx</code>）を完全反映しています。</p>
        </article>
      </div>
    </section>

    <section class="case-spotlight" aria-labelledby="spotlight">
      <div class="section-head">
        <div>
          <span class="badge badge--blue">実務ケーススタディ（令和8年10月入管庁改定・新料金準拠）</span>
          <h2 id="spotlight">上場企業 × 初回受入れ × 特定技能1号 × 介護分野（直接雇用）—「申請人」と「受入企業」の書類分担</h2>
        </div>
        <button type="button" class="copy-btn" data-copy="${escapeHtml(featuredPromptJa)}">この質問プロンプトをコピー</button>
      </div>
      <p class="section-sub"><code>classify_procedure</code> と <code>list_visa_documents</code> を組み合わせることで、申請人が用意する書類と上場企業（旧東証一部＝現プライム市場等を含む）が用意する書類、海外呼寄せ（認定 <code>coe</code>）と国内切替え（変更 <code>change</code>）の差分を一次資料に基づき即座に整理できます。</p>

      <div class="case-columns">
        <div class="case-box">
          <h3>① 申請人本人が用意・署名する書類</h3>
          <ul>
            <li><strong>規格写真1葉</strong>（縦4cm×横3cm）＋［国内変更時］<strong>旅券・在留カード提示</strong></li>
            <li><strong>健康診断個人票（参考様式第1-3号）＋受診者の申告書（別紙）</strong>［母国語確認・署名］</li>
            <li><strong>介護試験合格証3点（試験ルート）：</strong>①介護技能評価試験 ＋ ②<strong>介護日本語評価試験</strong>（介護固有） ＋ ③JFT-Basic 又は JLPT N4以上（介護職種の技能実習2号良好修了等は免除）</li>
            <li>［国内変更時のみ］<strong>個人住民税の課税・納税証明書＆源泉徴収票写し</strong>＋（該当者）<strong>国保・国民年金納付証明［記号番号・基礎年金番号マスキング必須］</strong></li>
          </ul>
        </div>

        <div class="case-box">
          <h3>② 受入企業（上場企業）が作成・事前手続する書類</h3>
          <ul>
            <li><strong>特定技能雇用契約書（第1-5号）＋雇用条件書・賃金の支払（第1-6号）＋1号支援計画書（第1-17号）</strong>［企業作成→申請人母国語確認＆署名。自社支援なら第1-25号は不要］</li>
            <li><strong>申請前の市区町村手続：</strong>事業所・住居地の市区町村へ<strong>「協力確認書」</strong>を事前提出し、申請書に提出日・提出先を記載</li>
            <li><strong>介護固有（第3表の1）：</strong><strong>介護分野特定技能協議会の構成員証明書</strong>（<strong>初回受入企業も申請前入会・取得必須</strong>）＋分野参考様式<strong>第1-1号</strong>（介護誓約書）＋<strong>第1-2号</strong>（事業所概要書）</li>
          </ul>
        </div>

        <div class="case-box">
          <h3>③ 上場企業区分（第2表の1）の提出2点と省略条件</h3>
          <ul>
            <li><strong>第2表の提出は2点のみ：</strong>①<strong>四季報の写し又は上場証明文書</strong>（旧東証一部＝現プライム等の上場企業） ＋ ②<strong>書類省略に当たっての誓約書（参考様式第1-29号）</strong></li>
            <li><strong>省略できる書類：</strong>第2表の2一式（登記事項証明書・決算書・納税証明・社保／労保納付証明・所属機関概要書［1-11-1］等）＋第1表の<strong>報酬説明書（1-4）</strong>・<strong>雇用の経緯説明書（1-16）</strong></li>
            <li><strong>必須前提：</strong><strong>「オンライン申請＋電子届出＋過去3年指導勧告・改善命令なし」</strong>が必要（窓口紙申請時は第2表の2一式が必要）</li>
          </ul>
        </div>

        <div class="case-box">
          <h3>④ 海外呼寄せ（認定）vs 国内切替え（変更）＆新料金</h3>
          <ul>
            <li><strong>海外にいる場合（<code>coe</code>）：</strong>在留資格認定証明書交付申請書（別記第6号の3）＋（特定国籍のみ）二国間取決MOC書類。<strong>入管手数料は無料</strong>（窓口時は返信用封筒／レターパック）</li>
            <li><strong>日本国内にいる場合（<code>change</code>）：</strong>在留資格変更許可申請書（別記第30号）＋上記①の税・社保書類＋<strong>2026年10月1日改定の許可手数料</strong>（<strong>1年許可：窓口33,000円［印紙］／オンライン27,000円＋決済手数料330円［コンビニ・銀行決済］</strong>、4〜6月許可：18,000円／15,000円＋330円）</li>
          </ul>
        </div>
      </div>
    </section>

    <section aria-labelledby="sectors">
      <div class="section-head">
        <h2 id="sectors">特定技能 全18対象分野＋準備中1分野マトリクス / All 18 Active SSW Sectors</h2>
        <p class="section-sub">出入国在留管理庁「特定技能」第3表・分野別運用要領（2026年12月確認）に基づく一覧</p>
      </div>

      <div class="filter-bar">
        <label class="sr-only" for="sector-filter">対象分野を検索 / Filter sectors</label>
        <input type="search" id="sector-filter" class="filter-input" placeholder="分野名・industryキー・省庁・要件で絞り込み（例: 介護, 派遣, logistics_warehouse）">
        <span id="sector-filter-count" class="section-sub" aria-live="polite">19 / 19 分野を表示中</span>
      </div>

      <div class="table-container">
        <div class="table-scroll" tabindex="0" role="region" aria-labelledby="sectors">
          <table>
            <caption>特定産業分野ごとの <code>industry</code> 指定キー、所管省庁、対象区分（1号／2号）、雇用形態、主な分野固有要件</caption>
            <thead>
              <tr>
                <th scope="col">分野 / <code>industry</code> キー</th>
                <th scope="col">状態</th>
                <th scope="col">所管省庁</th>
                <th scope="col">1号 / 2号</th>
                <th scope="col">雇用形態</th>
                <th scope="col">主な固有書類・最新運用ポイント</th>
              </tr>
            </thead>
            <tbody id="sector-tbody">
              ${sectorTableRows}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section aria-labelledby="examples">
      <div class="section-head">
        <h2 id="examples">動作例プロンプト / Example prompts / Contoh prompt</h2>
        <p class="section-sub">そのままコピーして Claude / ChatGPT / Cursor 等で検証できます</p>
      </div>

      <details class="prompt-item" open>
        <summary>
          <span>1. 申請種別の判定 / Classify the procedure ( <code>classify_procedure</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="prompt-body">
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>日本語 (ja)</span>
              <button type="button" class="copy-btn" data-copy="技能実習2号を農業分野で良好に修了しました。特定技能1号・農業に切り替えるには、どの申請（認定・変更・更新）が必要ですか？試験免除になるかも教えてください。">Copy</button>
            </div>
            <p class="prompt-quote" lang="ja">「技能実習2号を農業分野で良好に修了しました。特定技能1号・農業に切り替えるには、どの申請（認定・変更・更新）が必要ですか？試験免除になるかも教えてください。」</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>English (en)</span>
              <button type="button" class="copy-btn" data-copy="I completed Technical Intern Training (ii) in agriculture in good standing. To move to Specified Skilled Worker (i) in agriculture, which application do I need — Certificate of Eligibility, Change of Status, or Extension? Also, am I exempt from the skills and language tests?">Copy</button>
            </div>
            <p class="prompt-quote" lang="en">"I completed Technical Intern Training (ii) in agriculture in good standing. To move to Specified Skilled Worker (i) in agriculture, which application do I need — Certificate of Eligibility, Change of Status, or Extension? Also, am I exempt from the skills and language tests?"</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>Bahasa Indonesia (id)</span>
              <button type="button" class="copy-btn" data-copy="Saya telah menyelesaikan Pemagangan Teknis (ii) di bidang pertanian dengan baik. Untuk pindah ke Pekerja Berketerampilan Spesifik (i) bidang pertanian, permohonan mana yang saya butuhkan? Apakah saya juga dibebaskan dari ujian keterampilan dan bahasa?">Copy</button>
            </div>
            <p class="prompt-quote" lang="id">"Saya telah menyelesaikan Pemagangan Teknis (ii) di bidang pertanian dengan baik. Untuk pindah ke Pekerja Berketerampilan Spesifik (i) bidang pertanian, permohonan mana yang saya butuhkan? Apakah saya juga dibebaskan dari ujian keterampilan dan bahasa?"</p>
          </div>
          <p class="section-sub">期待出力 / Expected output: 必要な申請種別（移行準備の特定活動6月を含む）と試験免除可能性を一次情報に基づいて説明し、免責事項を含めます。</p>
        </div>
      </details>

      <details class="prompt-item" open>
        <summary>
          <span>2. 必要書類の確認（農業・上場企業介護など） / Check required documents ( <code>list_visa_documents</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="prompt-body">
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>日本語 (ja)</span>
              <button type="button" class="copy-btn" data-copy="特定技能1号・農業の在留資格変更許可申請で必要な書類の一覧を見せてください。省略できる書類があれば、分けて表示してください。">Copy</button>
            </div>
            <p class="prompt-quote" lang="ja">「特定技能1号・農業の在留資格変更許可申請で必要な書類の一覧を見せてください。省略できる書類があれば、分けて表示してください。」</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>English (en)</span>
              <button type="button" class="copy-btn" data-copy="Show me the list of documents required for a Change of Status application to Specified Skilled Worker (i) in agriculture. If any documents can be omitted, please separate them out.">Copy</button>
            </div>
            <p class="prompt-quote" lang="en">"Show me the list of documents required for a Change of Status application to Specified Skilled Worker (i) in agriculture. If any documents can be omitted, please separate them out."</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>Bahasa Indonesia (id)</span>
              <button type="button" class="copy-btn" data-copy="Tunjukkan daftar dokumen yang diperlukan untuk permohonan Perubahan Status ke Pekerja Berketerampilan Spesifik (i) bidang pertanian. Jika ada dokumen yang bisa dihilangkan, pisahkan daftarnya.">Copy</button>
            </div>
            <p class="prompt-quote" lang="id">"Tunjukkan daftar dokumen yang diperlukan untuk permohonan Perubahan Status ke Pekerja Berketerampilan Spesifik (i) bidang pertanian. Jika ada dokumen yang bisa dihilangkan, pisahkan daftarnya."</p>
          </div>
          <p class="section-sub">期待出力 / Expected output: 第1表（申請人・契約・支援）・第2表（所属機関）・第3表（分野別資料）を分け、省略可能な書類を「省略候補」として区別します。</p>
        </div>
      </details>

      <details class="prompt-item">
        <summary>
          <span>3. 期限タイムライン / Deadline timeline ( <code>get_deadline_timeline</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="prompt-body">
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>日本語 (ja)</span>
              <button type="button" class="copy-btn" data-copy="支援計画を変更した場合の届出期限と様式を確認したいです。あわせて、定期届出や在留期間更新の時期、通算5年の上限についても整理して教えてください。">Copy</button>
            </div>
            <p class="prompt-quote" lang="ja">「支援計画を変更した場合の届出期限と様式を確認したいです。あわせて、定期届出や在留期間更新の時期、通算5年の上限についても整理して教えてください。」</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>English (en)</span>
              <button type="button" class="copy-btn" data-copy="I want to check the notification deadline and form for when a support plan changes. Also, please summarize the periodic notification window, the visa extension timing, and the cumulative 5-year cap.">Copy</button>
            </div>
            <p class="prompt-quote" lang="en">"I want to check the notification deadline and form for when a support plan changes. Also, please summarize the periodic notification window, the visa extension timing, and the cumulative 5-year cap."</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>Bahasa Indonesia (id)</span>
              <button type="button" class="copy-btn" data-copy="Saya ingin memeriksa tenggat pemberitahuan dan formulir saat rencana dukungan berubah. Tolong rangkum juga periode pemberitahuan berkala, waktu perpanjangan visa, dan batas kumulatif 5 tahun.">Copy</button>
            </div>
            <p class="prompt-quote" lang="id">"Saya ingin memeriksa tenggat pemberitahuan dan formulir saat rencana dukungan berubah. Tolong rangkum juga periode pemberitahuan berkala, waktu perpanjangan visa, dan batas kumulatif 5 tahun."</p>
          </div>
          <p class="section-sub">期待出力 / Expected output: 届出期限（事由発生から14日以内）・定期届出期間（毎年4月1日〜5月31日）・更新目安・通算5年上限を時系列で整理します。</p>
        </div>
      </details>

      <details class="prompt-item">
        <summary>
          <span>4. 制度変動フィード / Law updates feed ( <code>list_law_updates</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="prompt-body">
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>日本語 (ja)</span>
              <button type="button" class="copy-btn" data-copy="外食業や物流倉庫、入管法に関係する最新の制度変更フィードを見せて。施行日、影響範囲、一次ソースも確認したいです。">Copy</button>
            </div>
            <p class="prompt-quote" lang="ja">「外食業や物流倉庫、入管法に関係する最新の制度変更フィードを見せて。施行日、影響範囲、一次ソースも確認したいです。」</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>English (en)</span>
              <button type="button" class="copy-btn" data-copy="Show me the latest law-update feed related to food service, logistics warehouse, and immigration law. I want to check effective dates, affected roles, and primary sources.">Copy</button>
            </div>
            <p class="prompt-quote" lang="en">"Show me the latest law-update feed related to food service, logistics warehouse, and immigration law. I want to check effective dates, affected roles, and primary sources."</p>
          </div>
          <div class="prompt-lang-row">
            <div class="code-toolbar">
              <span>Bahasa Indonesia (id)</span>
              <button type="button" class="copy-btn" data-copy="Tampilkan feed pembaruan peraturan terbaru terkait layanan makanan, gudang logistik, dan hukum imigrasi. Saya ingin memeriksa tanggal berlaku, peran terdampak, dan sumber resmi.">Copy</button>
            </div>
            <p class="prompt-quote" lang="id">"Tampilkan feed pembaruan peraturan terbaru terkait layanan makanan, gudang logistik, dan hukum imigrasi. Saya ingin memeriksa tanggal berlaku, peran terdampak, dan sumber resmi."</p>
          </div>
          <p class="section-sub">期待出力 / Expected output: 施行日・公表日・影響度・対象ロール・一次ソースリンクを含む制度変動一覧を表示します。</p>
        </div>
      </details>
    </section>

    <section aria-labelledby="boundary">
      <div class="section-head">
        <h2 id="boundary">境界・ディスカバリ仕様 / Scope, Limitations &amp; Discovery Endpoints</h2>
      </div>
      <div class="grid-2">
        <article class="card">
          <h3>法的境界・個人情報保護（PII ガード）</h3>
          <p>いずれの回答も公開一次情報に基づく一般的な制度案内のみで、法的助言・行政書士業務・個別審査の合否判定ではありません。個人名・在留カード番号・パスポート番号・マイナンバー・完全な生年月日は入力できません（PII ガードにより自動拒否・非保存）。すべての回答に標準免責事項が付与されます。</p>
          <p lang="en">All responses are general informational guidance grounded in primary government sources, not legal advice or gyoseishoshi services. Personal identifiers (names, residence card numbers, passport numbers, individual numbers, full dates of birth) are rejected automatically. Every response includes the standard disclaimer.</p>
        </article>

        <article class="card">
          <h3>公開メタデータ・プロトコルエンドポイント</h3>
          <p>ステートレス Streamable HTTP（<code>POST /mcp</code> および <code>POST /v1/mcp</code>）で提供しており、MCP 安定版 <code>2025-11-25</code> と RC <code>2026-07-28</code>（<code>server/discover</code>・SEP-2243 ルーティングヘッダ）のデュアル構成に対応しています。</p>
          <p>
            Server Card: <a href="/.well-known/mcp.json">/.well-known/mcp.json</a> ·
            AI Catalog: <a href="/.well-known/ai-catalog.json">/.well-known/ai-catalog.json</a> ·
            OpenAPI: <a href="/.well-known/openapi.json">/.well-known/openapi.json</a> ·
            Health: <a href="/health">/health</a> ·
            GitHub: <a href="${REPO_URL}">${REPO_URL}</a>
          </p>
        </article>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <strong>SSW Compass Japan</strong> — 提供：スグクル株式会社（SUGUKURU CO., LTD. / 鹿児島県鹿児島市）<br>
        <span>出入国在留管理庁等の公開一次情報に基づく一般情報案内（行政機関非公式・非公認 / Not affiliated with ISA）</span>
      </div>
      <div>
        <a href="/privacy">プライバシーポリシー / Privacy Policy</a> ·
        <a href="/terms">利用規約 / Terms of Service</a> ·
        <a href="mailto:info@sugu-kuru.co.jp">Support: info@sugu-kuru.co.jp</a>
      </div>
    </div>
  </footer>

  <script>${COPY_SCRIPT}</script>
</body>
</html>`;

  return { html, csp };
}

export function renderDocsPage(): string {
  return renderDocsPageWithCsp().html;
}

export function renderPolicyPageWithCsp(title: string, bodyText: string): RenderedHtmlWithCsp {
  const styleToken = sha256CspToken(SHARED_STYLES);
  const csp = [
    "default-src 'none'",
    `style-src ${styleToken}`,
    "img-src 'self' data:",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "connect-src 'none'",
  ].join("; ");

  const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" type="image/png" sizes="192x192" href="/.well-known/icon-192.png">
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <header class="site-header">
    <div class="container nav-inner">
      <a class="brand" href="/docs">
        ${renderBrandMarkSvg("policy-nav")}
        <span>SSW Compass Japan</span>
      </a>
      <nav aria-label="ポリシーナビゲーション / Policy navigation">
        <ul class="nav-links">
          <li><a href="/docs">ドキュメント / Docs</a></li>
          <li><a href="/privacy">Privacy Policy</a></li>
          <li><a href="/terms">Terms of Service</a></li>
          <li><a href="/.well-known/mcp.json">Server Card</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <main class="container">
    <article class="policy-sheet">
      <h1>${escapeHtml(title)}</h1>
      <pre class="policy-pre">${escapeHtml(bodyText)}</pre>
    </article>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <span>提供：スグクル株式会社（SUGUKURU CO., LTD.）</span>
      <span><a href="/docs">ドキュメントへ戻る</a> · <a href="mailto:info@sugu-kuru.co.jp">info@sugu-kuru.co.jp</a></span>
    </div>
  </footer>
</body>
</html>`;

  return { html, csp };
}
