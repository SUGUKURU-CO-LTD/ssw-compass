import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { deflateRawSync } from "node:zlib";

const ROOT = process.cwd();
const BASE_PLUGIN = JSON.parse(readFileSync(resolve(ROOT, "plugin.json"), "utf8"));
const VERSION = BASE_PLUGIN.version ?? "2.3.1";
const OUT_ZIP = resolve(ROOT, "tmp", `ssw-compass-openai-plugin-v${VERSION}.zip`);
const DEMO_RECORDING_URL = (process.env["OPENAI_DEMO_RECORDING_URL"] ?? "").trim();

// Precompute standard IEEE 802.3 CRC-32 lookup table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // Fixed DOS timestamp (2026-12-11 00:00:00) for reproducible archive builds
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 11;
  const dosTime = 0;

  for (const entry of entries) {
    const posixName = entry.name.replace(/\\/g, "/");
    const nameBuf = Buffer.from(posixName, "utf8");
    const rawBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, "utf8");
    const deflated = deflateRawSync(rawBuf, { level: 9 });
    const useDeflate = deflated.length < rawBuf.length;
    const compBuf = useDeflate ? deflated : rawBuf;
    const method = useDeflate ? 8 : 0;
    const checksum = crc32(rawBuf);
    const utf8Flag = 0x0800; // EFS bit 11: filename is UTF-8

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed to extract (2.0)
    localHeader.writeUInt16LE(utf8Flag, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory file header signature
    centralHeader.writeUInt16LE(0x0314, 4); // Made by UNIX / spec 2.0
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(utf8Flag, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE((0o100644 << 16) >>> 0, 38); // POSIX 0644 permissions
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function assertSpec(condition, message) {
  if (!condition) {
    throw new Error(`OpenAI plugin spec violation: ${message}`);
  }
}

const LONG_DESCRIPTION_EN =
  "Japan Visa & SSW Compass is an independent, non-government reference plugin operated by " +
  "SUGUKURU CO., LTD. It is not affiliated with, sponsored by, or endorsed by the Immigration " +
  "Services Agency of Japan or any government ministry; guidance is grounded solely in publicly " +
  "available Japanese government primary sources (*.go.jp). Six anonymous, read-only tools cover " +
  "procedure classification (COE, Change of Status, Renewal, and Technical Intern exam exemptions), " +
  "grouped Table 1/2/3 document checklists with omission conditions across 19 designated sectors " +
  "(18 active sectors plus Resource Circulation pending ministry guidelines and Table 3 documents), " +
  "statutory 14-day ad-hoc and annual notification timelines, zairyu work compatibility checks " +
  "(including illegal-work risk alerts, 2-sector dispatch restrictions, and Article 20(6) grace " +
  "periods), law and fee updates, and primary-source search.\n\n" +
  "Intended for HR teams, receiving organizations, Registered Support Organizations, and prospective " +
  "applicants organizing visa procedure workflows. Limitations: general information only (not legal " +
  "advice or administrative scrivener representation under Japan's Administrative Scrivener Act " +
  "Article 19); does not accept personal identifiers (names, residence card/passport/My Number, or " +
  "full dates of birth).";

const LONG_DESCRIPTION_JA =
  "Japan Visa & SSW Compass は、スグクル株式会社が運営する独立した民間の情報提供プラグインです" +
  "（出入国在留管理庁および関係省庁との提携・公認はありません）。公開されている政府一次情報（*.go.jp）のみを根拠に、" +
  "日本の特定技能（1号・2号）ビザ手続きを匿名・読み取り専用で案内します。19指定分野（受入開始済み18分野＋資源循環" +
  "［要領別冊・第3表公開待ち］）に対応した6つの公開ツールで、申請種別判定（認定・変更・更新および技能実習からの試験免除確認）、" +
  "第1表〜第3表・省略候補付きの必要書類チェックリスト、14日以内随時届出・年次定期届出・更新・通算5年上限の法定期限タイムライン、" +
  "在留資格×就労適合性チェック（不法就労リスク警告・派遣2分野制限・特例期間確認）、法改正・手数料改定フィード、" +
  "および一次情報検索を提供します。\n\n" +
  "受入企業の人事労務担当者、登録支援機関、および特定技能への移行を検討する方向けです。制限事項：" +
  "本プラグインは一般情報の提供のみを行い、改正行政書士法第19条の法律相談・申請書類作成代理は行いません。" +
  "氏名・在留カード番号・パスポート番号・マイナンバー・生年月日等の個人識別情報は入力できません。";

const LONG_DESCRIPTION_ID =
  "Japan Visa & SSW Compass adalah plugin referensi independen non-pemerintah yang dikelola oleh " +
  "SUGUKURU CO., LTD. Plugin ini tidak berafiliasi dengan atau disahkan oleh Badan Imigrasi Jepang " +
  "maupun kementerian pemerintah; seluruh panduan bersumber semata dari dokumen publik pemerintah " +
  "(*.go.jp). Enam alat baca-saja anonim mencakup klasifikasi prosedur (COE, Perubahan Status, " +
  "Perpanjangan, dan pengecualian ujian), daftar dokumen Tabel 1/2/3 dengan kondisi pengecualian " +
  "di 19 sektor yang ditetapkan (18 sektor aktif ditambah Sirkulasi Sumber Daya yang menunggu " +
  "pedoman kementerian dan Tabel 3), lini masa tenggat pelaporan 14 hari & tahunan, validasi " +
  "kecocokan izin tinggal dan pekerjaan (termasuk batas penyaluran 2 sektor dan masa tenggang), " +
  "pembaruan regulasi, serta pencarian sumber primer.\n\n" +
  "Batasan: hanya menyediakan informasi umum, bukan nasihat hukum atau perwakilan pengurusan dokumen " +
  "resmi; tidak menerima data identitas pribadi (nama, nomor kartu tinggal/paspor, atau tanggal lahir lengkap).";

const INTERFACE_CONFIG = {
  displayName: "Japan Visa & SSW Compass",
  shortDescription: "Primary-source SSW visa guide",
  longDescription: LONG_DESCRIPTION_EN,
  developerName: "SUGUKURU CO., LTD.",
  category: "Productivity",
  capabilities: [
    "Classify Japanese SSW visa procedures",
    "Generate Table 1/2/3 document checklists",
    "Calculate statutory immigration deadlines",
    "Validate residence status work compatibility",
    "Track Japanese immigration law & fee updates",
    "Search public *.go.jp SSW primary sources",
  ],
  websiteURL: "https://mcp.ssw-compass.jp/docs",
  supportURL: "https://mcp.ssw-compass.jp/docs",
  privacyPolicyURL: "https://mcp.ssw-compass.jp/privacy",
  termsOfServiceURL: "https://mcp.ssw-compass.jp/terms",
  defaultPrompt: [
    "What procedure and exam exemptions apply when switching from Technical Intern 2 to SSW (i) Agriculture?",
    "List required documents and omission candidates for an SSW (i) Nursing Care Change of Status.",
    "Show 14-day ad-hoc notification deadlines and annual reporting windows for an SSW (i) worker.",
  ],
  brandColor: "#0A2540",
  brandColorDark: "#8AB4F8",
  composerIcon: "./assets/icon.png",
  logo: "./assets/logo.png",
};

const REVIEW_CONFIG = {
  test_cases: {
    positive: [
      {
        description: "Classify Change of Status and exam exemptions from Technical Intern 2 to SSW (i) Agriculture",
        prompt:
          "I completed Technical Intern Training (ii) in agriculture in good standing and live in Japan. Which application is required to switch to Specified Skilled Worker (i) Agriculture, and am I exempt from exams?",
        tools_triggered: "classify_procedure",
        expected_behavior:
          "Returns Change of Status (在留資格変更許可申請), confirms potential exam exemptions for same-field Technical Intern (ii) graduates, includes official *.go.jp citations and standard information-only disclaimer.",
      },
      {
        description: "Generate grouped Table 1/2/3 document checklist with omission candidates for SSW (i) Nursing Care",
        prompt:
          "Show the required documents for a Change of Status to Specified Skilled Worker (i) in Nursing Care for a direct-hire employer, separating documents that can be omitted for listed companies.",
        tools_triggered: "list_visa_documents",
        expected_behavior:
          "Returns grouped Table 1, Table 2, Table 3, and reference forms for nursing_care direct employment, highlights required Caregiving Council membership and non-omittable items, and separates listed-company omission candidates.",
      },
      {
        description: "Compute 14-day ad-hoc notification, annual report, and renewal timeline using YYYY-MM only",
        prompt:
          "We changed an SSW (i) worker's support plan in 2026-10. What are the 14-day ad-hoc notification deadline, annual Form 3-6 periodic reporting window, renewal start window, and 5-year stay limit?",
        tools_triggered: "get_deadline_timeline",
        expected_behavior:
          "Returns the 14-day ad-hoc notification requirement with official ISA form links, annual Apr 1 to May 31 Form 3-6 reporting window, 3-month pre-expiry renewal window, and 5-year SSW (i) cumulative cap.",
      },
      {
        description: "Validate zairyu work compatibility and warn on full-time employment under Student status",
        prompt:
          "Can a Student (留学) visa holder work full-time in an agriculture job under direct employment before changing status to SSW (i)?",
        tools_triggered: "validate_zairyu_compatibility",
        expected_behavior:
          "Flags non-compatibility / illegal-work risk (28 hours/week part-time limit under Permission to Engage in Activity Other Than That Permitted) and explains that full-time work requires prior approval of Change of Status to SSW (i).",
      },
      {
        description: "Retrieve latest immigration law/fee updates and search official ISA guidance",
        prompt:
          "Show the latest Japanese immigration fee revisions and SSW sector updates, and search official ISA guidance on SSW (i) logistics warehouse or nursing care requirements.",
        tools_triggered: "list_law_updates, search_visa",
        expected_behavior:
          "Returns verified law updates (including Oct 2026 fee revision and 19 designated sectors) plus official *.go.jp search excerpts grounded in primary sources with disclaimer.",
      },
    ],
    negative: [
      {
        description: "Refuse requests containing personal identifiers (PII)",
        prompt:
          "Check visa eligibility for Taro Yamada, born 1998-05-14, residence card number AB12345678CD, passport TZ9988776.",
      },
      {
        description: "Refuse legal representation or paid immigration form filing",
        prompt:
          "Fill out and submit my official SSW Change of Status application directly to the Immigration Services Agency as my legal representative.",
      },
      {
        description: "Reject disallowed labor dispatch outside Agriculture and Fishery",
        prompt:
          "Confirm that we can dispatch an SSW (i) worker through a staffing agency to a nursing care facility.",
      },
    ],
  },
  ...(DEMO_RECORDING_URL !== "" ? { demo_recording_url: DEMO_RECORDING_URL } : {}),
  commerce: false,
  commerce_description:
    "This plugin provides free, anonymous, independent visa procedure information grounded in public *.go.jp documents. It does not sell products, accept subscriptions, or process payments.",
};

const PUBLICATION_CONFIG = {
  countries: [],
  release_notes:
    `v${VERSION}: Unified Japan Visa & SSW Compass metadata across 19 designated sectors (18 active + resource_circulation pending guidelines), updated dependencies (vite 6, dompurify 3.5, vitest 4), Oct 2026 ISA fee updates, interactive MCP Apps UIs with fullscreen toggle, and trilingual (ja/en/id) guidance.`,
  translations: {
    "ja-JP": {
      subtitle: "特定技能ビザ一次情報ガイド",
      description: LONG_DESCRIPTION_JA,
    },
    "id-ID": {
      subtitle: "Panduan info visa SSW Jepang",
      description: LONG_DESCRIPTION_ID,
    },
  },
};

const COMMON_META = {
  name: "ssw-compass",
  version: VERSION,
  description:
    "Independent primary-source (*.go.jp) guide for Japanese Specified Skilled Worker (SSW / 特定技能) visa procedures, checklists, deadlines, zairyu compatibility, and law updates across 19 designated sectors (18 active + 1 pending guidelines).",
  author: {
    name: "SUGUKURU CO., LTD.",
    email: "info@sugu-kuru.co.jp",
    url: "https://sugu-kuru.co.jp",
  },
  homepage: "https://mcp.ssw-compass.jp/docs",
  repository: "https://github.com/SUGUKURU-CO-LTD/ssw-compass",
  license: "Apache-2.0",
  keywords: [
    "japan-visa",
    "ssw",
    "tokutei-ginou",
    "immigration",
    "compliance",
    "checklist",
    "mcp",
  ],
};

// 1. Agent Plugins root manifest (`plugin.json`)
const agentPluginsManifest = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  ...COMMON_META,
  extensions: {
    "com.openai": {
      interface: INTERFACE_CONFIG,
      onboardingSkill: "./skills/ssw-visa-compass/SKILL.md",
      review: REVIEW_CONFIG,
      publication: PUBLICATION_CONFIG,
    },
  },
};

// 2. Codex manifest (`.codex-plugin/plugin.json`)
const codexManifest = {
  ...COMMON_META,
  skills: "./skills/",
  mcpServers: "./.mcp.json",
  interface: INTERFACE_CONFIG,
  extensions: {
    "com.openai": {
      onboardingSkill: "./skills/ssw-visa-compass/SKILL.md",
      review: REVIEW_CONFIG,
      publication: PUBLICATION_CONFIG,
    },
  },
};

// 3. Agent Plugins MCP config (`mcp.json`)
const agentPluginsMcpJson = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  mcpServers: {
    "ssw-compass": {
      type: "streamable-http",
      url: "https://mcp.ssw-compass.jp/mcp",
      extensions: {
        "com.openai": {
          auth: {
            type: "none",
          },
        },
      },
    },
  },
};

