import { RESOURCE_MIME_TYPE, registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadUiHtml } from "../../ui-assets.js";
import { buildWidgetResourceMeta } from "../widget-csp.js";

const UI_RESOURCE_URI = "ui://compass/approval/1.0.0.html";

export function registerSubmitGyoseishoshiApprovalUiResource(server: McpServer): void {
  registerAppResource(
    server,
    "ssw-approval-ui",
    UI_RESOURCE_URI,
    {
      description: "SSW Compass — gyoseishoshi approval UI (Pro)",
      _meta: buildWidgetResourceMeta(),
    },
    async () => {
      const text = await loadUiHtml("ssw-approval");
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
