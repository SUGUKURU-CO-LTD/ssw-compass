import { randomUUID } from "node:crypto";

export const A2UI_VERSION = "1.0" as const;
export const A2UI_BASIC_CATALOG_ID =
  "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json" as const;
export const A2UI_MIME_TYPE = "application/a2ui+json" as const;

export const STANDARD_BASIC_COMPONENTS = [
  "Text",
  "Image",
  "Icon",
  "Video",
  "AudioPlayer",
  "Row",
  "Column",
  "List",
  "Card",
  "Tabs",
  "Modal",
  "Divider",
  "Button",
  "TextField",
  "CheckBox",
  "ChoicePicker",
  "Slider",
  "DateTimeInput",
] as const;

export type StandardBasicComponentType = (typeof STANDARD_BASIC_COMPONENTS)[number];

export const BASIC_ICON_NAMES = [
  "accountCircle",
  "add",
  "arrowBack",
  "arrowForward",
  "attachFile",
  "calendarToday",
  "call",
  "camera",
  "check",
  "close",
  "delete",
  "download",
  "edit",
  "event",
  "error",
  "fastForward",
  "favorite",
  "favoriteOff",
  "folder",
  "help",
  "home",
  "info",
  "locationOn",
  "lock",
  "lockOpen",
  "mail",
  "menu",
  "moreVert",
  "moreHoriz",
  "notificationsOff",
  "notifications",
  "pause",
  "payment",
  "person",
  "phone",
  "photo",
  "play",
  "print",
  "refresh",
  "rewind",
  "search",
  "send",
  "settings",
  "share",
  "shoppingCart",
  "skipNext",
  "skipPrevious",
  "star",
  "starHalf",
  "starOff",
  "stop",
  "upload",
  "visibility",
  "visibilityOff",
  "volumeDown",
  "volumeMute",
  "volumeOff",
  "volumeUp",
  "warning",
] as const;

export type BasicIconName = (typeof BASIC_ICON_NAMES)[number];

export const A2UI_WORKFLOW_SLUGS = [
  "search",
  "classify",
  "timeline",
  "checklist",
  "validate",
  "law-updates",
  "package",
  "approval",
] as const;

export type A2uiWorkflowSlug = (typeof A2UI_WORKFLOW_SLUGS)[number];

export type ComponentId = string;

export interface DataBinding {
  "@path": string;
}

export interface FunctionCallBase {
  catalogId?: string | undefined;
}

export interface IndexSystemFunction extends FunctionCallBase {
  "@call": "@index";
  args?:
    | {
        offset?: DynamicNumber | undefined;
      }
    | undefined;
}

export interface RequiredFunctionCall extends FunctionCallBase {
  "@call": "required";
  args: {
    value: unknown;
  };
}

export interface RegexFunctionCall extends FunctionCallBase {
  "@call": "regex";
  args: {
    value: DynamicString;
    pattern: string;
  };
}

export interface LengthFunctionCall extends FunctionCallBase {
  "@call": "length";
  args: {
    value: DynamicString;
    min?: number | undefined;
    max?: number | undefined;
  };
}

export interface NumericFunctionCall extends FunctionCallBase {
  "@call": "numeric";
  args: {
    value: DynamicNumber;
    min?: number | undefined;
    max?: number | undefined;
  };
}

export interface EmailFunctionCall extends FunctionCallBase {
  "@call": "email";
  args: {
    value: DynamicString;
  };
}

export interface FormatStringFunctionCall extends FunctionCallBase {
  "@call": "formatString";
  args: {
    value: DynamicString;
  };
}

export interface FormatNumberFunctionCall extends FunctionCallBase {
  "@call": "formatNumber";
  args: {
    value: DynamicNumber;
    decimals?: DynamicNumber | undefined;
    grouping?: DynamicBoolean | undefined;
  };
}

export interface FormatCurrencyFunctionCall extends FunctionCallBase {
  "@call": "formatCurrency";
  args: {
    value: DynamicNumber;
    currency: DynamicString;
    decimals?: DynamicNumber | undefined;
    grouping?: DynamicBoolean | undefined;
  };
}

export interface FormatDateFunctionCall extends FunctionCallBase {
  "@call": "formatDate";
  args: {
    value: DynamicValue;
    format: DynamicString;
  };
}

export interface PluralizeFunctionCall extends FunctionCallBase {
  "@call": "pluralize";
  args: {
    value: DynamicNumber;
    zero?: DynamicString | undefined;
    one?: DynamicString | undefined;
    two?: DynamicString | undefined;
    few?: DynamicString | undefined;
    many?: DynamicString | undefined;
    other: DynamicString;
  };
}