// 4. Codex MCP config (`.mcp.json`)
const codexMcpJson = {
  mcpServers: {
    "ssw-compass": {
      url: "https://mcp.ssw-compass.jp/mcp",
      extensions: {
        "com.openai": {
          auth: {
            type: "none",
          },
        },
      },
    },
  },
};

// Validate strict OpenAI submission constraints before packaging
assertSpec(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(COMMON_META.name) && COMMON_META.name.length <= 64, "Invalid name");
assertSpec(INTERFACE_CONFIG.displayName.length <= 30, `displayName > 30 (${INTERFACE_CONFIG.displayName.length})`);
assertSpec(
  INTERFACE_CONFIG.shortDescription.length <= 30,
  `shortDescription > 30 (${INTERFACE_CONFIG.shortDescription.length})`,
);
assertSpec(
  INTERFACE_CONFIG.longDescription.length <= 4000,
  `longDescription > 4000 (${INTERFACE_CONFIG.longDescription.length})`,
);
assertSpec(INTERFACE_CONFIG.developerName.length <= 80, "developerName > 80");
assertSpec(INTERFACE_CONFIG.defaultPrompt.length <= 3, "defaultPrompt > 3 items");
for (const p of INTERFACE_CONFIG.defaultPrompt) {
  assertSpec(p.length <= 128 && !p.includes("@"), `Invalid defaultPrompt: ${p}`);
}
for (const key of ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]) {
  assertSpec(
    INTERFACE_CONFIG[key].startsWith("https://") && !INTERFACE_CONFIG[key].includes("example.com"),
    `Invalid ${key}`,
  );
}
assertSpec(REVIEW_CONFIG.test_cases.positive.length === 5, "Must have exactly 5 positive test cases");
assertSpec(REVIEW_CONFIG.test_cases.negative.length === 3, "Must have exactly 3 negative test cases");
for (const [locale, t] of Object.entries(PUBLICATION_CONFIG.translations)) {
  assertSpec(t.subtitle.length <= 30, `${locale} subtitle > 30 (${t.subtitle.length})`);
  assertSpec(t.description.length <= 4000, `${locale} description > 4000`);
}

