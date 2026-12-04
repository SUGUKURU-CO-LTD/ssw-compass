import { describe, expect, it, vi } from "vitest";
import {
  applyHostThemeAndStyles,
  canCallServerTools,
  canOpenLinks,
  canSendChatPrompt,
  canUpdateContext,
  runWithViewTransition,
} from "../src/host-context.js";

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
});
