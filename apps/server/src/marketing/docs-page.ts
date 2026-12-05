import { createHash } from "node:crypto";

/**
 * 公開ショーケース＆ドキュメントページ (/docs) およびポリシー HTML レンダラ (/privacy, /terms)。
 * Public MCPR-style showcase & documentation page served at /docs, plus styled policy renderer.
 *
 * - CSP は `default-src 'none'` を維持したまま、インライン `<style>` / `<script>` の
 *   SHA-256 ハッシュのみを許可する（`'unsafe-inline'`・`'unsafe-eval'`・インライン style 属性不使用）。
 * - 行政書士法第19条・入管庁非公式の立場を明確に表示し、PII 自動拒否方針を明示する。
 */

const SITE_ORIGIN = "https://mcp.ssw-compass.jp";
const MCP_ENDPOINT = `${SITE_ORIGIN}/mcp`;
const REPO_URL = "https://github.com/SUGUKURU-CO-LTD/ssw-compass";
const CLAUDE_CONNECTORS_URL = "https://claude.ai/settings/connectors";
const CLAUDE_HELP_URL = "https://support.claude.com/ja/articles/11175166";
const AGY_INSTALL_CMD = `agy plugin install ${REPO_URL}`;
const CLAUDE_CODE_CMD = `claude mcp add --transport http ssw-compass ${MCP_ENDPOINT}`;
const CLAUDE_DESKTOP_JSON = `{\n  "mcpServers": {\n    "ssw-compass": {\n      "command": "npx",\n      "args": ["--yes", "mcp-remote", "${MCP_ENDPOINT}"]\n    }\n  }\n}`;
const CURSOR_JSON = `{\n  "mcpServers": {\n    "ssw-compass": {\n      "type": "streamable-http",\n      "url": "${MCP_ENDPOINT}"\n    }\n  }\n}`;
const VSCODE_JSON = `{\n  "servers": {\n    "ssw-compass": {\n      "type": "http",\n      "url": "${MCP_ENDPOINT}"\n    }\n  }\n}`;
const CURL_SMOKE_CMD = `curl -sS -X POST ${MCP_ENDPOINT} \\\n  -H "Content-Type: application/json" \\\n  -H "Accept: application/json, text/event-stream" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`;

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
    --bg-canvas: #f5f8fc;
    --bg-surface: #ffffff;
    --bg-elevated: #eef3fa;
    --bg-code: #0f172a;
    --text-code: #e2e8f0;
    --text-primary: #0f172a;
    --text-secondary: #334155;
    --text-muted: #5b6b82;
    --border-subtle: #dbe3ef;
    --border-strong: #cbd5e1;
    --accent: #1d4ed8;
    --accent-hover: #1e40af;
    --accent-soft: #dbeafe;
    --accent-text: #1e3a8a;
    --emerald-soft: #dcfce7;
    --emerald-border: #86efac;
    --emerald-text: #14532d;
    --amber-soft: #fef3c7;
    --amber-text: #78350f;
    --purple-soft: #ede9fe;
    --purple-text: #4c1d95;
    --shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04);
    --shadow-md: 0 12px 32px -10px rgba(15, 23, 42, 0.13), 0 4px 12px -4px rgba(15, 23, 42, 0.06);
    --radius-sm: 8px;
    --radius-md: 12px;
    --radius-lg: 18px;
    --nav-h: 64px;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --bg-canvas: #080d17;
      --bg-surface: #111827;
      --bg-elevated: #1e293b;
      --bg-code: #050811;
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
      --emerald-border: rgba(74, 222, 128, 0.35);
      --emerald-text: #86efac;
      --amber-soft: rgba(245, 158, 11, 0.16);
      --amber-text: #fcd34d;
      --purple-soft: rgba(139, 92, 246, 0.18);
      --purple-text: #ddd6fe;
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.35);
      --shadow-md: 0 16px 38px -10px rgba(0, 0, 0, 0.6);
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
      --bg-canvas: light-dark(#f5f8fc, #080d17);
      --bg-surface: light-dark(#ffffff, #111827);
      --bg-elevated: light-dark(#eef3fa, #1e293b);
      --bg-code: light-dark(#0f172a, #050811);
      --text-primary: light-dark(#0f172a, #f1f5f9);
      --text-secondary: light-dark(#334155, #cbd5e1);
      --text-muted: light-dark(#5b6b82, #94a3b8);
      --border-subtle: light-dark(#dbe3ef, #1e293b);
      --border-strong: light-dark(#cbd5e1, #334155);
      --accent: light-dark(#1d4ed8, #60a5fa);
      --accent-hover: light-dark(#1e40af, #93c5fd);
      --accent-soft: light-dark(#dbeafe, rgba(59, 130, 246, 0.18));
      --accent-text: light-dark(#1e3a8a, #bfdbfe);
      --emerald-soft: light-dark(#dcfce7, rgba(34, 197, 94, 0.16));
      --emerald-border: light-dark(#86efac, rgba(74, 222, 128, 0.35));
      --emerald-text: light-dark(#14532d, #86efac);
      --amber-soft: light-dark(#fef3c7, rgba(245, 158, 11, 0.16));
      --amber-text: light-dark(#78350f, #fcd34d);
      --purple-soft: light-dark(#ede9fe, rgba(139, 92, 246, 0.18));
      --purple-text: light-dark(#4c1d95, #ddd6fe);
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
    outline: 3px solid var(--accent);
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
    overflow-wrap: anywhere;
  }

  pre {
    margin: 0;
    background: var(--bg-code);
    color: var(--text-code);
    padding: 0.9rem 1rem;
    border-radius: 0 0 var(--radius-sm) var(--radius-sm);
    overflow-x: auto;
    max-width: 100%;
    line-height: 1.55;
  }

  pre code {
    background: transparent;
    border: 0;
    padding: 0;
    color: inherit;
    overflow-wrap: normal;
  }
}

@layer layout {
  .container {
    width: min(1180px, 100% - 2rem);
    margin-inline: auto;
  }

  .site-header {
    position: sticky;
    top: 0;
    z-index: 40;
    min-height: var(--nav-h);
    background: color-mix(in srgb, var(--bg-surface) 90%, transparent);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border-subtle);
  }

  .nav-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
    min-height: var(--nav-h);
    flex-wrap: wrap;
    padding-block: 0.45rem;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    text-decoration: none;
    color: var(--text-primary);
    font-weight: 700;
    font-size: 1.02rem;
    min-block-size: 40px;
  }

  .brand .brand-svg {
    width: 34px;
    height: 34px;
    border-radius: 9px;
    flex-shrink: 0;
  }

  .nav-links {
    display: flex;
    align-items: center;
    gap: 0.3rem 0.7rem;
    flex-wrap: wrap;
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.86rem;
  }

  .nav-links a {
    display: inline-flex;
    align-items: center;
    min-block-size: 36px;
    text-decoration: none;
    color: var(--text-secondary);
    font-weight: 600;
    padding: 0.25rem 0.5rem;
    border-radius: 6px;
  }

  .nav-links a:hover {
    color: var(--text-primary);
    background: var(--bg-elevated);
  }

  @media (max-width: 760px) {
    .site-header nav {
      width: 100%;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .nav-links {
      flex-wrap: nowrap;
      white-space: nowrap;
      padding-bottom: 0.15rem;
    }
  }

  main {
    padding-block: 2rem 4rem;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2.75rem;
  }

  main > *,
  .hero > *,
  .tab-panel-inner > *,
  .grid-2 > *,
  .grid-3 > *,
  .workflow-rail > * {
    min-width: 0;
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
    padding: 0.6rem 1rem;
    border-radius: var(--radius-sm);
    text-decoration: none;
    font-weight: 700;
  }

  .skip-link:focus {
    left: 0.75rem;
  }

  .hero {
    background: linear-gradient(
      145deg,
      color-mix(in srgb, var(--accent-soft) 50%, var(--bg-surface)),
      var(--bg-surface) 64%
    );
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: clamp(1.35rem, 3vw, 2.3rem);
    box-shadow: var(--shadow-md);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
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
    font-weight: 700;
    padding: 0.24rem 0.66rem;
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
    border-color: var(--emerald-border);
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
    gap: 1.15rem;
    flex-wrap: wrap;
  }

  .hero-icon {
    width: 68px;
    height: 68px;
    border-radius: 16px;
    box-shadow: var(--shadow-sm);
    flex-shrink: 0;
    display: inline-flex;
  }

  .hero-icon .brand-svg {
    width: 68px;
    height: 68px;
  }

  .hero h1 {
    margin: 0 0 0.45rem;
    font-size: clamp(1.5rem, 3vw, 2.2rem);
    line-height: 1.22;
    letter-spacing: -0.015em;
  }

  .hero-lead {
    margin: 0;
    color: var(--text-secondary);
    font-size: 1rem;
    max-width: 78ch;
  }

  .i18n-sub {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 0.75rem;
  }

  .i18n-card {
    background: color-mix(in srgb, var(--bg-elevated) 68%, var(--bg-surface));
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.75rem 0.95rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
    margin: 0;
  }

  .connector-cta-banner {
    background: color-mix(in srgb, var(--emerald-soft) 45%, var(--bg-surface));
    border: 1px solid var(--emerald-border);
    border-radius: var(--radius-md);
    padding: 1rem 1.15rem;
    display: grid;
    gap: 0.85rem;
  }

  .endpoint-box {
    background: var(--bg-code);
    color: var(--text-code);
    border-radius: var(--radius-md);
    padding: 0.8rem 1rem;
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

  .cta-action-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    align-items: center;
  }

  .btn-primary-cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    min-block-size: 44px;
    padding: 0.55rem 1.2rem;
    border-radius: 999px;
    background: var(--accent);
    color: #ffffff;
    font-weight: 700;
    font-size: 0.9rem;
    text-decoration: none;
    box-shadow: var(--shadow-sm);
    transition: background-color 140ms ease;
  }

  .btn-primary-cta:hover {
    background: var(--accent-hover);
    color: #ffffff;
  }

  .pill-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-block-size: 40px;
    padding: 0.42rem 0.9rem;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 0.83rem;
    font-weight: 600;
    text-decoration: none;
    box-shadow: var(--shadow-sm);
  }

  .pill-link:hover {
    background: var(--bg-elevated);
    color: var(--accent);
  }

  .copy-btn {
    appearance: none;
    border: 1px solid #334155;
    background: #1e293b;
    color: #f8fafc;
    font-family: var(--font-sans);
    font-size: 0.8rem;
    font-weight: 600;
    min-block-size: 38px;
    padding: 0.42rem 0.85rem;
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
    grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
    gap: 0.75rem;
  }

  .stat-item {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.85rem 1rem;
  }

  .stat-value {
    display: block;
    font-weight: 800;
    font-size: 1.2rem;
    color: var(--accent);
  }

  .stat-label {
    font-size: 0.8rem;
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
    font-size: clamp(1.22rem, 2.2vw, 1.5rem);
    letter-spacing: -0.01em;
  }

  .section-sub {
    margin: 0;
    font-size: 0.88rem;
    color: var(--text-muted);
  }

  /* 4-Step Workflow Diagram */
  .workflow-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
    gap: 0.9rem;
    margin-bottom: 1.25rem;
  }

  .workflow-step-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-top: 4px solid var(--accent);
    border-radius: var(--radius-md);
    padding: 1.05rem 1.1rem;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .workflow-step-num {
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    color: var(--accent);
    text-transform: uppercase;
  }

  .workflow-step-card h3 {
    margin: 0;
    font-size: 1rem;
  }

  .workflow-step-card p {
    margin: 0;
    font-size: 0.86rem;
    color: var(--text-secondary);
  }

  /* Accessible Tabbed Interfaces (UI Gallery & Setup Tabs) */
  .tabs-shell {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  .tablist {
    display: flex;
    overflow-x: auto;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    scrollbar-width: thin;
  }

  .tab-btn {
    position: relative;
    flex: 0 0 auto;
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--text-secondary);
    font-family: var(--font-sans);
    font-size: 0.86rem;
    font-weight: 600;
    min-block-size: 46px;
    padding: 0.65rem 1.05rem;
    cursor: pointer;
    white-space: nowrap;
    transition: color 140ms ease, background-color 140ms ease;
  }

  .tab-btn:hover {
    color: var(--text-primary);
    background: color-mix(in srgb, var(--bg-surface) 60%, transparent);
  }

  .tab-btn[aria-selected="true"] {
    color: var(--accent);
    background: var(--bg-surface);
  }

  .tab-btn[aria-selected="true"]::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    border-block-end: 3px solid var(--accent);
  }

  .tab-panel-inner {
    padding: clamp(1rem, 2.4vw, 1.5rem);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }

  /* Interactive MCP Apps UI Gallery */
  .gallery-header-bar {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.85rem;
    flex-wrap: wrap;
  }

  .gallery-prompt-box {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.75rem 0.95rem;
    font-size: 0.87rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .gallery-frame {
    margin: 0;
    background: #ffffff;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-md);
    overflow: hidden;
    box-shadow: var(--shadow-sm);
  }

  .gallery-img {
    display: block;
    width: 100%;
    height: auto;
    max-block-size: 620px;
    object-fit: contain;
    object-position: top center;
    background: #ffffff;
    cursor: zoom-in;
  }

  .gallery-caption {
    padding: 0.65rem 0.95rem;
    background: var(--bg-elevated);
    border-top: 1px solid var(--border-subtle);
    font-size: 0.82rem;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .zoom-btn {
    appearance: none;
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-sans);
    font-size: 0.8rem;
    font-weight: 600;
    min-block-size: 36px;
    padding: 0.35rem 0.8rem;
    border-radius: 8px;
    cursor: pointer;
  }

  .zoom-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  .thumb-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr));
    gap: 0.7rem;
    margin-top: 0.9rem;
  }

  .thumb-card {
    appearance: none;
    text-align: left;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.55rem;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    color: var(--text-primary);
    font-family: var(--font-sans);
    box-shadow: var(--shadow-sm);
    transition: border-color 140ms ease, transform 140ms ease;
  }

  .thumb-card:hover {
    border-color: var(--accent);
  }

  .thumb-card[aria-current="true"] {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 32%, transparent);
    background: color-mix(in srgb, var(--accent-soft) 32%, var(--bg-surface));
  }

  .thumb-card[aria-current="true"] .thumb-title {
    color: var(--accent);
  }

  .thumb-card img {
    width: 100%;
    height: 96px;
    object-fit: cover;
    object-position: top center;
    border-radius: 6px;
    border: 1px solid var(--border-subtle);
    background: #ffffff;
  }

  .thumb-title {
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .thumb-sub {
    font-size: 0.72rem;
    color: var(--text-muted);
  }

  dialog.lightbox {
    width: min(1240px, 95vw);
    max-height: 92vh;
    padding: 0;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    color: var(--text-primary);
    box-shadow: var(--shadow-md);
  }

  dialog.lightbox:modal {
    overscroll-behavior: contain;
  }

  dialog.lightbox::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: rgba(2, 6, 23, 0.76);
    backdrop-filter: blur(4px);
  }

  .lightbox-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.85rem 1.15rem;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
  }

  .lightbox-head h3 {
    margin: 0;
    font-size: 0.98rem;
  }

  .lightbox-close {
    appearance: none;
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: var(--font-sans);
    font-weight: 700;
    font-size: 0.84rem;
    min-block-size: 40px;
    min-inline-size: 44px;
    padding: 0.4rem 0.9rem;
    border-radius: 8px;
    cursor: pointer;
  }

  .lightbox-body {
    padding: 1rem;
    overflow: auto;
    max-height: calc(92vh - 68px);
    background: #ffffff;
  }

  .lightbox-body img {
    display: block;
    width: 100%;
    height: auto;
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

  .card p, .card ol, .card ul {
    margin: 0;
    font-size: 0.89rem;
    color: var(--text-secondary);
  }

  .card ol, .card ul {
    padding-left: 1.25rem;
    display: grid;
    gap: 0.28rem;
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
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .tool-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: auto;
    padding-top: 0.35rem;
  }

  .usecase-flow {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    flex-wrap: wrap;
    padding: 0.65rem 0.5rem;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    font-size: 0.8rem;
    font-weight: 700;
  }

  .flow-arrow {
    color: var(--accent);
    font-weight: 800;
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
    min-block-size: 36px;
    padding: 0.32rem 0.7rem;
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
    max-width: 480px;
    min-block-size: 40px;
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
    padding: 0.68rem 0.9rem;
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

  table.sector-matrix {
    --label-2: "状態";
    --label-3: "所管省庁";
    --label-4: "1号 / 2号";
    --label-5: "雇用形態";
    --label-6: "主な固有書類・最新運用ポイント";
  }

  @container (width < 640px) {
    table.sector-matrix,
    table.sector-matrix tbody,
    table.sector-matrix tr,
    table.sector-matrix th,
    table.sector-matrix td {
      display: block;
    }

    table.sector-matrix thead {
      display: none;
    }

    table.sector-matrix tbody tr {
      margin: 0.75rem;
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      overflow: hidden;
    }

    table.sector-matrix tbody th {
      background: var(--bg-elevated);
      font-weight: 700;
    }

    table.sector-matrix tbody td:nth-child(2)::before { content: var(--label-2) ": "; font-weight: 600; color: var(--text-muted); }
    table.sector-matrix tbody td:nth-child(3)::before { content: var(--label-3) ": "; font-weight: 600; color: var(--text-muted); }
    table.sector-matrix tbody td:nth-child(4)::before { content: var(--label-4) ": "; font-weight: 600; color: var(--text-muted); }
    table.sector-matrix tbody td:nth-child(5)::before { content: var(--label-5) ": "; font-weight: 600; color: var(--text-muted); }
    table.sector-matrix tbody td:nth-child(6)::before { content: var(--label-6) ": "; font-weight: 600; color: var(--text-muted); }
  }

  details.disclosure-item {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  details.disclosure-item + details.disclosure-item {
    margin-top: 0.75rem;
  }

  details.disclosure-item summary {
    cursor: pointer;
    padding: 0.95rem 1.15rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    list-style: none;
  }

  details.disclosure-item summary::-webkit-details-marker {
    display: none;
  }

  .summary-chevron {
    font-size: 0.8rem;
    color: var(--text-muted);
    flex-shrink: 0;
  }

  @media (prefers-reduced-motion: no-preference) {
    .summary-chevron {
      transition: transform 160ms ease;
    }
  }

  details[open] .summary-chevron {
    transform: rotate(180deg);
  }

  .disclosure-body {
    padding: 0.85rem 1.15rem 1.15rem;
    border-top: 1px solid var(--border-subtle);
    display: grid;
    gap: 0.65rem;
    font-size: 0.9rem;
    color: var(--text-secondary);
  }

  .disclosure-body p {
    margin: 0;
  }

  .prompt-lang-row {
    display: grid;
    gap: 0.35rem;
    padding-top: 0.35rem;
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

  .note-box {
    background: var(--bg-elevated);
    border-left: 4px solid var(--accent);
    border-radius: var(--radius-sm);
    padding: 0.75rem 0.95rem;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }

  .site-footer {
    border-top: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    padding-block: 2rem;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .footer-inner {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1.25rem;
    flex-wrap: wrap;
  }

  .footer-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 0.65rem;
    align-items: center;
  }

  .footer-links a {
    display: inline-flex;
    align-items: center;
    min-block-size: 32px;
    padding: 0.2rem 0.4rem;
    border-radius: 6px;
  }

  .discovery-pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    align-items: center;
  }

  .discovery-pill-row a {
    display: inline-flex;
    align-items: center;
    min-block-size: 34px;
    padding: 0.28rem 0.7rem;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    font-size: 0.81rem;
    font-weight: 600;
    text-decoration: none;
  }

  .discovery-pill-row a:hover {
    border-color: var(--accent);
    color: var(--accent-hover);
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
        rendered === "dark" ? "☀ Light — ライトモードに切替" : "☾ Dark — ダークモードに切替"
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

  // Accessible WAI-ARIA Tablists with Arrow/Home/End navigation and hidden="until-found" sync
  const selectTabInShell = (shell, nextTab, moveFocus) => {
    const tabs = Array.from(shell.querySelectorAll('[role="tab"]'));
    const panels = Array.from(shell.querySelectorAll('[role="tabpanel"]'));
    for (const tab of tabs) {
      const active = tab === nextTab;
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
    }
    const targetPanelId = nextTab.getAttribute("data-panel");
    for (const panel of panels) {
      const active = panel.id === targetPanelId;
      if (active) {
        panel.removeAttribute("hidden");
      } else {
        panel.setAttribute("hidden", "until-found");
      }
    }
    if (shell.id === "ui-gallery-tabs") {
      for (const thumb of Array.from(document.querySelectorAll("button[data-jump-tab]"))) {
        const isCurrent = thumb.getAttribute("data-jump-tab") === nextTab.id;
        if (isCurrent) {
          thumb.setAttribute("aria-current", "true");
        } else {
          thumb.removeAttribute("aria-current");
        }
      }
    }
    if (moveFocus) {
      nextTab.focus();
      if (typeof nextTab.scrollIntoView === "function") {
        nextTab.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }
  };

  for (const shell of Array.from(document.querySelectorAll(".tabs-shell"))) {
    const tablist = shell.querySelector('[role="tablist"]');
    if (!tablist) continue;
    tablist.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const tab = target.closest('[role="tab"]');
      if (tab instanceof HTMLButtonElement) {
        selectTabInShell(shell, tab, false);
      }
    });
    tablist.addEventListener("keydown", (event) => {
      const tabs = Array.from(shell.querySelectorAll('[role="tab"]'));
      const currentIdx = tabs.indexOf(document.activeElement);
      if (currentIdx === -1) return;
      let nextIdx = -1;
      if (event.key === "ArrowRight") nextIdx = (currentIdx + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIdx = 0;
      else if (event.key === "End") nextIdx = tabs.length - 1;
      if (nextIdx !== -1 && tabs[nextIdx]) {
        event.preventDefault();
        selectTabInShell(shell, tabs[nextIdx], true);
      }
    });
    for (const panel of Array.from(shell.querySelectorAll('[role="tabpanel"]'))) {
      panel.addEventListener("beforematch", () => {
        const matchingTab = shell.querySelector('[role="tab"][data-panel="' + panel.id + '"]');
        if (matchingTab instanceof HTMLButtonElement) {
          selectTabInShell(shell, matchingTab, false);
        }
      });
    }
  }

  // Thumbnail strip quick-jump to gallery tab
  const galleryShell = document.getElementById("ui-gallery-tabs");
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const thumb = target.closest("button[data-jump-tab]");
    if (thumb instanceof HTMLButtonElement && galleryShell) {
      const tabId = thumb.getAttribute("data-jump-tab");
      const tab = tabId ? document.getElementById(tabId) : null;
      if (tab instanceof HTMLButtonElement) {
        selectTabInShell(galleryShell, tab, true);
      }
    }
  });

  // Native <dialog> Lightbox for UI screenshots
  const lightbox = document.getElementById("ui-lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");
  const openLightbox = (src, alt, titleText) => {
    if (!(lightbox instanceof HTMLDialogElement) || !(lightboxImg instanceof HTMLImageElement)) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt;
    if (lightboxTitle) lightboxTitle.textContent = titleText;
    if (typeof lightbox.showModal === "function") {
      lightbox.showModal();
    } else {
      lightbox.setAttribute("open", "");
    }
  };
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const zoomBtn = target.closest("[data-lightbox-src]");
    if (zoomBtn instanceof HTMLElement) {
      const src = zoomBtn.getAttribute("data-lightbox-src") || "";
      const title = zoomBtn.getAttribute("data-lightbox-title") || "UI Preview";
      if (src) openLightbox(src, title, title);
    }
  });
  if (lightbox instanceof HTMLDialogElement) {
    if (lightboxClose) {
      lightboxClose.addEventListener("click", () => lightbox.close());
    }
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = lightbox.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      lightbox.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      lightbox.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) lightbox.close();
      });
    }
  }

  // Live sector filter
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

  // Copy-to-clipboard with repeat-safe feedback and VoiceOver live-region dedupe
  const statusEl = document.getElementById("copy-live-status");
  const copyTimers = new WeakMap();
  let lastLiveMsg = "";
  document.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest("button[data-copy]");
    if (!(button instanceof HTMLButtonElement)) return;
    const value = button.getAttribute("data-copy");
    if (!value || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(value);
      const original = button.getAttribute("data-orig-label") || button.textContent || "Copy";
      button.setAttribute("data-orig-label", original);
      const prevTimer = copyTimers.get(button);
      if (prevTimer) window.clearTimeout(prevTimer);
      button.setAttribute("data-copied", "true");
      button.textContent = "✓ コピー完了 / Copied";
      if (statusEl) {
        let msg = "クリップボードにコピーしました / Copied to clipboard";
        if (msg === lastLiveMsg) msg += "\u00A0";
        lastLiveMsg = msg;
        statusEl.textContent = msg;
      }
      const tid = window.setTimeout(() => {
        button.removeAttribute("data-copied");
        button.textContent = original;
      }, 2000);
      copyTimers.set(button, tid);
    } catch {}
  });
})();
`.trim();

interface UiShowcaseItem {
  readonly id: string;
  readonly tabLabel: string;
  readonly toolName: string;
  readonly uiUri: string;
  readonly title: string;
  readonly description: string;
  readonly prompt: string;
  readonly imagePath: string;
  readonly width: number;
  readonly height: number;
}

const UI_SHOWCASE_ITEMS: readonly UiShowcaseItem[] = [
  {
    id: "01-classifier",
    tabLabel: "① ルート判定 UI",
    toolName: "classify_procedure",
    uiUri: "ui://compass/classify/1.0.0.html",
    title: "申請ルート・試験免除・第1〜3表 対話判定ワークスペース",
    description:
      "現在の在留資格・所在地・上場企業等の受入機関区分・全18産業分野をチップで切り替えながら、認定／変更／移行準備6月／更新と省略可能な表をその場で確認できます。",
    prompt:
      "技能実習2号から特定技能1号・農業へ変更したい。上場企業の場合どの申請で、どの表が必要？",
    imagePath: "/docs/screenshots/01-classifier.png",
    width: 1200,
    height: 1090,
  },
  {
    id: "02-documents-checklist",
    tabLabel: "② 必要書類チェックリスト UI",
    toolName: "list_visa_documents",
    uiUri: "ui://compass/checklist/1.0.0.html",
    title: "第1表・第2表・第3表・省略候補・10言語様式 対話チェックリスト",
    description:
      "申請人側と受入企業側の役割分担、母国語確認が必須の様式（第1-3号・1-5号・1-6号・1-17号）、上場企業等の省略候補をチェックボックス付きで整理し、Markdown/TSV出力できます。",
    prompt:
      "特定技能1号・農業で上場企業が国内変更申請する場合の必要書類と省略できる書類を分けて見せて",
    imagePath: "/docs/screenshots/02-documents-checklist.png",
    width: 1200,
    height: 1360,
  },
  {
    id: "03-search-summary",
    tabLabel: "③ 一次情報サマリ UI",
    toolName: "search_visa",
    uiUri: "ui://compass/search/1.0.0.html",
    title: "出入国在留管理庁・関係省庁（*.go.jp）一次情報サマリ検索",
    description:
      "信頼度 0.7 以上の政府一次資料のみを根拠に要点を表示し、ワンクリックの深掘りチップと公式出典 URL リストを提示します。",
    prompt: "特定技能1号・農業の手続きで、令和8年10月改定を踏まえてまず何から確認すべき？",
    imagePath: "/docs/screenshots/03-search-summary.png",
    width: 1200,
    height: 520,
  },
  {
    id: "04-deadline-timeline",
    tabLabel: "④ 法定期限タイムライン UI",
    toolName: "get_deadline_timeline",
    uiUri: "ui://compass/timeline/1.0.0.html",
    title: "14日以内随時届出・年1回定期届出（第3-6号）・5年上限タイムライン",
    description:
      "個人情報を使わず年月（YYYY-MM）のみで、事由発生14日以内の随時届出、毎年4〜5月の定期届出、更新申請開始目安、1号通算5年上限と関連公式様式リンクを表示します。",
    prompt: "支援計画を変更したときの届出期限と様式、年1回の定期届出の時期を確認して",
    imagePath: "/docs/screenshots/04-deadline-timeline.png",
    width: 1200,
    height: 800,
  },
  {
    id: "05-zairyu-warning",
    tabLabel: "⑤ 不法就労リスク警告 UI",
    toolName: "validate_zairyu_compatibility",
    uiUri: "ui://compass/validate/1.0.0.html",
    title: "在留資格×就労適合性・派遣2分野制限・特例期間チェック（H06警告）",
    description:
      "留学・家族滞在の資格外就労、農業・漁業以外での労働者派遣、介護分野の特定技能2号誤認、入管法§20⑥特例期間を信号機カード（OK / WARNING / ILLEGAL）で即座に可視化します。",
    prompt: "留学ビザの人を農業でフルタイム雇用してよいか確認して",
    imagePath: "/docs/screenshots/05-zairyu-warning.png",
    width: 1200,
    height: 540,
  },
  {
    id: "06-law-updates",
    tabLabel: "⑥ 制度変動フィード UI",
    toolName: "list_law_updates",
    uiUri: "ui://compass/law-updates/1.0.0.html",
    title: "入管法・令和8年10月手数料改定・18分野追加の制度変動フィード",
    description:
      "手数料改定・様式改正・分野追加・2027年4月育成就労制度および不法就労助長罪厳罰化を、分類・対象ロール別にフィルタリングして確認できます。",
    prompt: "令和8年10月の在留許可手数料改定や物流倉庫分野追加など最新の制度変更フィードを見せて",
    imagePath: "/docs/screenshots/06-law-updates.png",
    width: 1200,
    height: 920,
  },
];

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
    note: "試験ルートは介護技能＋介護日本語＋JFT-Basic/N4の3点必須（介護職種実習2号・養成施設修了・EPA4年満了は全免除、異分野実習2号は介護技能・介護日本語必須）。初回も申請前に介護協議会入会・構成員証明書必須。2025年4月より初任者研修＋原則実務1年以上＋JICWELS等の事前適合確認で訪問系サービス解禁。",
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
    levels: "1号のみ",
    employment: "直接雇用のみ",
    note: "2026年6月1日運用要領・第3表の3公開。クリーニング業法届出及び衛生基準認定工場等の施設要件・分野参考様式第19-1号。",
    active: true,
  },
  {
    code: "industrial_products_manufacturing",
    ja: "工業製品製造業",
    en: "Industrial Products Manufacturing",
    ministry: "経済産業省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "旧素形材・産業機械・電気電子情報関連の3分野統合。申請前に経産省『製造業特定技能外国人材受入協議・連絡会（特定技能外国人受入事業実施法人）』登録が必要。",
    active: true,
  },
  {
    code: "construction",
    ja: "建設",
    en: "Construction",
    ministry: "国土交通省",
    levels: "1号・2号",
    employment: "直接雇用のみ",
    note: "入管申請前に国土交通大臣による『建設特定技能受入計画』のオンライン認定・建設技能人材機構（JAC）加入・建設キャリアアップシステム（CCUS）登録・月給制要件が必須。",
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
    levels: "1号のみ",
    employment: "直接雇用のみ",
    note: "トラック（第一種免許＋N4以上）・バス・タクシー（第二種免許＋新任運転者研修修了＋原則JLPT N3以上）。特定活動（特定自動車運送業準備：トラック6月・バス/タクシー1年）あり。令和8年10月9日様式改定。",
    active: true,
  },
  {
    code: "railway",
    ja: "鉄道",
    en: "Railway",
    ministry: "国土交通省",
    levels: "1号のみ",
    employment: "直接雇用のみ",
    note: "軌道整備・電気設備整備・車両整備・車両製造・運輸係員（運輸係員はJLPT N3以上必須）。令和8年8月28日様式改定。",
    active: true,
  },
  {
    code: "logistics_warehouse",
    ja: "物流倉庫",
    en: "Logistics Warehouse",
    ministry: "国土交通省",
    levels: "1号のみ",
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
    note: "耕種農業・畜産農業。特定技能で労働者派遣形態が認められる2分野の1つ。初回も申請前に農業特定技能協議会加入必須。",
    active: true,
  },
  {
    code: "fishery",
    ja: "漁業",
    en: "Fishery & Aquaculture",
    ministry: "水産庁（農林水産省）",
    levels: "1号・2号",
    employment: "直接雇用・労働者派遣可",
    note: "漁業・養殖業。労働者派遣形態が認められる2分野の1つ。申請前に漁業特定技能協議会加入必須。",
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
    note: "1号の受入上限（5万人）到達見込みに伴い、2026年4月13日以降受理の認定証明書交付申請（海外新規）は不交付、国内からの変更許可申請・移行準備特定活動も外食業1号転職や医療福祉施設給食製造作業の技能実習修了者等を除き原則不許可（期間更新・2号は通常審査：03_00001.html 必読）。令和8年10月26日様式改定。",
    active: true,
  },
  {
    code: "forestry",
    ja: "林業",
    en: "Forestry",
    ministry: "林野庁（農林水産省）",
    levels: "1号のみ",
    employment: "直接雇用のみ",
    note: "育林・素材生産等。林業特定技能協議会加入・分野参考様式第17-1号。",
    active: true,
  },
  {
    code: "wood_products",
    ja: "木材産業",
    en: "Wood Industry",
    ministry: "林野庁（農林水産省）",
    levels: "1号のみ",
    employment: "直接雇用のみ",
    note: "製材業・合板製造業等に係る木材加工。木材産業特定技能協議会加入・分野参考様式第18-1号。",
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

interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "利用料金やアカウント登録・APIキーは必要ですか？",
    answer:
      "公開されている6つの読み取り専用ツールおよび6つの対話型 MCP Apps UI は完全無料で、アカウント作成・APIキー・OAuthログインなし（auth.type: none）で即座にご利用いただけます（Claude や ChatGPT 等の AI クライアント自体の利用料は除きます）。",
  },
  {
    question: "氏名・在留カード番号・パスポート番号・マイナンバーを入力してもよいですか？",
    answer:
      "いいえ、絶対に入力しないでください。SSW Compass はゼロ PII 設計を採用しており、氏名・在留カード番号・旅券番号・個人番号・生年月日を検知するとツール実行前に自動遮断し一切保存しません。時期の指定は原則として年月（YYYY-MM）のみで行います（在留資格適合性チェック等の在留期限欄は YYYY-MM-DD 形式ですが、月単位試算時は YYYY-MM-01 を使用し、生年月日は絶対に入力しないでください）。",
  },
  {
    question: "介護分野に「特定技能2号」はありますか？訪問介護にも従事できますか？",
    answer:
      "介護分野は「特定技能1号」のみが対象であり、特定技能2号は設定されていません。その代わり、実務経験等を経て国家資格「介護福祉士」を取得することで、在留期間更新の上限がなく家族帯同も可能な専門的・技術的分野の在留資格「介護」へ変更する移行ルートが整備されています。また、2025年4月より介護職員初任者研修等の修了＋原則介護事業所での実務経験1年以上＋巡回訪問等実施機関（JICWELS等）による事前の「適合確認書」交付を条件に、訪問系サービスへの従事が認められています。",
  },
  {
    question: "特定技能で労働者派遣（人材派遣）が認められる分野はどれですか？",
    answer:
      "特定技能制度で労働者派遣形態（dispatch）が認められるのは「農業（agriculture）」と「漁業（fishery）」の2分野のみです。介護・建設・工業製品製造業・飲食料品製造業・外食業・宿泊・物流倉庫などの他16分野は受入企業による直接雇用（direct）のみが認められます。",
  },
  {
    question: "上場企業が初めて特定技能を受け入れる場合、どの書類が省略できますか？",
    answer:
      "日本の証券取引所に上場している企業（プライム・スタンダード・グロース・地方取引所）は「第2表の1」対象機関に該当し、「在留諸申請のオンライン申請＋各種届出の電子届出＋過去3年以内に指導勧告・改善命令なし」を満たす場合、四季報写し等の上場証明と「書類省略に当たっての誓約書（参考様式第1-29号）」の2点のみで、第2表の2一式（登記事項証明書・決算書・納税証明・社保納付証明等）および第1表の報酬説明書（1-4）・雇用の経緯説明書（1-16）を省略できます。ただし、介護分野等の分野別協議会への事前入会・構成員証明書や市区町村への「協力確認書」提出は初回から必須です。",
  },
  {
    question: "令和8年（2026年）10月1日からの入管手数料改定で何が変わりましたか？",
    answer:
      "2026年10月1日以降に申請する在留資格変更許可・在留期間更新許可の手数料が許可在留期間別の区分制へ改定されました。特定技能1号で標準的な「1年」許可の場合、窓口申請は33,000円（収入印紙）、オンライン申請は27,000円＋決済手数料330円（計27,330円）です（4月・6月許可は窓口18,000円／オンライン15,000円＋330円）。オンライン申請では収入印紙が廃止され、審査完了メール後の案内からコンビニ決済又は銀行決済で納付します。海外からの在留資格認定証明書交付申請（COE）は引き続き無料です。",
  },
  {
    question: "法律相談や申請書類の作成代行・入管への代理提出は行えますか？",
    answer:
      "行えません。本サーバーは改正行政書士法第19条（2026年1月1日施行）を厳格に遵守し、出入国在留管理庁・関係省庁の公開一次情報に基づく一般的な制度・手続情報の整理のみを提供します。個別事案の審査合否判断・法律相談・官公署提出書類の作成代行・申請取次は、必ず行政書士または弁護士にご相談ください。",
  },
  {
    question: "対応している MCP クライアントとプロトコル仕様を教えてください。",
    answer:
      "Claude（Web / Desktop / Claude Code）、ChatGPT（Apps & Connectors）、Cursor、VS Code（GitHub Copilot）など Streamable HTTP 対応の全クライアントから接続可能です。MCP 安定版 2025-11-25 と Release Candidate 2026-07-28（server/discover・SEP-2243 ルーティングヘッダ）のデュアル構成に加え、6画面の対話型 MCP Apps UI（SEP-1865）と A2UI v1.0 宣言的ペイロードに対応しています。",
  },
];

function buildStructuredDataJson(): string {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        url: `${SITE_ORIGIN}/docs`,
        name: "SSW Compass Japan — 特定技能ビザ手続コンパス",
        description:
          "出入国在留管理庁・関係省庁の公開一次情報のみを根拠に日本の特定技能（SSW）ビザ手続きを案内する匿名・読み取り専用の Remote MCP サーバー。",
        inLanguage: ["ja", "en", "id"],
        publisher: { "@id": "https://sugu-kuru.co.jp/#organization" },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_ORIGIN}/#software`,
        name: "SSW Compass Japan",
        alternateName: ["特定技能ビザ手続コンパス", "jp.co.sugu-kuru/ssw-compass", "ssw-compass"],
        applicationCategory: "DeveloperApplication",
        applicationSubCategory: "Model Context Protocol Server",
        operatingSystem: "Any (Cloud / Stateless Streamable HTTP)",
        url: `${SITE_ORIGIN}/docs`,
        softwareVersion: "2.2.0",
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        codeRepository: REPO_URL,
        image: `${SITE_ORIGIN}/ogp.png`,
        screenshot: UI_SHOWCASE_ITEMS.map((item) => `${SITE_ORIGIN}${item.imagePath}`),
        description:
          "Official-source-grounded, anonymous, read-only Model Context Protocol (MCP) server for Japanese Specified Skilled Worker (特定技能 / SSW) visa procedures across all 18 active sectors, with 6 interactive MCP Apps UIs and A2UI v1.0 payloads.",
        inLanguage: ["ja", "en", "id", "vi", "tl", "th", "my", "km", "zh-CN", "zh-TW"],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "JPY",
          availability: "https://schema.org/InStock",
          description: "Free anonymous public access (6 read-only tools + 6 MCP Apps UIs)",
        },
        publisher: { "@id": "https://sugu-kuru.co.jp/#organization" },
        featureList: [
          "Procedure route & test-exemption classification (classify_procedure)",
          "Omission-aware Table 1 / Table 2 / Table 3 document checklists for all 18 SSW sectors (list_visa_documents)",
          "14-day ad-hoc, annual Form 3-6 periodic report, and 5-year cap timelines (get_deadline_timeline)",
          "Employment & 2-sector dispatch compatibility check with H06 alert (validate_zairyu_compatibility)",
          "October 2026 ISA fee & form revision law-updates feed (list_law_updates)",
          "Primary-source (*.go.jp) grounded search (search_visa)",
        ],
      },
      {
        "@type": "Organization",
        "@id": "https://sugu-kuru.co.jp/#organization",
        name: "スグクル株式会社",
        alternateName: "SUGUKURU CO., LTD.",
        url: "https://sugu-kuru.co.jp",
        logo: `${SITE_ORIGIN}/.well-known/icon-512.png`,
        taxID: "9340001026142",
        email: "info@sugu-kuru.co.jp",
        areaServed: "JP",
        address: {
          "@type": "PostalAddress",
          postalCode: "899-4332",
          addressCountry: "JP",
          addressRegion: "鹿児島県",
          addressLocality: "霧島市",
          streetAddress: "国分中央1丁目2-32 ポーラビル3階",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_ORIGIN}/docs#faq`,
        mainEntity: FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
  return JSON.stringify(graph);
}

