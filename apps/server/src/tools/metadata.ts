import type { SswCompassToolAnnotation } from "@ssw/shared-types";

export type ProtocolToolAnnotations = Pick<
  SswCompassToolAnnotation,
  "title" | "readOnlyHint" | "destructiveHint" | "idempotentHint" | "openWorldHint"
>;

/**
 * 内部の法務・HITLメタデータを公開MCP annotationsから分離する。
 * Keeps internal legal/HITL metadata out of protocol-visible MCP annotations.
 * Memisahkan metadata hukum/HITL internal dari anotasi MCP yang terlihat publik.
 */
export function toProtocolToolAnnotations(
  annotation: SswCompassToolAnnotation,
): ProtocolToolAnnotations {
  return {
    title: annotation.title,
    readOnlyHint: annotation.readOnlyHint,
    destructiveHint: annotation.destructiveHint,
    idempotentHint: annotation.idempotentHint,
    openWorldHint: annotation.openWorldHint,
  };
}

export const SSW_COMPASS_TOOL_ICONS = [
  {
    src: "https://mcp.ssw-compass.jp/.well-known/icon-192.png",
    mimeType: "image/png",
    sizes: ["192x192"],
  },
  {
    src: "https://mcp.ssw-compass.jp/.well-known/icon-512.png",
    mimeType: "image/png",
    sizes: ["512x512"],
  },
] as const;
