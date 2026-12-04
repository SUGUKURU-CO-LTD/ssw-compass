/**
 * ワンクリックコピー (ケースハンドル・書類リスト・TSV・Markdown・URL 用)。
 * One-click copy helper with accessible manual-copy panel fallback for embedded MCP Apps.
 *
 * strict SHA-256 `style-src` CSP 準拠のため、インラインスタイル (`el.style.*`) は
 * 一切使用せず、CSS クラスのみで制御する。
 */

export const MANUAL_COPY_GUIDANCE = "選択済みのテキストを Ctrl+C / ⌘C でコピーしてください。";

export interface ClipboardHostCapabilities {
  sandbox?: {
    permissions?: {
      clipboardWrite?: unknown;
    };
  };
}

export interface DocumentWithPermissionsPolicy extends Document {
  permissionsPolicy?: {
    allowsFeature?: (feature: string) => boolean;
  };
  featurePolicy?: {
    allowsFeature?: (feature: string) => boolean;
  };
}

export interface ClipboardCopyEnv {
  doc?: DocumentWithPermissionsPolicy | undefined;
  nav?:
    | {
        clipboard?:
          | {
              writeText?: ((text: string) => Promise<void>) | undefined;
            }
          | undefined;
      }
    | undefined;
  hostCapabilities?: ClipboardHostCapabilities | undefined;
}

export type ClipboardCopyOutcome =
  | { status: "copied"; via: "clipboard-api" | "exec-command" }
  | {
      status: "manual-fallback";
      reason: "host-capability" | "permissions-policy" | "clipboard-error";
    };

export function isClipboardDisallowedByHost(
  hostCapabilities: ClipboardHostCapabilities | undefined,
): boolean {
  const permissions = hostCapabilities?.sandbox?.permissions;
  if (permissions === undefined) return false;
  return (
    permissions.clipboardWrite === undefined ||
    permissions.clipboardWrite === null ||
    permissions.clipboardWrite === false
  );
}

export function isClipboardAllowedByPolicy(
  doc: DocumentWithPermissionsPolicy | undefined,
): boolean {
  if (!doc) return true;
  try {
    const policy = doc.permissionsPolicy ?? doc.featurePolicy;
    if (policy === undefined || typeof policy.allowsFeature !== "function") {
      return true;
    }
    return policy.allowsFeature("clipboard-write") === true;
  } catch {
    return false;
  }
}

export async function attemptClipboardCopy(
  text: string,
  env: ClipboardCopyEnv,
): Promise<ClipboardCopyOutcome> {
  if (isClipboardDisallowedByHost(env.hostCapabilities)) {
    return { status: "manual-fallback", reason: "host-capability" };
  }
  if (!isClipboardAllowedByPolicy(env.doc)) {
    return { status: "manual-fallback", reason: "permissions-policy" };
  }

  const clipboard = env.nav?.clipboard;
  if (typeof clipboard?.writeText === "function") {
    try {
      await clipboard.writeText(text);
      return { status: "copied", via: "clipboard-api" };
    } catch {
      // Fall through to execCommand fallback below.
    }
  }

  if (env.doc && typeof env.doc.execCommand === "function" && env.doc.body) {
    try {
      const textarea = env.doc.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.setAttribute("aria-hidden", "true");
      textarea.className = "sr-only ssw-sr-only";
      env.doc.body.appendChild(textarea);
      textarea.select();
      const ok = env.doc.execCommand("copy");
      env.doc.body.removeChild(textarea);
      if (ok) {
        return { status: "copied", via: "exec-command" };
      }
    } catch {
      // Fall through to manual panel fallback.
    }
  }

  return { status: "manual-fallback", reason: "clipboard-error" };
}

/**
 * 文字列をクリップボードへコピーし、成功可否を返す。
 */
export async function copyTextToClipboard(
  text: string,
  hostCapabilities?: ClipboardHostCapabilities,
): Promise<boolean> {
  const outcome = await attemptClipboardCopy(text, {
    doc: typeof document !== "undefined" ? (document as DocumentWithPermissionsPolicy) : undefined,
    nav: typeof navigator !== "undefined" ? navigator : undefined,
    hostCapabilities,
  });
  return outcome.status === "copied";
}

export interface ManualCopyPanelOptions {
  doc: Document;
  anchor: Element;
  triggerButton: HTMLButtonElement;
  sourceLabel: string;
  text: string;
  closeLabel?: string;
  guidanceText?: string;
}

export function closeManualCopyPanel(doc: Document): void {
  const existing = doc.querySelector<HTMLElement>(".manual-copy-panel");
  if (!existing) return;
  const sourceId = existing.getAttribute("data-copy-source");
  if (sourceId) {
    const prevTrigger = doc.getElementById(sourceId);
    prevTrigger?.removeAttribute("aria-expanded");
    prevTrigger?.removeAttribute("aria-controls");
  }
  existing.remove();
}