export interface RenderedHtmlWithCsp {
  readonly html: string;
  readonly csp: string;
}

export function renderDocsPageWithCsp(): RenderedHtmlWithCsp {
  const jsonLd = buildStructuredDataJson();
  const styleToken = sha256CspToken(SHARED_STYLES);
  const scriptToken = sha256CspToken(COPY_SCRIPT);
  const jsonLdToken = sha256CspToken(jsonLd);
  const csp = [
    "default-src 'none'",
    `style-src ${styleToken}`,
    `script-src ${scriptToken} ${jsonLdToken}`,
    "img-src 'self' data:",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "connect-src 'none'",
  ].join("; ");

  const featuredPromptJa =
    "一部上場企業で、初めて特定技能1号（介護分野・直接雇用）を受け入れます。申請人が海外にいる場合（認定）と日本国内にいる場合（変更）で、申請人側・受入企業側それぞれどんな書類が必要で、何が省略できますか？";

  const galleryTabsHtml = UI_SHOWCASE_ITEMS.map((item, idx) => {
    const selected = idx === 0 ? "true" : "false";
    const tabIndex = idx === 0 ? "0" : "-1";
    return `<button type="button" role="tab" class="tab-btn" id="gallery-tab-${item.id}" data-panel="gallery-panel-${item.id}" aria-selected="${selected}" tabindex="${tabIndex}">${escapeHtml(item.tabLabel)}</button>`;
  }).join("\n          ");

  const galleryPanelsHtml = UI_SHOWCASE_ITEMS.map((item, idx) => {
    const hiddenAttr = idx === 0 ? "" : ' hidden="until-found"';
    const imgPriorityAttr =
      idx === 0 ? ' fetchpriority="high"' : ' loading="lazy" fetchpriority="low"';
    return `<div role="tabpanel" id="gallery-panel-${item.id}" aria-labelledby="gallery-tab-${item.id}"${hiddenAttr}>
          <div class="tab-panel-inner">
            <div class="gallery-header-bar">
              <div>
                <div class="badge-row">
                  <span class="badge badge--blue"><code>${escapeHtml(item.toolName)}</code></span>
                  <span class="badge badge--purple"><code>${escapeHtml(item.uiUri)}</code></span>
                </div>
                <h3>${escapeHtml(item.title)}</h3>
                <p class="section-sub">${escapeHtml(item.description)}</p>
              </div>
              <button type="button" class="zoom-btn" data-lightbox-src="${item.imagePath}" data-lightbox-title="${escapeHtml(item.title)}">🔍 原寸大で拡大表示</button>
            </div>
            <div class="gallery-prompt-box">
              <span><strong>対応プロンプト例：</strong>「${escapeHtml(item.prompt)}」</span>
              <button type="button" class="copy-btn" data-copy="${escapeHtml(item.prompt)}">プロンプトをコピー</button>
            </div>
            <figure class="gallery-frame">
              <img class="gallery-img" src="${item.imagePath}" alt="${escapeHtml(item.title)}のMCP Apps対話画面スクリーンショット" width="${item.width}" height="${item.height}"${imgPriorityAttr} data-lightbox-src="${item.imagePath}" data-lightbox-title="${escapeHtml(item.title)}">
              <figcaption class="gallery-caption">
                <span>MCP Apps (SEP-1865) 単一HTMLバンドル描画 · 出入国在留管理庁一次情報準拠 · 標準免責常時表示</span>
                <span>クリックで拡大 (${item.width}×${item.height}px)</span>
              </figcaption>
            </figure>
          </div>
        </div>`;
  }).join("\n        ");

  const galleryThumbsHtml = UI_SHOWCASE_ITEMS.map((item, idx) => {
    const currentAttr = idx === 0 ? ' aria-current="true"' : "";
    return `<button type="button" class="thumb-card" data-jump-tab="gallery-tab-${item.id}"${currentAttr}>
          <img src="${item.imagePath}" alt="" width="${item.width}" height="${item.height}" loading="lazy">
          <span class="thumb-title">${escapeHtml(item.tabLabel)}</span>
          <span class="thumb-sub">${escapeHtml(item.toolName)}</span>
        </button>`;
  }).join("\n        ");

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

  const faqHtml = FAQ_ITEMS.map((item, idx) => {
    const openAttr = idx < 2 ? " open" : "";
    return `<details class="disclosure-item"${openAttr}>
        <summary>
          <span>Q${idx + 1}. ${escapeHtml(item.question)}</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="disclosure-body">
          <p>${escapeHtml(item.answer)}</p>
        </div>
      </details>`;
  }).join("\n      ");

  const pageTitle =
    "SSW Compass Japan — 特定技能ビザ手続 Remote MCP サーバー（完全無料・全18分野・6対話UI）";
  const pageDesc =
    "出入国在留管理庁・関係省庁（*.go.jp）の公開一次情報のみを根拠に、特定技能ビザ手続きの申請ルート判定・省略条件付き必要書類・就労適合性・法定期限を案内する匿名・完全無料の Remote MCP サーバー（令和8年10月手数料・様式改定・全18分野対応／提供：スグクル株式会社）。";

  const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="description" content="${escapeHtml(pageDesc)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="SSW Compass Japan | スグクル株式会社">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(pageDesc)}">
  <meta property="og:url" content="${SITE_ORIGIN}/docs">
  <meta property="og:image" content="${SITE_ORIGIN}/ogp.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="SSW Compass Japan — 日本の特定技能ビザ手続をAIで正確に（全18分野・令和8年10月改定対応）">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(pageDesc)}">
  <meta name="twitter:image" content="${SITE_ORIGIN}/ogp.png">
  <link rel="canonical" href="${SITE_ORIGIN}/docs">
  <link rel="alternate" type="text/markdown" href="${SITE_ORIGIN}/llms.txt" title="LLM-friendly summary (Markdown)">
  <link rel="alternate" type="text/markdown" href="${SITE_ORIGIN}/llms-full.txt" title="LLM-friendly full reference (Markdown)">
  <link rel="icon" type="image/png" sizes="192x192" href="/.well-known/icon-192.png?v=2">
  <link rel="icon" type="image/png" sizes="512x512" href="/.well-known/icon-512.png?v=2">
  <link rel="apple-touch-icon" sizes="192x192" href="/.well-known/icon-192.png?v=2">
  <title>${escapeHtml(pageTitle)}</title>
  <script type="application/ld+json">${jsonLd}</script>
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
      <nav aria-label="主要セクション">
        <ul class="nav-links">
          <li><a href="#workflow">4ステップ手順</a></li>
          <li><a href="#ui-gallery">対話UIプレビュー</a></li>
          <li><a href="#connect">接続セットアップ</a></li>
          <li><a href="#tools">6ツール</a></li>
          <li><a href="#spotlight">上場×介護ケース</a></li>
          <li><a href="#sectors">全18分野</a></li>
          <li><a href="#directory-status">掲載状況</a></li>
          <li><a href="#faq">FAQ</a></li>
          <li><button type="button" id="theme-toggle" class="theme-btn" aria-label="☾ Dark — ダークモードに切替">☾ Dark</button></li>
        </ul>
      </nav>
    </div>
  </header>

  <main id="main-content" class="container">
    <section class="hero" aria-labelledby="hero-title">
      <div class="badge-row">
        <span class="badge badge--green">Public Remote MCP · 完全無料・読み取り専用</span>
        <span class="badge badge--blue">Auth: None（APIキー・登録不要）</span>
        <span class="badge badge--purple">MCP 2025-11-25 &amp; 2026-07-28 RC</span>
        <span class="badge badge--amber">令和8年10月入管庁手数料・様式改定・全18分野対応</span>
      </div>

      <div class="hero-top">
        <span class="hero-icon">${renderBrandMarkSvg("hero")}</span>
        <div>
          <h1 id="hero-title">SSW Compass Japan — 日本の特定技能ビザ手続を、AIで正確に。</h1>
          <p class="hero-lead">出入国在留管理庁・関係省庁（<code>*.go.jp</code>）の公開一次情報のみを根拠に、特定技能（SSW）の申請ルート判定・省略条件付き必要書類チェックリスト・就労適合性・法定期限を対話型 UI で即座に整理する MCP サーバーです。</p>
        </div>
      </div>

      <div class="i18n-sub">
        <p class="i18n-card" lang="en"><strong>English:</strong> Free, anonymous, read-only Remote MCP server grounding Japanese Specified Skilled Worker (特定技能 / SSW) visa procedures across all 18 active sectors in official <code>*.go.jp</code> sources, featuring 6 interactive MCP Apps UIs &amp; A2UI v1.0. Information only — not legal advice.</p>
        <p class="i18n-card" lang="id"><strong>Bahasa Indonesia:</strong> Server Remote MCP gratis, anonim, dan hanya-baca untuk prosedur visa Pekerja Berketerampilan Spesifik (SSW) Jepang di 18 bidang aktif berdasarkan sumber resmi pemerintah, dilengkapi 6 layar UI interaktif. Hanya informasi umum — bukan nasihat hukum.</p>
      </div>

      <div class="connector-cta-banner" role="region" aria-label="クイック接続アクション">
        <div class="endpoint-box">
          <div class="endpoint-url">
            <span class="method-pill">STREAMABLE HTTP</span>
            <code id="primary-mcp-url">${MCP_ENDPOINT}</code>
          </div>
          <button type="button" class="copy-btn" data-copy="${MCP_ENDPOINT}">接続 URL をコピー / Copy URL</button>
        </div>
        <div class="cta-action-row">
          <a class="btn-primary-cta" href="${CLAUDE_CONNECTORS_URL}" target="_blank" rel="noopener noreferrer">Claude で使う（コネクタ設定）↗</a>
          <a class="pill-link" href="https://cursor.com/install-mcp?name=ssw-compass&amp;config=eyJ1cmwiOiJodHRwczovL21jcC5zc3ctY29tcGFzcy5qcC9tY3AifQ==">⚡ Cursor にワンクリック追加</a>
          <a class="pill-link" href="https://vscode.dev/redirect/mcp/install?name=ssw-compass&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.ssw-compass.jp%2Fmcp%22%7D">⚡ VS Code にワンクリック追加</a>
          <a class="pill-link" href="${CLAUDE_HELP_URL}" target="_blank" rel="noopener noreferrer">Claude 公式接続ヘルプ ↗</a>
          <a class="pill-link" href="/llms.txt">🤖 AI向け仕様 (/llms.txt)</a>
          <a class="pill-link" href="/.well-known/mcp.json">📄 Server Card</a>
          <a class="pill-link" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">🐙 GitHub (OSS) ↗</a>
        </div>
      </div>

      <div class="stats-strip">
        <div class="stat-item">
          <span class="stat-value">6 ツール + 6 対話UI</span>
          <span class="stat-label">MCP Apps (SEP-1865) &amp; A2UI v1.0 標準対応</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">全 18 産業分野</span>
          <span class="stat-label">2026年10月開始「物流倉庫」・リネンサプライまで網羅</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">10 言語・多言語様式</span>
          <span class="stat-label">日・英・尼・越・比・泰・緬・柬・中（簡/繁）</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">ゼロ PII・¥0 無料</span>
          <span class="stat-label">在留番号・旅券番号・マイナンバー自動拒否・非保存</span>
        </div>
      </div>

      <div class="compliance-banner" role="note">
        <strong>提供主体・法令遵守に関する明示（改正行政書士法第19条準拠）：</strong>
        本サービスは<strong>スグクル株式会社（SUGUKURU CO., LTD. / 鹿児島県霧島市）</strong>が提供する民間情報ツールであり、出入国在留管理庁その他の行政機関の公式アプリ・公認サービスではありません。出入国在留管理庁（<code>moj.go.jp/isa</code>）等の公開一次情報に基づく一般的な手続情報の整理のみを行い、個別案件の審査合否判定・法律相談・官公署提出書類の作成代行・申請取次は一切行いません。
      </div>
    </section>

    <section aria-labelledby="workflow">
      <div class="section-head">
        <h2 id="workflow">4ステップ実務ワークフロー / Visual 4-Step SSW Workflow</h2>
        <p class="section-sub">単なる検索ではなく、受入判定から書類仕分け・適合性監査・入社後届出までを決定論的にナビゲート</p>
      </div>

      <div class="workflow-grid">
        <article class="workflow-step-card">
          <span class="workflow-step-num">STEP 01 · ルート＆免除判定</span>
          <h3><code>classify_procedure</code></h3>
          <p>海外呼寄せ（認定・無料）か国内切替え（変更・移行準備6月）か期間更新かを判定。技能実習2号修了の試験免除可否や、介護分野（2号なし→介護福祉士「介護」移行）等の分野特性も即座に整理します。</p>
        </article>
        <article class="workflow-step-card">
          <span class="workflow-step-num">STEP 02 · 必要書類＆省略仕分け</span>
          <h3><code>list_visa_documents</code></h3>
          <p>令和8年10月9日改定の第1表・第2表・第3表に基づき、「申請人側」「受入企業側」の分担、上場企業（第2表の1）等の省略候補、母国語確認が必要な10言語様式リンクを一括出力します。</p>
        </article>
        <article class="workflow-step-card">
          <span class="workflow-step-num">STEP 03 · 適合性＆最新改正監査</span>
          <h3><code>validate_zairyu_compatibility</code> + <code>list_law_updates</code></h3>
          <p>資格外就労リスク（H06）・派遣2分野制限（農業・漁業のみ可）・特例期間（入管法§20⑥）を検証し、令和8年10月の新料金や外食1号上限措置などの最新制度変動を突合します。</p>
        </article>
        <article class="workflow-step-card">
          <span class="workflow-step-num">STEP 04 · 入社後の法定期限管理</span>
          <h3><code>get_deadline_timeline</code></h3>
          <p>個人情報を使わず年月（<code>YYYY-MM</code>）のみで、事由発生14日以内の随時届出、年1回の定期届出（毎年4/1〜5/31・第3-6号）、更新3か月前目安、1号通算5年上限を時系列表示します。</p>
        </article>
      </div>

      <div class="table-container">
        <table>
          <caption>従来の特定技能手続調査と SSW Compass MCP の比較</caption>
          <thead>
            <tr>
              <th scope="col">実務工程</th>
              <th scope="col">従来の手作業（複数省庁PDF・Excel横断）</th>
              <th scope="col">SSW Compass MCP（AI対話＋構造化ツール）</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">第1表〜第3表・省略判定</th>
              <td>入管庁ページの数十個のExcel・Wordを個別に開き、上場企業省略や認定／変更差分を目視突合</td>
              <td><strong>機関区分・国内外・分野を指定するだけで必須書類と省略候補を即座に分離（10言語様式URL付き）</strong></td>
            </tr>
            <tr>
              <th scope="row">分野別上乗せ要件の確認</th>
              <td>厚労省・国交省・経産省・農水省の要領別冊を個別に探索（協議会時期や派遣可否の見落としリスク）</td>
              <td><strong>全18分野の協議会事前加入・介護訪問系要件・建設JAC/CCUS・外食上限等を自動で注記</strong></td>
            </tr>
            <tr>
              <th scope="row">不法就労・資格外リスク点検</th>
              <td>在留資格・特例期間・派遣可否の条文確認が属人化</td>
              <td><strong>H06信号機アラート（OK / WARNING / ILLEGAL）と根拠条文で即座に行政書士確認へエスカレーション</strong></td>
            </tr>
            <tr>
              <th scope="row">手数料・様式改定への追随</th>
              <td>社内マニュアルに旧料金や廃止様式が残りやすい</td>
              <td><strong>令和8年10月1日新料金（1年許可：窓口33,000円／オンライン27,000円＋330円）＆10月9日改定様式に完全同期</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="ui-gallery">
      <div class="section-head">
        <div>
          <h2 id="ui-gallery">対話型 MCP Apps UI ギャラリー（公開6画面） / Interactive UI Showcase</h2>
          <p class="section-sub">Claude や ChatGPT 等の MCP Apps 対応ホスト上で、会話内にそのまま描画される単一 HTML ワークスペース（クリックで原寸拡大）</p>
        </div>
      </div>

      <div class="tabs-shell" id="ui-gallery-tabs">
        <div class="tablist" role="tablist" aria-label="公開6画面のMCP Apps UIプレビュー切替">
          ${galleryTabsHtml}
        </div>
        ${galleryPanelsHtml}
      </div>

      <div class="thumb-strip" aria-label="全6画面サムネイル一覧">
        ${galleryThumbsHtml}
      </div>
    </section>

    <section aria-labelledby="connect">
      <div class="section-head">
        <h2 id="connect">クライアント別セットアップ / Client Setup</h2>
        <p class="section-sub">お使いの AI クライアントのタブを選んで URL または設定スニペットをコピーするだけで接続完了</p>
      </div>

      <div class="tabs-shell" id="client-setup-tabs">
        <div class="tablist" role="tablist" aria-label="クライアント別接続手順">
          <button type="button" role="tab" class="tab-btn" id="setup-tab-claude" data-panel="setup-panel-claude" aria-selected="true" tabindex="0">Claude (Web / Desktop)</button>
          <button type="button" role="tab" class="tab-btn" id="setup-tab-chatgpt" data-panel="setup-panel-chatgpt" aria-selected="false" tabindex="-1">ChatGPT</button>
          <button type="button" role="tab" class="tab-btn" id="setup-tab-cursor" data-panel="setup-panel-cursor" aria-selected="false" tabindex="-1">Cursor</button>
          <button type="button" role="tab" class="tab-btn" id="setup-tab-claudecode" data-panel="setup-panel-claudecode" aria-selected="false" tabindex="-1">Claude Code CLI</button>
          <button type="button" role="tab" class="tab-btn" id="setup-tab-vscode" data-panel="setup-panel-vscode" aria-selected="false" tabindex="-1">VS Code (Copilot)</button>
          <button type="button" role="tab" class="tab-btn" id="setup-tab-agy" data-panel="setup-panel-agy" aria-selected="false" tabindex="-1">Antigravity / JSON-RPC</button>
        </div>

        <div role="tabpanel" id="setup-panel-claude" aria-labelledby="setup-tab-claude">
          <div class="tab-panel-inner">
            <div class="card-head">
              <h3>Claude.ai / Claude Desktop（カスタムコネクタ推奨・MCP Apps UI 対応）</h3>
              <span class="badge badge--green">認証不要 · 対話UI描画対応</span>
            </div>
            <ol>
              <li><a href="${CLAUDE_CONNECTORS_URL}" target="_blank" rel="noopener noreferrer"><strong>Claude のコネクタ設定（claude.ai/settings/connectors）</strong></a>を開き、<code>カスタムコネクタを追加 (Add custom connector)</code> を選択します。</li>
              <li>リモート MCP サーバー URL に <code>${MCP_ENDPOINT}</code> を貼り付けて追加します（OAuth・APIキー設定は不要です）。</li>
              <li>ローカルの <code>claude_desktop_config.json</code> から <code>mcp-remote</code> 経由で接続する場合は以下の JSON も利用できます。</li>
            </ol>
            <div class="cta-action-row">
              <a class="btn-primary-cta" href="${CLAUDE_CONNECTORS_URL}" target="_blank" rel="noopener noreferrer">Claude コネクタ設定を開く ↗</a>
              <button type="button" class="copy-btn" data-copy="${MCP_ENDPOINT}">エンドポイント URL をコピー</button>
              <a class="pill-link" href="${CLAUDE_HELP_URL}" target="_blank" rel="noopener noreferrer">Claude 公式ヘルプを見る ↗</a>
            </div>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>claude_desktop_config.json（任意・mcp-remote 経由）</span>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(CLAUDE_DESKTOP_JSON)}">設定 JSON をコピー</button>
              </div>
              <pre><code>${escapeHtml(CLAUDE_DESKTOP_JSON)}</code></pre>
            </div>
          </div>
        </div>

        <div role="tabpanel" id="setup-panel-chatgpt" aria-labelledby="setup-tab-chatgpt" hidden="until-found">
          <div class="tab-panel-inner">
            <div class="card-head">
              <h3>ChatGPT（Web / Desktop — Apps &amp; Connectors）</h3>
              <span class="badge badge--green">OpenAI Apps SDK 準拠</span>
            </div>
            <ol>
              <li>ChatGPT の <code>Settings → Apps &amp; Connectors → Create</code>（カスタムコネクタ作成）を開きます。</li>
              <li>MCP Server URL に <code>${MCP_ENDPOINT}</code> を入力します。</li>
              <li>認証方式に <code>No Authentication</code>（認証なし）を選択して保存すると、6つの公開ツールと対話型ウィジェットが利用可能になります。</li>
            </ol>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>ChatGPT Custom Connector URL</span>
                <button type="button" class="copy-btn" data-copy="${MCP_ENDPOINT}">URL をコピー</button>
              </div>
              <pre><code>${MCP_ENDPOINT}</code></pre>
            </div>
          </div>
        </div>

        <div role="tabpanel" id="setup-panel-cursor" aria-labelledby="setup-tab-cursor" hidden="until-found">
          <div class="tab-panel-inner">
            <div class="card-head">
              <h3>Cursor IDE（ワンクリック追加 又は <code>.cursor/mcp.json</code>）</h3>
              <span class="badge badge--purple">Streamable HTTP</span>
            </div>
            <div class="cta-action-row">
              <a class="btn-primary-cta" href="https://cursor.com/install-mcp?name=ssw-compass&amp;config=eyJ1cmwiOiJodHRwczovL21jcC5zc3ctY29tcGFzcy5qcC9tY3AifQ==">⚡ Cursor にワンクリック追加</a>
            </div>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>.cursor/mcp.json</span>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(CURSOR_JSON)}">JSON をコピー</button>
              </div>
              <pre><code>${escapeHtml(CURSOR_JSON)}</code></pre>
            </div>
          </div>
        </div>

        <div role="tabpanel" id="setup-panel-claudecode" aria-labelledby="setup-tab-claudecode" hidden="until-found">
          <div class="tab-panel-inner">
            <div class="card-head">
              <h3>Claude Code CLI（1コマンドで即登録）</h3>
              <span class="badge badge--blue">HTTP Transport</span>
            </div>
            <p class="section-sub">ターミナルで以下の1行を実行するだけで SSW Compass が追加されます。</p>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>Terminal</span>
                <button type="button" class="copy-btn" data-copy="${CLAUDE_CODE_CMD}">コマンドをコピー</button>
              </div>
              <pre><code>${CLAUDE_CODE_CMD}</code></pre>
            </div>
          </div>
        </div>

        <div role="tabpanel" id="setup-panel-vscode" aria-labelledby="setup-tab-vscode" hidden="until-found">
          <div class="tab-panel-inner">
            <div class="card-head">
              <h3>VS Code（GitHub Copilot Agent Mode）</h3>
              <span class="badge badge--purple">.vscode/mcp.json</span>
            </div>
            <div class="cta-action-row">
              <a class="btn-primary-cta" href="https://vscode.dev/redirect/mcp/install?name=ssw-compass&amp;config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.ssw-compass.jp%2Fmcp%22%7D">⚡ VS Code にワンクリック追加</a>
            </div>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>.vscode/mcp.json</span>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(VSCODE_JSON)}">JSON をコピー</button>
              </div>
              <pre><code>${escapeHtml(VSCODE_JSON)}</code></pre>
            </div>
          </div>
        </div>

        <div role="tabpanel" id="setup-panel-agy" aria-labelledby="setup-tab-agy" hidden="until-found">
          <div class="tab-panel-inner">
            <div class="card-head">
              <h3>Google Antigravity プラグイン &amp; ステートレス JSON-RPC 疎通確認</h3>
              <span class="badge badge--green">OSS / Developer CLI</span>
            </div>
            <div class="note-box">
              <strong>オープンソース公開中（Apache-2.0）：</strong>ソースリポジトリ（<a href="${REPO_URL}" target="_blank" rel="noopener noreferrer"><code>SUGUKURU-CO-LTD/ssw-compass</code> ↗</a>）は Apache-2.0 ライセンスで一般公開されています。Google Antigravity プラグインのワンコマンド導入、または公開<strong>リモート MCP エンドポイント（<code>${MCP_ENDPOINT}</code>）への直接接続</strong>をご利用ください。
            </div>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>Google Antigravity CLI（公開リポジトリから導入）</span>
                <button type="button" class="copy-btn" data-copy="${AGY_INSTALL_CMD}">コマンドをコピー</button>
              </div>
              <pre><code>${AGY_INSTALL_CMD}</code></pre>
            </div>
            <div class="code-wrap">
              <div class="code-toolbar">
                <span>curl による公開エンドポイント疎通確認（tools/list）</span>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(CURL_SMOKE_CMD)}">curl をコピー</button>
              </div>
              <pre><code>${escapeHtml(CURL_SMOKE_CMD)}</code></pre>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section aria-labelledby="tools">
      <div class="section-head">
        <h2 id="tools">匿名で使える6つの読み取り専用ツール / Six Public Read-Only Tools</h2>
        <p class="section-sub">全ツールが構造化出力（<code>structuredContent</code>）・A2UI v1.0・<code>*.go.jp</code> 一次情報リンク・標準免責を返却（他に定型プロンプト3種・カタログリソース7種を内蔵）</p>
      </div>

      <div class="grid-3">
        <article class="card">
          <div class="card-head">
            <h3><code>classify_procedure</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>現在資格・希望資格・所在地（海外／国内）から申請種別（認定・変更・更新・特定活動［移行準備6月］）と第1〜3表の構成、分野別2号可否（介護→在留資格「介護」移行等）を判定します。</p>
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
          <p>申請区分（認定 <code>coe</code>・変更 <code>change</code>・更新 <code>renewal</code>）・受入機関区分（上場企業 <code>listed_company</code> 等）・全18分野別の必要書類、省略候補、10言語参考様式 URL を整理します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">procedure / receiving_organization_profile</span>
            <span class="badge badge--purple">ui://compass/checklist/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>validate_zairyu_compatibility</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>在留資格・期限・特例期間（入管法§20⑥）・雇用形態（派遣は農業・漁業のみ可）・特定技能2号対象11分野整合・介護訪問系要件を検証し、不法就労リスク警告（H06）を表示します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">intended_industry / employment_type</span>
            <span class="badge badge--purple">ui://compass/validate/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>get_deadline_timeline</code></h3>
            <span class="badge badge--green">readOnly · L1</span>
          </div>
          <p>事由発生から14日以内の随時届出、年1回の定期届出（毎年4月1日〜5月31日・新参考様式第3-6号）、在留期間更新目安（3か月前）、1号通算5年上限を整理します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">eventContext / referenceYearMonth</span>
            <span class="badge badge--purple">ui://compass/timeline/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>list_law_updates</code></h3>
            <span class="badge badge--green">readOnly · L0</span>
          </div>
          <p>令和8年10月1日在留許可手数料改定、協力確認書、介護訪問系解禁、物流倉庫分野の開始、令和8年10月9日様式改定、2027年4月育成就労制度・不法就労助長罪厳罰化を返します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">category / affecting_role</span>
            <span class="badge badge--purple">ui://compass/law-updates/1.0.0.html</span>
          </div>
        </article>

        <article class="card">
          <div class="card-head">
            <h3><code>search_visa</code></h3>
            <span class="badge badge--green">readOnly · L0</span>
          </div>
          <p>出入国在留管理庁（<code>moj.go.jp/isa</code>）や分野所管省庁の一次情報源（信頼度 0.7 以上）から特定技能・関連手続きの要領別冊・Q&amp;Aを検索し、出典 URL を返します。</p>
          <div class="tool-meta">
            <span class="badge badge--blue">category / industry</span>
            <span class="badge badge--purple">ui://compass/search/1.0.0.html</span>
          </div>
        </article>
      </div>
    </section>

    <section aria-labelledby="highlights">
      <div class="section-head">
        <h2 id="highlights">令和8年（2026年）入管庁最新改正の反映状況 / Latest 2026 ISA Updates</h2>
        <p class="section-sub">出入国在留管理庁（<code>moj.go.jp/isa</code>）・厚生労働省・国土交通省一次資料を実疎通検証して収録（最終確認日：2026-12-05）</p>
      </div>
      <div class="grid-2">
        <article class="card">
          <div class="card-head">
            <h3>2026年10月1日 在留許可手数料の大幅改定・オンライン印紙廃止</h3>
            <span class="badge badge--amber">重要・2026-10-01施行</span>
          </div>
          <p>変更・更新許可の手数料が在留期間別区分制へ改定されました（<strong>1年許可：窓口33,000円／オンライン27,000円＋決済手数料330円＝計27,330円</strong>、4月・6月：18,000円／15,000円＋330円）。オンライン申請は収入印紙が廃止され、審査完了メール後にコンビニ決済又は銀行決済で納付します（海外からの認定申請は引き続き無料）。</p>
        </article>
        <article class="card">
          <div class="card-head">
            <h3>2026年10月1日「物流倉庫」受入開始（全18対象分野化）＆10月9日様式改定</h3>
            <span class="badge badge--green">18分野完全対応</span>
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
      <p class="section-sub"><code>classify_procedure</code> と <code>list_visa_documents</code> を組み合わせることで、申請人が用意する書類と上場企業（プライム・スタンダード等）が用意する書類、海外呼寄せ（認定 <code>coe</code>）と国内切替え（変更 <code>change</code>）の差分、および介護固有ルール（1号のみ→介護福祉士取得で在留資格「介護」へ移行・訪問系要件）を即座に整理できます。</p>

      <div class="case-columns">
        <div class="case-box">
          <h3>① 申請人本人が用意・署名する書類</h3>
          <ul>
            <li><strong>規格写真1葉</strong>（縦4cm×横3cm）＋［国内変更時］<strong>旅券・在留カード提示</strong></li>
            <li><strong>健康診断個人票（参考様式第1-3号）＋受診者の申告書（別紙）</strong>［母国語確認・署名］</li>
            <li><strong>介護試験合格証3点（試験ルート）：</strong>①介護技能評価試験 ＋ ②<strong>介護日本語評価試験</strong>（介護固有） ＋ ③JFT-Basic 又は JLPT N4以上（※介護職種の技能実習2号良好修了・介護福祉士養成施設修了・EPA4年満了は全免除。<strong>異分野の実習2号修了者は①②が必須</strong>）</li>
            <li>［国内変更時のみ］<strong>個人住民税の課税・納税証明書＆源泉徴収票写し</strong>＋（該当者）<strong>国保・国民年金納付証明［記号番号・基礎年金番号マスキング必須］</strong></li>
          </ul>
        </div>

        <div class="case-box">
          <h3>② 受入企業（上場企業）が作成・事前手続する書類</h3>
          <ul>
            <li><strong>特定技能雇用契約書（第1-5号）＋雇用条件書・賃金の支払（第1-6号）＋1号支援計画書（第1-17号）</strong>［企業作成→申請人母国語確認＆署名。自社支援なら第1-25号は不要］</li>
            <li><strong>申請前の市区町村手続：</strong>事業所・住居地の市区町村へ<strong>「協力確認書」</strong>を事前提出し、申請書に提出日・提出先を記載</li>
            <li><strong>介護固有（第3表の1）：</strong><strong>介護分野特定技能協議会の構成員証明書</strong>（<strong>初回受入企業も申請前入会・取得必須</strong>）＋分野参考様式<strong>第1-1号</strong>（介護誓約書）＋<strong>第1-2号</strong>（事業所概要書）＋［訪問介護等を行う場合のみ］初任者研修修了・実務1年・JICWELS等の事前<strong>適合確認書</strong></li>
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
        <p class="section-sub">1号・2号の対象区分（2号は11分野、介護は介護福祉士「介護」移行、他6分野は1号のみ）と派遣可否・最新固有要件一覧</p>
      </div>

      <div class="filter-bar">
        <label class="sr-only" for="sector-filter">対象分野を検索 / Filter sectors</label>
        <input type="search" id="sector-filter" class="filter-input" placeholder="分野名・industryキー・省庁・要件で絞り込み（例: 介護, 派遣, 2号, logistics_warehouse）">
        <span id="sector-filter-count" class="section-sub" aria-live="polite">19 / 19 分野を表示中</span>
      </div>

      <div class="table-container">
        <div class="table-scroll" tabindex="0" role="region" aria-labelledby="sectors">
          <table class="sector-matrix">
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

    <section aria-labelledby="ecosystem">
      <div class="section-head">
        <h2 id="ecosystem">スグクル公開 MCP スイート連携ユースケース / Multi-MCP Workflows</h2>
        <p class="section-sub">同社の他の無償公開 MCP サーバーと同じ会話に追加することで、受入企業確認から手続整理までを一気通貫化</p>
      </div>

      <div class="grid-3">
        <article class="card">
          <span class="badge badge--blue">受入企業・登録支援機関</span>
          <div class="usecase-flow">
            <span>🏢 法人番号・インボイス MCP</span>
            <span class="flow-arrow" aria-hidden="true">→</span>
            <span>🧭 SSW Compass</span>
          </div>
          <h3>受入企業の登記実在確認から第2表区分整理まで</h3>
          <p><a href="https://sugu-kuru.co.jp/mcp/houjin" target="_blank" rel="noopener noreferrer">法人番号・インボイス照会 MCP</a> で13桁法人番号・正式商号・本店所在地を突合した上で、SSW Compass の <code>list_visa_documents</code> で第2表の必要書類・省略候補を整理します。</p>
        </article>

        <article class="card">
          <span class="badge badge--green">農業・漁業 派遣事業者</span>
          <div class="usecase-flow">
            <span>🧭 SSW Compass</span>
            <span class="flow-arrow" aria-hidden="true">→</span>
            <span>📊 労働市場分析 MCP</span>
          </div>
          <h3>派遣2分野の適法性確認と最低賃金・マージン率試算</h3>
          <p><code>validate_zairyu_compatibility</code> で農業・漁業派遣の適合性と派遣様式（1-13・1-14・11-2・11-3）を確認し、47都道府県の地域別最低賃金・労働者派遣法第23条第5項マージン率と合わせて点検します。</p>
        </article>

        <article class="card">
          <span class="badge badge--purple">自治体・公共事業参入企業</span>
          <div class="usecase-flow">
            <span>🏛️ JP Bids 入札 MCP</span>
            <span class="flow-arrow" aria-hidden="true">→</span>
            <span>🧭 SSW Compass</span>
          </div>
          <h3>清掃・施設管理・建設等の官公需案件と人材受入計画</h3>
          <p><a href="https://mcp.bid-jp.com" target="_blank" rel="noopener noreferrer">JP Bids 官公需入札 MCP</a> で検索したビルクリーニング・建設・宿泊関連案件に対し、特定技能人材の受入要件・事前認定スケジュールを確認します。</p>
        </article>
      </div>
    </section>

    <section aria-labelledby="directory-status">
      <div class="section-head">
        <h2 id="directory-status">配信・ディレクトリ掲載状況（2026年12月時点） / Distribution &amp; Directory Status</h2>
        <p class="section-sub">各 AI プラットフォーム・レジストリにおける公開ステータスと接続導線</p>
      </div>

      <div class="table-container">
        <table>
          <caption>SSW Compass Japan (v2.2.0) のチャネル別提供状況</caption>
          <thead>
            <tr>
              <th scope="col">配信チャネル</th>
              <th scope="col">現在の状態</th>
              <th scope="col">接続先・補足</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">リモート MCP エンドポイント</th>
              <td><span class="badge badge--green">公開稼働中</span></td>
              <td><code>${MCP_ENDPOINT}</code>（エイリアス: <code>/v1/mcp</code> ／ Streamable HTTP・認証不要・完全無料）</td>
            </tr>
            <tr>
              <th scope="row">Claude（Web / Desktop）</th>
              <td><span class="badge badge--green">カスタムコネクタ即利用可</span></td>
              <td><a href="${CLAUDE_CONNECTORS_URL}" target="_blank" rel="noopener noreferrer">Claude のコネクタ設定</a> から認証不要で即接続・6画面の対話型 MCP Apps UI 対応（公式ディレクトリ提出パッケージ整備済）</td>
            </tr>
            <tr>
              <th scope="row">ChatGPT（Apps &amp; Connectors）</th>
              <td><span class="badge badge--green">カスタムコネクタ対応</span></td>
              <td><code>No Authentication</code> で接続可能 ／ OpenAI マニフェスト（<a href="/.well-known/ai-plugin.json">ai-plugin.json</a>・<a href="/.well-known/openapi.json">openapi.json</a>）公開稼働中</td>
            </tr>
            <tr>
              <th scope="row">Official MCP Registry / Server Card</th>
              <td><span class="badge badge--blue">メタデータ公開中</span></td>
              <td><code>jp.co.sugu-kuru/ssw-compass</code>（<code>v2.2.0</code>）— <a href="/.well-known/mcp.json">/.well-known/mcp.json</a> &amp; <a href="/.well-known/ai-catalog.json">SEP-2127 AI Catalog</a></td>
            </tr>
            <tr>
              <th scope="row">Cursor / VS Code / Claude Code</th>
              <td><span class="badge badge--green">ワンクリック接続対応</span></td>
              <td>本ページ上部のワンクリック追加リンクまたは <code>claude mcp add --transport http</code> で即利用可能</td>
            </tr>
            <tr>
              <th scope="row">GitHub リポジトリ / Antigravity</th>
              <td><span class="badge badge--green">公開中（Apache-2.0）</span></td>
              <td><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer"><code>SUGUKURU-CO-LTD/ssw-compass</code> ↗</a>（Apache-2.0 オープンソース公開中 ／ <code>${AGY_INSTALL_CMD}</code> で即導入可能）</td>
            </tr>
            <tr>
              <th scope="row">AI クローラー向け Markdown 仕様</th>
              <td><span class="badge badge--green">公開稼働中</span></td>
              <td><a href="/llms.txt">/llms.txt</a>（要約） ／ <a href="/llms-full.txt">/llms-full.txt</a>（全18分野・料金表・API完全リファレンス）</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="examples">
      <div class="section-head">
        <h2 id="examples">動作例プロンプト（日・英・尼） / Trilingual Example Prompts</h2>
        <p class="section-sub">そのままコピーして Claude / ChatGPT / Cursor 等で検証できます</p>
      </div>

      <details class="disclosure-item" open>
        <summary>
          <span>1. 申請種別の判定 / Classify the procedure ( <code>classify_procedure</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="disclosure-body">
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
        </div>
      </details>

      <details class="disclosure-item" open>
        <summary>
          <span>2. 必要書類の確認（農業・上場企業介護など） / Check required documents ( <code>list_visa_documents</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="disclosure-body">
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
        </div>
      </details>

      <details class="disclosure-item">
        <summary>
          <span>3. 期限タイムライン / Deadline timeline ( <code>get_deadline_timeline</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="disclosure-body">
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
        </div>
      </details>

      <details class="disclosure-item">
        <summary>
          <span>4. 制度変動フィード / Law updates feed ( <code>list_law_updates</code> )</span>
          <span class="summary-chevron" aria-hidden="true">▼</span>
        </summary>
        <div class="disclosure-body">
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
        </div>
      </details>
    </section>

    <section aria-labelledby="faq">
      <div class="section-head">
        <h2 id="faq">よくある質問 / Frequently Asked Questions (FAQ)</h2>
        <p class="section-sub">実務上の境界・介護2号の扱い・上場企業省略・令和8年10月手数料改定に関する代表的な質問</p>
      </div>
      ${faqHtml}
    </section>

    <section aria-labelledby="boundary">
      <div class="section-head">
        <h2 id="boundary">境界・ディスカバリ仕様 / Scope, Limitations &amp; Discovery Endpoints</h2>
      </div>
      <div class="grid-2">
        <article class="card">
          <h3>法的境界・個人情報保護（ゼロ PII ガード）</h3>
          <p>いずれの回答も公開一次情報に基づく一般的な制度案内のみで、法的助言・行政書士業務・個別審査の合否判定ではありません。個人名・在留カード番号・パスポート番号・マイナンバー・完全な生年月日は入力できません（PII ガードにより自動拒否・非保存）。すべての回答に標準免責事項が付与されます。</p>
          <p lang="en">All responses are general informational guidance grounded in primary government sources, not legal advice or gyoseishoshi services. Personal identifiers (names, residence card numbers, passport numbers, individual numbers, full dates of birth) are rejected automatically. Every response includes the standard disclaimer.</p>
        </article>

        <article class="card">
          <h3>公開メタデータ・プロトコル・LLM エンドポイント</h3>
          <p>ステートレス Streamable HTTP（<code>POST /mcp</code> および <code>POST /v1/mcp</code>）で提供しており、MCP 安定版 <code>2025-11-25</code> と RC <code>2026-07-28</code>（<code>server/discover</code>・SEP-2243 ルーティングヘッダ）のデュアル構成に対応しています。</p>
          <div class="discovery-pill-row">
            <a href="/.well-known/mcp.json">Server Card (/.well-known/mcp.json)</a>
            <a href="/.well-known/ai-catalog.json">AI Catalog</a>
            <a href="/.well-known/openapi.json">OpenAPI 3.1</a>
            <a href="/llms.txt">/llms.txt</a>
            <a href="/llms-full.txt">/llms-full.txt</a>
            <a href="/health">/health</a>
          </div>
        </article>
      </div>
    </section>
  </main>

  <dialog id="ui-lightbox" class="lightbox" closedby="any" aria-labelledby="lightbox-title">
    <div class="lightbox-head">
      <h3 id="lightbox-title">MCP Apps UI プレビュー</h3>
      <button type="button" id="lightbox-close" class="lightbox-close" autofocus>✕ 閉じる / Close</button>
    </div>
    <div class="lightbox-body">
      <img id="lightbox-img" src="/docs/screenshots/01-classifier.png" alt="MCP Apps UI プレビュー" width="1200" height="1090">
    </div>
  </dialog>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <strong>SSW Compass Japan</strong> — 提供：<a href="https://sugu-kuru.co.jp" target="_blank" rel="noopener noreferrer">スグクル株式会社（SUGUKURU CO., LTD.）</a><br>
        <span>〒899-4332 鹿児島県霧島市国分中央1丁目2-32 ポーラビル3階 · 法人番号 9340001026142</span><br>
        <span>データ出典：<a href="https://www.moj.go.jp/isa/" target="_blank" rel="noopener noreferrer">出入国在留管理庁（moj.go.jp/isa）</a>・関係省庁公開一次資料（行政機関非公式・非公認 / Not affiliated with ISA）</span>
      </div>
      <div class="footer-links">
        <a href="https://sugu-kuru.co.jp/mcp" target="_blank" rel="noopener noreferrer">スグクル公開MCP一覧</a> ·
        <a href="https://sugu-kuru.co.jp/mcp/houjin" target="_blank" rel="noopener noreferrer">法人番号・インボイスMCP</a> ·
        <a href="https://mcp.bid-jp.com" target="_blank" rel="noopener noreferrer">JP Bids 入札MCP</a> ·
        <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub</a> ·
        <a href="/llms.txt">/llms.txt</a> ·
        <a href="/privacy">プライバシーポリシー</a> ·
        <a href="/terms">利用規約</a> ·
        <a href="mailto:info@sugu-kuru.co.jp">info@sugu-kuru.co.jp</a>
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
  <link rel="icon" type="image/png" sizes="192x192" href="/.well-known/icon-192.png?v=2">
  <link rel="icon" type="image/png" sizes="512x512" href="/.well-known/icon-512.png?v=2">
  <link rel="apple-touch-icon" sizes="192x192" href="/.well-known/icon-192.png?v=2">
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
      <nav aria-label="ポリシーページ移動">
        <ul class="nav-links">
          <li><a href="/docs">ドキュメント / Docs</a></li>
          <li><a href="/privacy">Privacy Policy</a></li>
          <li><a href="/terms">Terms of Service</a></li>
          <li><a href="/llms.txt">/llms.txt</a></li>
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
      <span>提供：スグクル株式会社（SUGUKURU CO., LTD. / 鹿児島県霧島市）</span>
      <span><a href="/docs">ドキュメントへ戻る</a> · <a href="mailto:info@sugu-kuru.co.jp">info@sugu-kuru.co.jp</a></span>
    </div>
  </footer>
</body>
</html>`;

  return { html, csp };
}
