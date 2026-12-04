import type { A2uiEmbeddedResource } from "../a2ui/index.js";
import { logger } from "../logger.js";

/**
 * Wraps A2UI EmbeddedResource generation in try/catch so a UI rendering error
 * can never break a tool's text/structuredContent contract.
 */
export function tryBuildA2uiContent(
  toolName: string,
  builder: (output: Record<string, unknown>, lang?: string) => A2uiEmbeddedResource,
  output: Record<string, unknown>,
  lang?: string,
): [A2uiEmbeddedResource] | [] {
  try {
    return [builder(output, lang)];
  } catch (err: unknown) {
    logger.warn(
      {
        tool: toolName,
        event: "a2ui_build_failed",
        err: err instanceof Error ? err.message : String(err),
      },
      "a2ui_build_failed",
    );
    return [];
  }
}