export function openManualCopyPanel(options: ManualCopyPanelOptions): HTMLElement {
  const { doc, anchor, triggerButton, sourceLabel, text } = options;
  closeManualCopyPanel(doc);

  const panel = doc.createElement("section");
  panel.id = "manual-copy-panel";
  panel.className = "manual-copy-panel";
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", sourceLabel);
  if (triggerButton.id) {
    panel.setAttribute("data-copy-source", triggerButton.id);
  }

  const header = doc.createElement("div");
  header.className = "manual-copy-header";

  const guidance = doc.createElement("p");
  guidance.id = "manual-copy-guidance";
  guidance.className = "manual-copy-guidance";
  guidance.setAttribute("role", "status");
  guidance.textContent = options.guidanceText ?? MANUAL_COPY_GUIDANCE;

  const closeBtn = doc.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "manual-copy-close";
  closeBtn.textContent = options.closeLabel ?? "閉じる";

  const dismiss = (): void => {
    panel.remove();
    triggerButton.removeAttribute("aria-expanded");
    triggerButton.removeAttribute("aria-controls");
    triggerButton.focus();
  };

  closeBtn.addEventListener("click", dismiss);
  header.append(guidance, closeBtn);

  const isMultiline = text.includes("\n");
  let field: HTMLInputElement | HTMLTextAreaElement;
  if (isMultiline) {
    const textarea = doc.createElement("textarea");
    textarea.className = "manual-copy-field manual-copy-textarea";
    textarea.rows = Math.min(Math.max(text.split("\n").length, 4), 12);
    field = textarea;
  } else {
    const input = doc.createElement("input");
    input.type = "text";
    input.className = "manual-copy-field manual-copy-input";
    field = input;
  }

  field.id = "manual-copy-field";
  field.readOnly = true;
  field.setAttribute("readonly", "");
  field.setAttribute("aria-label", sourceLabel);
  field.value = text;
  field.setAttribute("aria-describedby", "manual-copy-guidance");

  const selectAll = (): void => {
    field.select();
    if (typeof field.setSelectionRange === "function") {
      try {
        field.setSelectionRange(0, field.value.length);
      } catch {
        // Ignore unsupported selection range calls.
      }
    }
  };

  field.addEventListener("focus", selectAll);
  field.addEventListener("click", selectAll);
  panel.addEventListener("keydown", (ev: Event) => {
    const keyEv = ev as KeyboardEvent;
    if (keyEv.key === "Escape") {
      keyEv.preventDefault();
      dismiss();
    }
  });

  panel.append(header, field);

  const parent = anchor.parentNode;
  if (parent) {
    parent.insertBefore(panel, anchor.nextSibling);
  } else if (doc.body) {
    doc.body.appendChild(panel);
  }

  triggerButton.setAttribute("aria-expanded", "true");
  triggerButton.setAttribute("aria-controls", panel.id);
  field.focus();
  selectAll();

  return panel;
}

export interface CopyButtonLabels {
  idle: string;
  done: string;
  failed: string;
}

export interface AttachCopyOptions {
  hostCapabilities?: ClipboardHostCapabilities | undefined;
  anchor?: Element | null | undefined;
}

/**
 * ボタンに 1 クリックコピー挙動を取り付け、失敗時は手動コピーパネルにフォールバックする。
 */
export function attachCopyButton(
  button: HTMLButtonElement,
  getText: () => string,
  labels: CopyButtonLabels,
  options?: AttachCopyOptions,
): void {
  let resetTimer: number | undefined;
  button.addEventListener("click", async () => {
    const text = getText();
    const ok = await copyTextToClipboard(text, options?.hostCapabilities);
    if (resetTimer !== undefined && typeof window !== "undefined") {
      window.clearTimeout(resetTimer);
    }
    if (ok) {
      if (typeof document !== "undefined") closeManualCopyPanel(document);
      button.textContent = labels.done;
      button.setAttribute("data-ssw-copied", "true");
    } else {
      button.textContent = labels.failed;
      button.setAttribute("data-ssw-copied", "false");
      const anchor = options?.anchor ?? button.parentElement;
      if (typeof document !== "undefined" && anchor !== null) {
        openManualCopyPanel({
          doc: document,
          anchor,
          triggerButton: button,
          sourceLabel: labels.idle,
          text,
        });
      }
    }
    if (typeof window !== "undefined") {
      resetTimer = window.setTimeout(() => {
        button.textContent = labels.idle;
        button.removeAttribute("data-ssw-copied");
      }, 1800);
    }
  });
}
