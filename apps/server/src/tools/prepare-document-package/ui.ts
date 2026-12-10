import { RESOURCE_MIME_TYPE, registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadUiHtml } from "../../ui-assets.js";
import { buildWidgetResourceMeta } from "../widget-csp.js";

const UI_RESOURCE_URI = "ui://compass/package/1.0.0.html";

export function registerPrepareDocumentPackageUiResource(server: McpServer): void {
  registerAppResource(
    server,
    "ssw-package-ui",
    UI_RESOURCE_URI,
    {
      description: "SSW Compass — document package UI (Pro)",
      _meta: buildWidgetResourceMeta(),
    },
    async () => {
      const text = await loadUiHtml("ssw-package");
      return {
        contents: [
          {
            uri: UI_RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text,
            _meta: buildWidgetResourceMeta(),
          },
        ],
      };
    },
  );
}