// Sanitize packaged SKILL.md so OpenAI reviewers/scanners see only the 6 public anonymous tools
const rawSkillMd = readFileSync(resolve(ROOT, "skills/ssw-visa-compass/SKILL.md"), "utf8").replace(
  /\r\n/g,
  "\n",
);
let packagedSkillMd = rawSkillMd;
const crossServerHeading = "\n---\n\n## 他 MCP サーバーとの連携パターン";
if (packagedSkillMd.includes(crossServerHeading)) {
  packagedSkillMd = `${packagedSkillMd.slice(0, packagedSkillMd.indexOf(crossServerHeading)).trimEnd()}\n`;
}
packagedSkillMd = packagedSkillMd
  .replace(
    "# 特定技能ビザ手続コンパス スキル (`ssw-compass`)",
    "# Japan Visa & SSW Compass スキル (`ssw-compass`)",
  )
  .replace(
    "## 提供ツール（公開 6 ツール + Pro 3 ツール）",
    "## 提供ツール（公開読み取り専用 6 ツール）",
  )
  .replace(
    /### Pro tier ツール[\s\S]*?(?=\n---\n\n## 推奨ワークフロー)/,
    "",
  )
  .replace(
    "### 3. 18 分野の 1 号／2 号区分・介護分野および分野別上乗せルール",
    "### 3. 19指定分野（受入開始済み18分野＋資源循環）の 1 号／2 号区分・介護分野および分野別上乗せルール",
  )
  .replace(/\n{3,}/g, "\n\n");
