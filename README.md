# Japan Visa & SSW Compass (`jp.co.sugu-kuru/ssw-compass`)

> **Official-source-grounded Model Context Protocol (MCP) server for Japanese Specified Skilled Worker (特定技能 / SSW) and related visa procedures — featuring 8 interactive MCP Apps UIs and A2UI v1.0 declarative payloads.**

[![Add to Cursor](https://img.shields.io/badge/Cursor-Add_MCP_Server-111111?logo=cursor&logoColor=white)](https://cursor.com/install-mcp?name=ssw-compass&config=eyJ1cmwiOiJodHRwczovL21jcC5zc3ctY29tcGFzcy5qcC9tY3AifQ==)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_MCP-0098FF?logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect/mcp/install?name=ssw-compass&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.ssw-compass.jp%2Fmcp%22%7D)
[![Official MCP Registry](https://img.shields.io/badge/MCP_Registry-jp.co.sugu--kuru-1F4E79)](https://registry.modelcontextprotocol.io/v0/servers?search=jp.co.sugu-kuru/ssw-compass)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![CI](https://github.com/SUGUKURU-CO-LTD/ssw-compass/actions/workflows/ci.yml/badge.svg)](https://github.com/SUGUKURU-CO-LTD/ssw-compass/actions/workflows/ci.yml)
[![MCP Spec 2025-11-25 / 2026-07-28](https://img.shields.io/badge/MCP-2025--11--25%20%7C%202026--07--28-blue)](https://modelcontextprotocol.io/specification/2025-11-25)

🇯🇵 日本語版 README: [README.ja.md](README.ja.md)  
🔗 Service Pages: [Documentation](https://mcp.ssw-compass.jp/docs) | [Privacy Policy](https://mcp.ssw-compass.jp/privacy) | [Terms of Service](https://mcp.ssw-compass.jp/terms)

<p align="center">
  <img src="assets/logo.svg" alt="SSW Compass Logo" width="128" height="128" />
</p>

## Quick Connect (Zero API Key — Hosted Public Edition)

Connect immediately to **`https://mcp.ssw-compass.jp/mcp`** (6 anonymous read-only tools + 4 workflow prompts + 7 catalog resources + 6 public MCP Apps UIs + A2UI v1.0; listed as `jp.co.sugu-kuru/ssw-compass`):

- **Claude (Claude.ai / Claude Desktop)**:
  - One-click directory listing: [Open in Claude Connectors Directory ↗](https://claude.ai/directory/c10c05fe-6953-4da6-9ccb-b767af164677)
  - Or manually: Open **Settings** → **Connectors** → **Add Custom Connector**, enter `https://mcp.ssw-compass.jp/mcp` (no authentication required for the 6 public tools).
- **ChatGPT (Web & Desktop Apps / Connectors)**:
  1. Open **Settings** → **Apps & Connectors** → **Create** / **Add Custom Connector**.
  2. Enter Server URL: `https://mcp.ssw-compass.jp/mcp` (`auth: none` for public tools).
- **Google Antigravity (AGY)**:
  ```bash
  agy plugin install https://github.com/SUGUKURU-CO-LTD/ssw-compass
  ```
- **Claude Code (1 command)**:
  ```bash
  claude mcp add --transport http ssw-compass https://mcp.ssw-compass.jp/mcp
  ```
- **Cursor (`.cursor/mcp.json` or `~/.cursor/mcp.json`)**:
  ```json
  {
    "mcpServers": {
      "ssw-compass": {
        "type": "streamable-http",
        "url": "https://mcp.ssw-compass.jp/mcp"
      }
    }
  }
  ```
- **VS Code (`.vscode/mcp.json`)**:
  ```json
  {
    "servers": {
      "ssw-compass": {
        "type": "http",
        "url": "https://mcp.ssw-compass.jp/mcp"
      }
    }
  }
  ```

---

## Overview

SSW Compass is a public, anonymous-first MCP App that grounds Japanese Specified Skilled Worker (特定技能 / SSW) and related immigration procedure guidance in primary official sources from Japan's Immigration Services Agency (出入国在留管理庁 / ISA) and partner ministries (`*.go.jp`).

> **Information only — not legal advice (Administrative Scrivener Act §19)**: SSW Compass points the way using primary official publications. It does **not** perform legal representation, prepare or submit official applications on a client's behalf, or accept personal identifiers (residence card numbers, passport numbers, My Number, full names, or full dates of birth).

### Key Capabilities

1. **Procedure Classification (`classify_procedure`)**: Determines Certificate of Eligibility (認定), Change of Status (変更), or Extension of Period of Stay (更新), identifies Table 1 / Table 2 / Table 3 requirements, and checks Technical Intern Training (技能実習) exam exemptions and field-mapping risks.
2. **Omission-Aware Document Checklists (`list_visa_documents`)**: Returns grouped required documents across Table 1, Table 2, Table 3, and industry-specific forms, separating omission candidates, supporting direct vs. `dispatch` (`agriculture` / `fishery` only) arrangements, and surfacing multilingual ISA form links.
3. **Statutory Deadline Timelines (`get_deadline_timeline`)**: Computes 14-day ad-hoc notifications (随時届出), annual periodic notifications (定期届出, Apr 1–May 31), renewal windows (3 months prior to expiry), and the 5-year cumulative SSW(i) cap using `YYYY-MM` only (including multi-case batch summaries).
4. **Zairyu Compatibility & Illegal-Work Guard (`validate_zairyu_compatibility`)**: Flags unauthorized employment risks (H06 `OK` / `WARNING` / `ILLEGAL`), enforces the 2-field dispatch restriction (`agriculture` and `fishery` only), and accounts for the §20-6 special extension period (`特例期間` via `renewal_application_accepted`).
5. **Law & Policy Updates Feed (`list_law_updates`)**: Tracks immigration law, the October 1, 2026 residence fee overhaul, form revisions, and all 18 active SSW fields (including `linen_supply` and `logistics_warehouse`) with effective dates, dataset review dates, and official `*.go.jp` links.
6. **Primary-Source Search (`search_visa`)**: Searches official ISA and ministry guidance (`confidence >= 0.7`) across `ja` / `en` / `id` (with 10-language input normalization and verbatim disclaimers).

---

## Tools (9 Total: 6 Public Read-Only + 3 Pro Gated)

### Public Read-Only Tools (Anonymous, Free — L0/L1)

Anonymous `tools/list` exposes **only** these 6 read-only tools:

| Tool | Purpose | Annotations (`readOnly` / `destructive` / `idempotent` / `openWorld`) | UI Resource (`ui://`) & Antigravity Entrypoints |
|---|---|---|---|
| `search_visa` | Primary-source SSW & visa search | `true` / `false` / `true` / `false` | `ui://compass/search/1.0.0.html` |
| `classify_procedure` | Application type & exemption classifier | `true` / `false` / `true` / `false` | `ui://compass/classify/1.0.0.html` |
| `get_deadline_timeline` | Statutory deadline & 5-year cap timeline | `true` / `false` / `true` / `false` | `ui://compass/timeline/1.0.0.html` (`aux_pane`) |
| `list_visa_documents` | Grouped & omission-aware document checklist | `true` / `false` / `true` / `false` | `ui://compass/checklist/1.0.0.html` (`aux_pane`, `global`) |
| `validate_zairyu_compatibility` | Employment compatibility & H06 alert | `true` / `false` / `true` / `false` | `ui://compass/validate/1.0.0.html` |
| `list_law_updates` | Immigration law, fee & field updates feed | `true` / `false` / `true` / `false` | `ui://compass/law-updates/1.0.0.html` (`aux_pane`) |

### Pro Tier Tools (OAuth Scope + `gyoseishoshi_verified` + HITL Gate — L2, ADR-024)

Pro tools are hidden from anonymous `tools/list` and require authenticated Pro credentials + HITL gates (and `SSW_PRO_ROUTES_ENABLED="true"` when Pro OAuth/billing routes are mounted):

| Tool | Purpose | Scope | Annotations (`readOnly` / `destructive`) | UI Resource (`ui://`) |
|---|---|---|---|---|
| `prepare_document_package` | Idempotent CAS package values + GCS signed URL | `compass:draft` | `false` / `false` | `ui://compass/package/1.0.0.html` |
| `submit_gyoseishoshi_approval` | Gyoseishoshi MRTR approval + 7-year WORM audit | `compass:approve` | `false` / `false` | `ui://compass/approval/1.0.0.html` |
| `get_package_status` | Package status lookup & signed URL re-issuance | `compass:draft` | `true` / `false` | `ui://compass/package/1.0.0.html` |

---

## Prompts (4), Catalog Resources (7), 8 MCP Apps UIs & A2UI v1.0

- **Workflow Prompts (4)**:
  - `ssw_new_staff_intake_check`: Zero-PII 5-step intake workflow for HR, dispatch, and support staff.
  - `ssw_route_and_documents`: End-to-end procedure classification, Table 2 omission check, multilingual forms, and deadlines.
  - `ssw_notification_deadlines`: 14-day ad-hoc vs. periodic notification deadline & official form check.
  - `ssw_work_compatibility_check`: H06 work eligibility, Student/Dependent 28h/week vs. full-time caps, and 2-sector dispatch compatibility check.
- **Catalog Resources (`ssw://catalog/*`)**:
  - `ssw://catalog/source-index`, `ssw://catalog/forms-catalog`, `ssw://catalog/industry-resource-candidates`, `ssw://catalog/manifest`, `ssw://catalog/forms/{industry}`, `ssw://catalog/sources/{industry}`, `ssw://catalog/notifications/{eventContext}`.
- **MCP Apps Interactive UIs (8 Total: 6 Public + 2 Pro)**:
  - Single-file Vite bundles (`<= 512 KB`, SHA-256 CSP, Trusted Types, zero `unsafe-eval`, DOMPurify, SEP-1865 host theming, dual `_meta.ui.resourceUri` + `openai/outputTemplate`) served at `ui://compass/<feature>/1.0.0.html` (with legacy `ui://ssw-*/mcp-app.html` aliases on public UIs).
  - 6 Public UIs: `ssw-search`, `ssw-classify`, `ssw-timeline`, `ssw-checklist`, `ssw-validate`, `ssw-law-updates`.
  - 2 Pro UIs: `ssw-package`, `ssw-approval` (mounted only when `includeProTools === true`).
- **A2UI v1.0 Declarative UI Payloads (`application/a2ui+json`)**:
  - Every tool emits standard [A2UI v1.0](https://a2ui.org/) payloads (`[createSurface, updateComponents, updateDataModel]` targeting the Basic Catalog) as `content[1]` (`type: "resource"`, `mimeType: "application/a2ui+json"`, `uri: "a2ui://ssw-compass/<workflow>/<surfaceId>"`), alongside human-readable text (`content[0]`) and `structuredContent`.

---

## Interoperability with SUGUKURU MCP Suite

Combine SSW Compass with SUGUKURU's companion public MCP servers for end-to-end compliant foreign workforce operations:

- **Company KYB & Invoice Verification — [`@sugukuru/mcp-houjin-bangou`](https://github.com/SUGUKURU-CO-LTD/mcp-houjin-bangou)** (`https://houjin.mcp.sugu-kuru.co.jp/mcp`): Verify prospective SSW receiving organizations (Table 2), corporate numbers (13 digits), head-office addresses, merger lineage, and Qualified Invoice (`T`+13-digit) registration status.
- **Prefecture Wage, Quota & Dispatch Margin Stats — [`ssw-workforce-intel-mcp`](https://github.com/SUGUKURU-CO-LTD/ssw-workforce-intel-mcp)** (`https://japan-foreign-workforce-data-aeqvsod3aq-an.a.run.app/mcp`): Benchmark 47-prefecture FY2026 minimum wages, 19-field / 805,700 SSW quota headroom, and Worker Dispatch Act Art. 23(5) margin rates (for `agriculture` & `fishery` dispatch).
- **Public Procurement — [`jp-bids-mcp`](https://github.com/SUGUKURU-CO-LTD/jp-bids-mcp)** (`https://mcp.bid-jp.com/mcp`): Japan government procurement search & shortlist workspace.

---

## Privacy, Security & Protocol Compliance

- **Zero PII Input & Storage**: Inputs containing residence card numbers, passport numbers, My Number, full names, or full dates of birth are blocked before tool execution (`scrubInputForPII` + Cloud DLP + output sanitizer). Dates of birth are never accepted; timeline calculation accepts `YYYY-MM`, while stay-expiry / law-update date filters (`expiry_date` / `since`) accept `YYYY-MM-DD` only.
- **Dual-Protocol Support**: Default `2025-11-25` with backward-compatible `2026-07-28` RC capabilities (`server/discover`, `Mcp-Method`/`Mcp-Name`, Server Card dual `protocolVersions: ["2025-11-25", "2026-07-28"]`).
- **7-Year WORM Audit Trail**: Pro compliance events are recorded in GCS bucket-locked 7-year WORM storage (`asia-northeast1`, zero cross-border PII transfer).
- **Discovery Endpoints**: `/.well-known/mcp.json`, `/.well-known/mcp-server-card.json`, `/.well-known/ai-catalog.json`, `/.well-known/ai-plugin.json`, `/.well-known/openapi.json`, `/.well-known/openai-apps-challenge`, `/llms.txt`, `/llms-full.txt`, `/ogp.png`, `/docs`, `/privacy`, `/terms`, `/health`.

---

## Local Development

Prerequisites: Node 22 LTS (`>=22`), pnpm 10 (`>=10`).

```bash
# 1. Clone & install
git clone https://github.com/SUGUKURU-CO-LTD/ssw-compass.git
cd ssw-compass && pnpm install

# 2. Build all workspaces (shared-types -> ui-bridge -> 8 UIs -> CSP hashes -> server)
pnpm run build:ws

# 3. Typecheck & test all workspaces
pnpm run typecheck:ws
pnpm run test:ws

# 4. Run submission asset & industry routing checks
pnpm run check:submission
pnpm run check:industry-routing

# 5. Start the MCP server on http://localhost:8080/mcp
pnpm -F @ssw/server dev
```

---

## Legal Disclaimer

- **English**: This service provides general information only and does not constitute legal advice or gyoseishoshi services under Japanese law (Administrative Scrivener Act §19). For individual cases, consult a certified gyoseishoshi or attorney.
- **日本語**: 本サービスは一般的な情報提供のみを目的とし、法律相談・行政書士業務（改正行政書士法第19条）には該当しません。個別の手続きについては行政書士又は弁護士にご相談ください。
- **Bahasa Indonesia**: Layanan ini hanya menyediakan informasi umum dan bukan merupakan nasihat hukum atau layanan gyoseishoshi. Untuk kasus individu, silakan berkonsultasi dengan gyoseishoshi bersertifikat atau pengacara.

## License & Maintainer

- **License**: [Apache-2.0](LICENSE) (see [NOTICE](NOTICE)) © 2026 SUGUKURU CO., LTD. (スグクル株式会社, Kagoshima, Japan)
- **Website**: [https://sugu-kuru.co.jp](https://sugu-kuru.co.jp) | [Service Docs](https://mcp.ssw-compass.jp/docs)
- **Contact**: `info@sugu-kuru.co.jp`
