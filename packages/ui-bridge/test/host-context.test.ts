import { describe, expect, it, vi } from "vitest";
import {
  applyHostThemeAndStyles,
  canCallServerTools,
  canOpenLinks,
  canSendChatPrompt,
  canToggleFullscreen,
  canUpdateContext,
  type HostDisplayMode,
  isFullscreenDisplayMode,
  runWithViewTransition,
  SSW_INTERACTIVE_APP_CAPABILITIES,
  toggleFullscreenDisplayMode,
} from "../src/host-context.js";
import { renderLanguageToggle } from "../src/lang-toggle.js";

describe("host capability checks", () => {
  it("hides chat/context actions in global view when message/updateModelContext are absent", () => {
    const globalViewApp = {
      getHostCapabilities: () => ({
        openLinks: {},
        serverTools: {},
      }),
    };
    expect(canSendChatPrompt(globalViewApp)).toBe(false);
    expect(canUpdateContext(globalViewApp)).toBe(false);
    expect(canCallServerTools(globalViewApp)).toBe(true);
    expect(canOpenLinks(globalViewApp)).toBe(true);
  });

  it("enables chat/context actions when host advertises message and updateModelContext", () => {
    const inlineApp = {
      getHostCapabilities: () => ({
        message: { text: {} },
        updateModelContext: { text: {} },
        serverTools: {},
        openLinks: {},
      }),
    };
    expect(canSendChatPrompt(inlineApp)).toBe(true);
    expect(canUpdateContext(inlineApp)).toBe(true);
  });

  it("handles undefined app or capabilities gracefully", () => {
    expect(canSendChatPrompt(undefined)).toBe(false);
    expect(canUpdateContext(undefined)).toBe(false);
    expect(canOpenLinks(undefined)).toBe(false);
    expect(canCallServerTools({ getHostCapabilities: () => undefined })).toBe(true);
    expect(canCallServerTools({ getHostCapabilities: () => ({}) })).toBe(false);
  });

  it("advertises inline + fullscreen interactive display modes and toggles cleanly", async () => {
    expect(SSW_INTERACTIVE_APP_CAPABILITIES).toEqual({
      availableDisplayModes: ["inline", "fullscreen"],
    });
    expect(canToggleFullscreen(undefined)).toBe(false);
    expect(
      canToggleFullscreen({
        getHostContext: () => ({ displayMode: "inline", availableDisplayModes: ["inline"] }),
        requestDisplayMode: async ({ mode }) => ({ mode }),
      }),
    ).toBe(false);

    let mode: HostDisplayMode = "inline";
    const fullscreenApp = {
      getHostContext: () => ({
        displayMode: mode,
        availableDisplayModes: ["inline", "fullscreen"] as const,
      }),
      requestDisplayMode: vi.fn(async ({ mode: next }: { mode: HostDisplayMode }) => {
        mode = next;
        return { mode };
      }),
    };
    expect(canToggleFullscreen(fullscreenApp)).toBe(true);
    expect(isFullscreenDisplayMode(fullscreenApp)).toBe(false);
    expect(renderLanguageToggle("ja", fullscreenApp)).toContain('data-ssw-display-toggle="true"');
    expect(renderLanguageToggle("ja")).not.toContain("data-ssw-display-toggle");

    const toggled = await toggleFullscreenDisplayMode(fullscreenApp);
    expect(toggled).toBe("fullscreen");
    expect(isFullscreenDisplayMode(fullscreenApp)).toBe(true);
    const toggledBack = await toggleFullscreenDisplayMode(fullscreenApp);
    expect(toggledBack).toBe("inline");
  });
});

describe("applyHostThemeAndStyles & runWithViewTransition", () => {
  it("ignores undefined host context without throwing", () => {
    expect(() => applyHostThemeAndStyles(undefined)).not.toThrow();
  });

  it("runs DOM callback directly in non-DOM / node environments", () => {
    const updateDom = vi.fn();
    const afterFinish = vi.fn();
    runWithViewTransition(updateDom, afterFinish);
    expect(updateDom).toHaveBeenCalledTimes(1);
    expect(afterFinish).toHaveBeenCalledTimes(1);
  });

  it("swallows startViewTransition promise rejections and still invokes afterFinish", async () => {
    const updateDom = vi.fn();
    const afterFinish = vi.fn();
    const origDocument = globalThis.document;
    const origWindow = globalThis.window;
    try {
      const mockWindow = { matchMedia: () => ({ matches: false }) };
      Object.defineProperty(mockWindow, "self", { value: mockWindow });
      Object.defineProperty(mockWindow, "top", { value: mockWindow });
      globalThis.window = mockWindow as unknown as Window & typeof globalThis;
      globalThis.document = {
        visibilityState: "visible",
        startViewTransition: (cb: () => void) => {
          cb();
          return {
            ready: Promise.reject(new Error("InvalidStateError: Transition was aborted")),
            updateCallbackDone: Promise.resolve(),
            finished: Promise.reject(new Error("AbortError: Transition was skipped")),
          };
        },
      } as unknown as Document;

      runWithViewTransition(updateDom, afterFinish);
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(updateDom).toHaveBeenCalledTimes(1);
      expect(afterFinish).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.document = origDocument;
      globalThis.window = origWindow;
    }
  });
});