export interface OpenUrlFunctionCall extends FunctionCallBase {
  "@call": "openUrl";
  args: {
    url: DynamicString;
  };
}

export interface AndFunctionCall extends FunctionCallBase {
  "@call": "and";
  args: {
    values: DynamicBoolean[];
  };
}

export interface OrFunctionCall extends FunctionCallBase {
  "@call": "or";
  args: {
    values: DynamicBoolean[];
  };
}

export interface NotFunctionCall extends FunctionCallBase {
  "@call": "not";
  args: {
    value: DynamicBoolean;
  };
}

export type FunctionCall =
  | IndexSystemFunction
  | RequiredFunctionCall
  | RegexFunctionCall
  | LengthFunctionCall
  | NumericFunctionCall
  | EmailFunctionCall
  | FormatStringFunctionCall
  | FormatNumberFunctionCall
  | FormatCurrencyFunctionCall
  | FormatDateFunctionCall
  | PluralizeFunctionCall
  | OpenUrlFunctionCall
  | AndFunctionCall
  | OrFunctionCall
  | NotFunctionCall;

export type DynamicString = string | DataBinding | FunctionCall;
export type DynamicNumber = number | DataBinding | FunctionCall;
export type DynamicBoolean = boolean | DataBinding | FunctionCall;
export type DynamicStringList = string[] | DataBinding | FunctionCall;
export type DynamicValue =
  | string
  | number
  | boolean
  | unknown[]
  | Record<string, unknown>
  | DataBinding
  | FunctionCall;

export interface CheckRule {
  condition: DataBinding | FunctionCall;
  message?: string | undefined;
}

export interface EventAction {
  event: {
    name: string;
    userMessage?: DynamicString | undefined;
    context?: Record<string, DynamicValue> | undefined;
  };
}

export interface FunctionCallAction {
  functionCall: FunctionCall;
}

export type Action = EventAction | FunctionCallAction;

export interface ChildListTemplate {
  componentId: ComponentId;
  path: string;
}

export type ChildList = ComponentId[] | ChildListTemplate;

export interface AccessibilityAttributes {
  label?: DynamicString | undefined;
  description?: DynamicString | undefined;
  live?: "off" | "polite" | "assertive" | undefined;
  hidden?: DynamicBoolean | undefined;
}

export interface ComponentMetadata {
  extensions?: Record<string, unknown> | undefined;
}

export interface ComponentCommon {
  id: ComponentId;
  "@catalogId"?: string | undefined;
  "@accessibility"?: AccessibilityAttributes | undefined;
  "@metadata"?: ComponentMetadata | undefined;
  weight?: number | undefined;
}

export interface TextComponent extends ComponentCommon {
  component: "Text";
  text: DynamicString;
  variant?: "caption" | "body" | undefined;
}

export interface ImageComponent extends ComponentCommon {
  component: "Image";
  url: DynamicString;
  description?: DynamicString | undefined;
  fit?: "contain" | "cover" | "fill" | "none" | "scaleDown" | undefined;
  variant?:
    | "icon"
    | "avatar"
    | "smallFeature"
    | "mediumFeature"
    | "largeFeature"
    | "header"
    | undefined;
}

export interface IconComponent extends ComponentCommon {
  component: "Icon";
  name: BasicIconName | { svgPath: DynamicString } | DataBinding;
}

export interface VideoComponent extends ComponentCommon {
  component: "Video";
  url: DynamicString;
  posterUrl?: DynamicString | undefined;
}

export interface AudioPlayerComponent extends ComponentCommon {
  component: "AudioPlayer";
  url: DynamicString;
  description?: DynamicString | undefined;
}

export interface RowComponent extends ComponentCommon {
  component: "Row";
  children: ChildList;
  justify?:
    | "center"
    | "end"
    | "spaceAround"
    | "spaceBetween"
    | "spaceEvenly"
    | "start"
    | "stretch"
    | undefined;
  align?: "start" | "center" | "end" | "stretch" | undefined;
}

export interface ColumnComponent extends ComponentCommon {
  component: "Column";
  children: ChildList;
  justify?:
    | "start"
    | "center"
    | "end"
    | "spaceBetween"
    | "spaceAround"
    | "spaceEvenly"
    | "stretch"
    | undefined;
  align?: "center" | "end" | "start" | "stretch" | undefined;
}

export interface ListComponent extends ComponentCommon {
  component: "List";
  children: ChildList;
  direction?: "vertical" | "horizontal" | undefined;
  align?: "start" | "center" | "end" | "stretch" | undefined;
}

export interface CardComponent extends ComponentCommon {
  component: "Card";
  child: ComponentId;
}

export interface TabItem {
  title: DynamicString;
  child: ComponentId;
}

