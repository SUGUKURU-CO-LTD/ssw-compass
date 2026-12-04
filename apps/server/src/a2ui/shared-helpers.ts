import { DISCLAIMER_BY_LANG, SUPPORTED_LANGUAGES, type SupportedLanguage } from "@ssw/shared-types";
import {
  A2UI_BASIC_CATALOG_ID,
  A2UI_VERSION,
  type A2uiComponent,
  type A2uiMessage,
} from "./types.js";
import { FORBIDDEN_INTERNAL_ID_TOKENS } from "./validator.js";

export type UiLang = "ja" | "en" | "id";

export interface LocalizedTriplet {
  ja: string;
  en: string;
  id: string;
}

export const PRO_UPGRADE_URL = "https://mcp.ssw-compass.jp/pro" as const;
export const ISA_PORTAL_URL = "https://www.moj.go.jp/isa/" as const;

const GO_JP_HOST_RE = /^[\w-]+\.(?:[\w-]+\.)*go\.jp$/i;
const FORBIDDEN_TOKEN_RE = new RegExp(
  FORBIDDEN_INTERNAL_ID_TOKENS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
  "gi",
);

/**
 * Normalize an arbitrary language string to one of the three full-UI languages (`ja` / `en` / `id`).
 * Defaults to `"ja"` when omitted; falls back to `"en"` for the other 7 supported languages.
 */
export function resolveUiLang(lang?: string): UiLang {
  if (lang === undefined || lang === "" || lang === "ja") {
    return "ja";
  }
  if (lang === "id") {
    return "id";
  }
  return "en";
}

/**
 * Pick localized text from a `LocalizedTriplet`.
 */
export function t(triplet: LocalizedTriplet, lang: UiLang): string {
  return triplet[lang];
}

/**
 * Resolve disclaimer text from tool output, falling back to `DISCLAIMER_BY_LANG`.
 */
export function resolveDisclaimer(output: Record<string, unknown>, lang?: string): string {
  const raw = output["disclaimer"];
  if (typeof raw === "string" && raw.trim() !== "") {
    return sanitizeDisplayText(raw.trim());
  }
  if (typeof lang === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(lang)) {
    return DISCLAIMER_BY_LANG[lang as SupportedLanguage];
  }
  return DISCLAIMER_BY_LANG[resolveUiLang(lang)];
}

/**
 * Allow `openUrl` actions ONLY for `https://*.go.jp/` primary URLs or `https://mcp.ssw-compass.jp/pro`.
 */
export function isAllowedA2uiOpenUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string") {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (trimmed === PRO_UPGRADE_URL) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username !== "" || parsed.password !== "") {
      return false;
    }
    return GO_JP_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Strip any accidental occurrences of the 17 forbidden internal-ID tokens from untrusted display strings.
 */
export function sanitizeDisplayText(value: string): string {
  if (FORBIDDEN_TOKEN_RE.test(value)) {
    FORBIDDEN_TOKEN_RE.lastIndex = 0;
    return value.replace(FORBIDDEN_TOKEN_RE, "[redacted]");
  }
  return value;
}

export function nonEmptyOrNull(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") {
    return sanitizeDisplayText(value.trim());
  }
  return null;
}

export function nonEmptyOrFallback(value: unknown, fallback: string): string {
  return nonEmptyOrNull(value) ?? fallback;
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function pickLocalizedField(
  raw: unknown,
  lang: UiLang,
  fallback: string,
): string {
  if (typeof raw === "string") {
    return nonEmptyOrFallback(raw, fallback);
  }
  const rec = asRecord(raw);
  if (rec === null) {
    return fallback;
  }
  return (
    nonEmptyOrNull(rec[lang]) ??
    nonEmptyOrNull(rec["en"]) ??
    nonEmptyOrNull(rec["ja"]) ??
    nonEmptyOrNull(rec["id"]) ??
    fallback
  );
}

/**
 * Append the mandatory, non-collapsible `disclaimer_card` bound to `/meta/disclaimer`.
 */
export function appendDisclaimerCard(
  mainChildren: string[],
  components: A2uiComponent[],
): void {
  mainChildren.push("footer_divider", "disclaimer_card");
  components.push(
    {
      id: "footer_divider",
      component: "Divider",
      axis: "horizontal",
    },
    {
      id: "disclaimer_card",
      component: "Card",
      child: "disclaimer_row",
    },
    {
      id: "disclaimer_row",
      component: "Row",
      align: "start",
      children: ["disclaimer_icon", "disclaimer_text"],
    },
    {
      id: "disclaimer_icon",
      component: "Icon",
      name: "info",
    },
    {
      id: "disclaimer_text",
      component: "Text",
      text: { "@path": "/meta/disclaimer" },
      variant: "caption",
      weight: 1,
    },
  );
}

export interface VerifiedLink {
  label: string;
  url: string;
}

/**
 * Append verified `openUrl` buttons (strictly `https://*.go.jp/` or `https://mcp.ssw-compass.jp/pro`)
 * into a dedicated links column.
 */
export function appendVerifiedOpenUrlSection(params: {
  mainChildren: string[];
  components: A2uiComponent[];
  links: VerifiedLink[];
  sectionTitle: string;
  idPrefix: string;
}): void {
  const validLinks = params.links
    .filter((item) => isAllowedA2uiOpenUrl(item.url))
    .slice(0, 5);
  if (validLinks.length === 0) {
    return;
  }
  const colId = `${params.idPrefix}_links_column`;
  const titleId = `${params.idPrefix}_links_title`;
  const childrenIds: string[] = [titleId];

  params.components.push({
    id: titleId,
    component: "Text",
    text: params.sectionTitle,
    variant: "caption",
  });

  validLinks.forEach((link, idx) => {
    const btnId = `${params.idPrefix}_link_btn_${idx}`;
    const textId = `${params.idPrefix}_link_text_${idx}`;
    childrenIds.push(btnId);
    params.components.push(
      {
        id: btnId,
        component: "Button",
        child: textId,
        variant: "borderless",
        action: {
          functionCall: {
            "@call": "openUrl",
            args: {
              url: link.url,
            },
          },
        },
      },
      {
        id: textId,
        component: "Text",
        text: link.label,
      },
    );
  });

  params.components.push({
    id: colId,
    component: "Column",
    children: childrenIds,
  });
  params.mainChildren.push(colId);
}

/**
 * Build the canonical 3-message A2UI v1.0 sequence `[createSurface, updateComponents, updateDataModel]`.
 */
export function buildSurfaceMessages(
  surfaceId: string,
  components: A2uiComponent[],
  dataModel: Record<string, unknown>,
): A2uiMessage[] {
  return [
    {
      version: A2UI_VERSION,
      createSurface: {
        surfaceId,
        catalogId: A2UI_BASIC_CATALOG_ID,
      },
    },
    {
      version: A2UI_VERSION,
      updateComponents: {
        surfaceId,
        components,
      },
    },
    {
      version: A2UI_VERSION,
      updateDataModel: {
        surfaceId,
        path: "/",
        value: dataModel,
      },
    },
  ];
}
