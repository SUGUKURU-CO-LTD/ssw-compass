import type { UILanguage } from "@ssw/shared-types";

export function pickUiLanguage(
  locale: string | undefined,
  fallback: UILanguage = "en",
): UILanguage {
  if (locale === undefined) return fallback;
  if (locale.startsWith("ja")) return "ja";
  if (locale.startsWith("id")) return "id";
  return "en";
}
