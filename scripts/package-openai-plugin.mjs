import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { deflateRawSync } from "node:zlib";

const ROOT = process.cwd();
const BASE_PLUGIN = JSON.parse(readFileSync(resolve(ROOT, "plugin.json"), "utf8"));
const VERSION = BASE_PLUGIN.version ?? "2.2.0";
const OUT_ZIP = resolve(ROOT, "tmp", `ssw-compass-openai-plugin-v${VERSION}.zip`);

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

  // Fixed DOS timestamp (2026-12-05 00:00:00) for reproducible archive builds
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 5;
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

const openAiPluginManifest = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  ...BASE_PLUGIN,
  license: "Apache-2.0",
  mcpServers: "./.mcp.json",
  skills: ["skills/ssw-visa-compass"],
  rules: ["rules/AGENTS.md"],
  extensions: {
    "com.openai": {
      interface: {
        displayName: "SSW Compass Japan — 特定技能ビザ手続コンパス",
        shortDescription:
          "Official-source Japanese SSW (特定技能) visa procedures, document checklists, statutory deadlines, compatibility & law updates across all 18 sectors.",
        category: "Productivity",
        icon: "assets/icon-512.png",
        privacyPolicyUrl: "https://mcp.ssw-compass.jp/privacy",
        termsOfServiceUrl: "https://mcp.ssw-compass.jp/terms",
        documentationUrl: "https://mcp.ssw-compass.jp/docs",
        supportEmail: "info@sugu-kuru.co.jp",
      },
    },
  },
};

const manifestJson = `${JSON.stringify(openAiPluginManifest, null, 2)}\n`;

const entries = [
  { name: "plugin.json", data: manifestJson },
  { name: ".codex-plugin/plugin.json", data: manifestJson },
  { name: ".mcp.json", data: readFileSync(resolve(ROOT, ".mcp.json")) },
  { name: "mcp.json", data: readFileSync(resolve(ROOT, "mcp.json")) },
  {
    name: "skills/ssw-visa-compass/SKILL.md",
    data: readFileSync(resolve(ROOT, "skills/ssw-visa-compass/SKILL.md")),
  },
  { name: "rules/AGENTS.md", data: readFileSync(resolve(ROOT, "rules/AGENTS.md")) },
  { name: "assets/logo.svg", data: readFileSync(resolve(ROOT, "assets/logo.svg")) },
  {
    name: "assets/icon-512.png",
    data: readFileSync(resolve(ROOT, "assets/logo/ssw-compass-icon-512.png")),
  },
  {
    name: "assets/logo/ssw-compass-icon-512.png",
    data: readFileSync(resolve(ROOT, "assets/logo/ssw-compass-icon-512.png")),
  },
  { name: "README.md", data: readFileSync(resolve(ROOT, "README.md")) },
  { name: "README.ja.md", data: readFileSync(resolve(ROOT, "README.ja.md")) },
  { name: "LICENSE", data: readFileSync(resolve(ROOT, "LICENSE")) },
  { name: "NOTICE", data: readFileSync(resolve(ROOT, "NOTICE")) },
];

mkdirSync(dirname(OUT_ZIP), { recursive: true });
const zipBuffer = buildZip(entries);
writeFileSync(OUT_ZIP, zipBuffer);

console.log(
  `Packaged ${entries.length} files into ${OUT_ZIP} (${zipBuffer.length.toLocaleString()} bytes).`,
);