export interface TabsComponent extends ComponentCommon {
  component: "Tabs";
  tabs: TabItem[];
}

export interface ModalComponent extends ComponentCommon {
  component: "Modal";
  trigger: ComponentId;
  content: ComponentId;
}

export interface DividerComponent extends ComponentCommon {
  component: "Divider";
  axis?: "horizontal" | "vertical" | undefined;
}

export interface ButtonComponent extends ComponentCommon {
  component: "Button";
  child: ComponentId;
  action: Action;
  variant?: "default" | "primary" | "borderless" | undefined;
  "@checks"?: CheckRule[] | undefined;
}

export interface TextFieldComponent extends ComponentCommon {
  component: "TextField";
  label: DynamicString;
  value: DynamicString;
  placeholder?: DynamicString | undefined;
  variant?: "longText" | "number" | "shortText" | "obscured" | undefined;
  "@checks"?: CheckRule[] | undefined;
}

export interface CheckBoxComponent extends ComponentCommon {
  component: "CheckBox";
  label: DynamicString;
  value: DynamicBoolean;
  "@checks"?: CheckRule[] | undefined;
}

export interface ChoicePickerOption {
  label: DynamicString;
  value: string;
}

export interface ChoicePickerComponent extends ComponentCommon {
  component: "ChoicePicker";
  options: ChoicePickerOption[];
  value: DynamicStringList;
  label?: DynamicString | undefined;
  variant?: "multipleSelection" | "mutuallyExclusive" | undefined;
  displayStyle?: "checkbox" | "chips" | undefined;
  filterable?: boolean | undefined;
  "@checks"?: CheckRule[] | undefined;
}

export interface SliderComponent extends ComponentCommon {
  component: "Slider";
  value: DynamicNumber;
  max: number;
  min?: number | undefined;
  steps?: number | undefined;
  label?: DynamicString | undefined;
  "@checks"?: CheckRule[] | undefined;
}

export interface DateTimeInputComponent extends ComponentCommon {
  component: "DateTimeInput";
  value: DynamicString;
  enableDate?: boolean | undefined;
  enableTime?: boolean | undefined;
  min?: DynamicString | undefined;
  max?: DynamicString | undefined;
  label?: DynamicString | undefined;
  "@checks"?: CheckRule[] | undefined;
}

export type A2uiComponent =
  | TextComponent
  | ImageComponent
  | IconComponent
  | VideoComponent
  | AudioPlayerComponent
  | RowComponent
  | ColumnComponent
  | ListComponent
  | CardComponent
  | TabsComponent
  | ModalComponent
  | DividerComponent
  | ButtonComponent
  | TextFieldComponent
  | CheckBoxComponent
  | ChoicePickerComponent
  | SliderComponent
  | DateTimeInputComponent;

export interface CreateSurfaceMessage {
  version: typeof A2UI_VERSION;
  createSurface: {
    surfaceId: string;
    catalogId: typeof A2UI_BASIC_CATALOG_ID;
    sendDataModel?: boolean | undefined;
    components?: A2uiComponent[] | undefined;
    dataModel?: Record<string, unknown> | undefined;
    metadata?:
      | {
          extensions?: Record<string, unknown> | undefined;
        }
      | undefined;
  };
}

export interface UpdateComponentsMessage {
  version: typeof A2UI_VERSION;
  updateComponents: {
    surfaceId: string;
    components: A2uiComponent[];
  };
}

export interface UpdateDataModelMessage {
  version: typeof A2UI_VERSION;
  updateDataModel: {
    surfaceId: string;
    path?: string | undefined;
    value: unknown;
  };
}

export type A2uiMessage = CreateSurfaceMessage | UpdateComponentsMessage | UpdateDataModelMessage;

export interface A2uiEmbeddedResource {
  type: "resource";
  resource: {
    uri: `a2ui://ssw-compass/${A2uiWorkflowSlug}/${string}`;
    mimeType: typeof A2UI_MIME_TYPE;
    text: string;
  };
  annotations: {
    audience: ["user"];
  };
}

const UAX31_START_RE = /^[\p{XID_Start}_]/u;
const NON_UAX31_CONTINUE_RE = /[^\p{XID_Continue}]/gu;

/**
 * Generate a UAX #31 compliant surface ID without hyphens.
 */
export function generateSurfaceId(prefix: string): string {
  const uuidHex = randomUUID().replace(/-/g, "");
  const sanitized = prefix.replace(NON_UAX31_CONTINUE_RE, "_");
  const safePrefix =
    sanitized.length > 0 && UAX31_START_RE.test(sanitized) ? sanitized : `s_${sanitized}`;
  return `${safePrefix}${uuidHex}`;
}
