import { RESOURCE_MIME_TYPE, registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadUiHtml } from "../../ui-assets.js";
import { buildWidgetResourceMeta } from "../widget-csp.js";

const UI_RESOURCE_URI = "ui://compass/law-updates/1.0.0.html";
const LEGACY_UI_RESOURCE_URI = "ui://ssw-law-updates/mcp-app.html";

export function registerListLawUpdatesUiResource(server: McpServer): void {
  for (const [name, uri] of [
    ["ssw-law-updates-ui", UI_RESOURCE_URI],
    ["ssw-law-updates-ui-legacy", LEGACY_UI_RESOURCE_URI],
  ] as const) {
    registerAppResource(
      server,
      name,
      uri,
      {
        description: "SSW Compass — law updates UI",
        _meta: buildWidgetResourceMeta(),
      },
      async () => {
        const text = await loadUiHtml("ssw-law-updates");
        return {
          contents: [
            {
              uri,
              mimeType: RESOURCE_MIME_TYPE,
              text,
              _meta: buildWidgetResourceMeta(),
            },
          ],
        };
      },
    );
  }
}