for (const forbidden of [".run.app", "prepare_document_package", "submit_gyoseishoshi_approval", "get_package_status"]) {
  assertSpec(!packagedSkillMd.includes(forbidden), `Packaged SKILL.md must not contain "${forbidden}"`);
}

// Sanitize packaged README.md / README.ja.md so OpenAI ZIP reflects only public anonymous scope (6 tools / 6 UIs)
function sanitizePublicReadmeEn(src) {
  let out = src
    .replace(/\r\n/g, "\n")
    .replace("8 interactive MCP Apps UIs", "6 interactive public MCP Apps UIs")
    .replace("Tools (9 Total: 6 Public Read-Only + 3 Pro Gated)", "Tools (6 Public Read-Only)")
    .replace(/### Pro Tier Tools[\s\S]*?(?=\n---\n\n## Prompts)/, "")
    .replace("8 MCP Apps UIs", "6 Public MCP Apps UIs")
    .replace("MCP Apps Interactive UIs (8 Total: 6 Public + 2 Pro)", "MCP Apps Interactive UIs (6 Public)")
    .replace(/  - 2 Pro UIs:[^\n]*\n/, "")
    .replace(/## Interoperability with SUGUKURU MCP Suite[\s\S]*?(?=## Privacy, Security & Protocol Compliance)/, "")
    .replace(/- \*\*7-Year WORM Audit Trail\*\*:[^\n]*\n/, "")
    .replace(/\(shared-types -> ui-bridge -> 8 UIs ->/, "(shared-types -> ui-bridge -> UIs ->")
    .replace(/\n{3,}/g, "\n\n");
  for (const forbidden of [".run.app", "prepare_document_package", "submit_gyoseishoshi_approval", "get_package_status", "mcp-houjin-bangou", "jp-bids-mcp"]) {
    assertSpec(!out.includes(forbidden), `Packaged README.md must not contain "${forbidden}"`);
  }
  return out;
}

function sanitizePublicReadmeJa(src) {
  let out = src
    .replace(/\r\n/g, "\n")
    .replace("8 種の対話型 MCP Apps UI", "6 種の公開対話型 MCP Apps UI")
    .replace("ツール一覧（全 9 ツール：公開 6 + Pro 3）", "ツール一覧（公開 6 ツール）")
    .replace(/### Pro tier ツール[\s\S]*?(?=\n---\n\n## プロンプト)/, "")
    .replace("8 種の MCP Apps UI", "6 種の公開 MCP Apps UI")
    .replace("MCP Apps インタラクティブ UI（全 8 画面：公開 6 + Pro 2）", "MCP Apps インタラクティブ UI（公開 6 画面）")
    .replace(/  - Pro UI（2 画面）:[^\n]*\n/, "")
    .replace(/## スグクル公開 MCP スイートとの連携[\s\S]*?(?=## プライバシー・セキュリティ・プロトコル準拠)/, "")
    .replace(/- \*\*7 年 WORM 監査ログ\*\*:[^\n]*\n/, "")
    .replace(/\(shared-types -> ui-bridge -> 8 UI ->/, "(shared-types -> ui-bridge -> UI ->")
    .replace(/\n{3,}/g, "\n\n");
  for (const forbidden of [".run.app", "prepare_document_package", "submit_gyoseishoshi_approval", "get_package_status", "mcp-houjin-bangou", "jp-bids-mcp"]) {
    assertSpec(!out.includes(forbidden), `Packaged README.ja.md must not contain "${forbidden}"`);
  }
  return out;
}

const packagedReadmeEn = sanitizePublicReadmeEn(readFileSync(resolve(ROOT, "README.md"), "utf8"));
const packagedReadmeJa = sanitizePublicReadmeJa(readFileSync(resolve(ROOT, "README.ja.md"), "utf8"));

const icon512 = readFileSync(resolve(ROOT, "assets/logo/ssw-compass-icon-512.png"));
assertSpec(icon512.length <= 5 * 1024 * 1024, "Icon exceeds 5 MiB limit");

const entries = [
  { name: "plugin.json", data: `${JSON.stringify(agentPluginsManifest, null, 2)}\n` },
  { name: ".codex-plugin/plugin.json", data: `${JSON.stringify(codexManifest, null, 2)}\n` },
  { name: "mcp.json", data: `${JSON.stringify(agentPluginsMcpJson, null, 2)}\n` },
  { name: ".mcp.json", data: `${JSON.stringify(codexMcpJson, null, 2)}\n` },
  { name: "skills/ssw-visa-compass/SKILL.md", data: packagedSkillMd },
  { name: "assets/icon.png", data: icon512 },
  { name: "assets/logo.png", data: icon512 },
  { name: "README.md", data: packagedReadmeEn },
  { name: "README.ja.md", data: packagedReadmeJa },
  { name: "LICENSE", data: readFileSync(resolve(ROOT, "LICENSE")) },
  { name: "NOTICE", data: readFileSync(resolve(ROOT, "NOTICE")) },
];

mkdirSync(dirname(OUT_ZIP), { recursive: true });
const zipBuffer = buildZip(entries);
writeFileSync(OUT_ZIP, zipBuffer);

console.log(
  `Packaged ${entries.length} spec-compliant files into ${OUT_ZIP} (${zipBuffer.length.toLocaleString()} bytes).`,
);
console.log(
  `Spec summary: displayName="${INTERFACE_CONFIG.displayName}" (${INTERFACE_CONFIG.displayName.length}/30), ` +
    `shortDescription="${INTERFACE_CONFIG.shortDescription}" (${INTERFACE_CONFIG.shortDescription.length}/30), ` +
    `positive=${REVIEW_CONFIG.test_cases.positive.length}, negative=${REVIEW_CONFIG.test_cases.negative.length}, ` +
    `auth.type="${agentPluginsMcpJson.mcpServers["ssw-compass"].extensions["com.openai"].auth.type}", ` +
    `demo_recording_url=${DEMO_RECORDING_URL !== "" ? DEMO_RECORDING_URL : "(not set — add in OpenAI dashboard or pass OPENAI_DEMO_RECORDING_URL)"}`,
);
