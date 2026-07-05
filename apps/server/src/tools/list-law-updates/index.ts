import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  ListLawUpdatesInput,
  ListLawUpdatesOutput,
  type SswCompassToolAnnotation,
} from "@ssw/shared-types";
import { SSW_COMPASS_TOOL_ICONS } from "../metadata.js";
import { listLawUpdatesHandler } from "./handler.js";

const UI_RESOURCE_URI = "ui://compass/law-updates/1.0.0.html";

export const LIST_LAW_UPDATES_ANNOTATION: SswCompassToolAnnotation = {
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: false,
  destructiveHint: false,
  title: "List Japanese visa law updates",
  legalLevel: "L0",
  requiresGyoseishoshiAuth: false,
  hitlControls: ["H07_PII_AUTO_MASKING", "H10_LAW_AUTO_UPDATE"],
  tier: "free",
};

export function registerListLawUpdatesTool(server: McpServer): void {
  registerAppTool(
    server,
    "list_law_updates",
    {
      description:
        "制度変動フィードを返す。入管法改正・手数料改定・様式改正・運用要領変更などの公式情報を提供する。" +
        "Use when the user asks what changed recently, what is pending, or whether SSW fees, forms, reports, or immigration-law duties changed. " +
        "Returns official-source updates such as immigration act changes, fee revisions, form revisions, and operational guidance. " +
        "Do not use for case-specific legal advice. Does not accept personal identifiers.",
      title: LIST_LAW_UPDATES_ANNOTATION.title,
      inputSchema: ListLawUpdatesInput.shape,
      outputSchema: ListLawUpdatesOutput,
      annotations: LIST_LAW_UPDATES_ANNOTATION,
      _meta: {
        icons: SSW_COMPASS_TOOL_ICONS,
        ui: {
          resourceUri: UI_RESOURCE_URI,
        },
        "openai/outputTemplate": UI_RESOURCE_URI,
        "openai/toolInvocation/invoking": "制度変動情報を確認中…",
        "openai/toolInvocation/invoked": "制度変動情報を表示しました",
        "openai/widgetAccessible": true,
        "openai/resultCanProduceWidget": true,
      },
    },
    listLawUpdatesHandler,
  );
}
