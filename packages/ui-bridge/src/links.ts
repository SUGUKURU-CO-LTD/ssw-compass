import type { DisplayModeAppLike, HostCapabilitiesLike } from "./host-context.js";

/**
 * 一次情報 (官公庁 *.go.jp) リンクおよび Pro 誘導リンクの許可リスト。
 * Allow-list for primary-source (*.go.jp) links and the external Pro notice page.
 *
 * apps/server/src/safety/url-guard.ts の *.go.jp ルールと整合:
 *   moj.go.jp, isa.go.jp, mhlw.go.jp, maff.go.jp, mlit.go.jp, meti.go.jp,
 *   soumu.go.jp, cao.go.jp, mofa.go.jp, laws.e-gov.go.jp, elaws.e-gov.go.jp,
 *   nta.go.jp などの正規 *.go.jp サブドメインを許可し、裸の go.jp は拒否する。
 */
export const PRIMARY_SOURCE_URL_REGEXP = /^https:\/\/(?:[a-z0-9-]+\.)+go\.jp(?:\/|$)/i;

export const ALLOWED_PRIMARY_URI_REGEXP =
  /^(?:https:\/\/(?:[a-z0-9-]+\.)+go\.jp(?:\/|$)|https:\/\/(?:mcp\.)?ssw-compass\.jp\/pro(?:$|[/?#]))/i;

/**
 * DOMPurify の `ADD_URI_SAFE_ATTR` に渡す非 URI 属性リスト。
 * `ALLOWED_URI_REGEXP` を厳格な `https://*.go.jp/` 限定にすると、DOMPurify 既定の
 * `URI_SAFE_ATTRIBUTES` に含まれない `type="checkbox"` / `type="month"` / `type="button"` /
 * `target="_blank"` / `rel="noopener noreferrer"` / `max="100"` / `tabindex="0"` まで
 * URI 正規表現で検査されて除去されてしまうため、URL を保持しない安全な HTML 属性のみ許可する。
 * (`href`, `src`, `action`, `formaction`, `xlink:href` 等は絶対に含めない。)
 */
export const DOMPURIFY_URI_SAFE_ATTR = [
  "type",
  "rel",
  "target",
  "tabindex",
  "max",
  "min",
  "lang",
  "dir",
  "scope",
] as const;

export const SIGNED_DOWNLOAD_URL_REGEXP = /^https:\/\/storage\.googleapis\.com\/.+/i;

const GO_JP_SUBDOMAIN_HOST_REGEXP = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9-]+)*\.go\.jp$/i;

function parseHttpsUrl(raw: string): URL | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (parsed.port !== "" && parsed.port !== "443") return null;
  return parsed;
}

function isAllowedProUpgradeUrl(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase();
  if (host !== "mcp.ssw-compass.jp" && host !== "ssw-compass.jp") {
    return false;
  }
  return parsed.pathname === "/pro" || parsed.pathname.startsWith("/pro/");
}

/**
 * 一次情報 (*.go.jp) または Pro 案内 URL に一致すれば URL を返し、それ以外は "#" を返す。
 * Returns the URL when it matches a valid https://*.go.jp/ or Pro notice URL; otherwise "#".
 * 注意: GCS 署名 URL (storage.googleapis.com) は本関数では許可せず、明示的な
 * safeSignedDownloadHref() のみで許可する。
 */
export function safePrimaryHref(url: string): string {
  const parsed = parseHttpsUrl(url);
  if (parsed === null) return "#";
  if (GO_JP_SUBDOMAIN_HOST_REGEXP.test(parsed.hostname)) {
    return url;
  }
  if (isAllowedProUpgradeUrl(parsed)) {
    return url;
  }
  return "#";
}

/**
 * Pro パッケージダウンロード用の GCS 署名付き URL のみを許可する明示ヘルパー。
 * Explicit helper allowing only https://storage.googleapis.com/<bucket>/<object> signed URLs.
 */
export function safeSignedDownloadHref(url: string): string {
  const parsed = parseHttpsUrl(url);
  if (parsed === null) return "#";
  if (parsed.hostname.toLowerCase() !== "storage.googleapis.com") return "#";
  if (parsed.pathname.length <= 1) return "#";
  return url;
}

/**
 * 許可外 URL をUI規則 (ui.mdc) に沿って `[external:<host>]` に無害化表示する。
 */
export function formatNeutralizedUrl(url: string): string {
  if (safePrimaryHref(url) !== "#") return url;
  try {
    const host = new URL(url).hostname || "invalid";
    return `[external:${host}]`;
  } catch {
    return "[external:invalid]";
  }
}

export interface OpenLinkAppLike extends DisplayModeAppLike {
  getHostCapabilities?: () => HostCapabilitiesLike;
  openLink?: (params: { url: string }) => Promise<{ isError?: boolean | undefined }>;
}

export interface OpenExternalResult {
  opened: boolean;
  via?: "host-openLink" | "window-open";
  reason?: "blocked_url" | "open_failed";
}

async function openAllowedUrl(
  app: OpenLinkAppLike | undefined,
  safeUrl: string,
): Promise<OpenExternalResult> {
  if (safeUrl === "#") {
    return { opened: false, reason: "blocked_url" };
  }
  const hostSupportsOpenLinks = app?.getHostCapabilities?.()?.openLinks !== undefined;
  if (hostSupportsOpenLinks && typeof app?.openLink === "function") {
    try {
      const res = await app.openLink({ url: safeUrl });
      if (!res?.isError) {
        return { opened: true, via: "host-openLink" };
      }
    } catch {
      // Fall back to window.open below if host openLink rejects.
    }
  }
  if (typeof window !== "undefined" && typeof window.open === "function") {
    try {
      const openedWin = window.open(safeUrl, "_blank", "noopener,noreferrer");
      if (openedWin !== null || typeof openedWin === "undefined") {
        return { opened: true, via: "window-open" };
      }
    } catch {
      return { opened: false, reason: "open_failed" };
    }
  }
  return { opened: false, reason: "open_failed" };
}

/**
 * 一次情報 (*.go.jp) または Pro 案内リンクを安全に開く。
 * Opens an allow-listed primary/Pro URL via app.openLink when supported, with safe fallback.
 */
export async function openExternalGovLink(
  app: OpenLinkAppLike | undefined,
  url: string,
): Promise<OpenExternalResult> {
  return openAllowedUrl(app, safePrimaryHref(url));
}

/**
 * Pro 書類パッケージの GCS 署名 URL を安全に開く。
 * Opens an allow-listed GCS signed download URL via app.openLink when supported, with safe fallback.
 */
export async function openExternalSignedLink(
  app: OpenLinkAppLike | undefined,
  url: string,
): Promise<OpenExternalResult> {
  return openAllowedUrl(app, safeSignedDownloadHref(url));
}

/**
 * DOM 上の外部リンク (`a[href][target="_blank"]` / `a[data-ssw-external]`) に
 * safePrimaryHref + openExternalGovLink を一括バインドする。
 */
export function wireExternalGovLinks(rootEl: ParentNode, app: OpenLinkAppLike | undefined): void {
  const links = rootEl.querySelectorAll<HTMLAnchorElement>(
    'a[target="_blank"], a[data-ssw-external]',
  );
  for (const anchor of Array.from(links)) {
    anchor.addEventListener("click", (event) => {
      const href = anchor.getAttribute("href") ?? "";
      event.preventDefault();
      if (href === "#" || href === "") return;
      void openExternalGovLink(app, href);
    });
  }
}
