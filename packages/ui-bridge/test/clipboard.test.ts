import { describe, expect, it, vi } from "vitest";
import {
  attemptClipboardCopy,
  type isClipboardAllowedByPolicy,
  isClipboardDisallowedByHost,
} from "../src/clipboard.js";

describe("clipboard helpers", () => {
  it("respects host sandbox clipboardWrite permission", async () => {
    expect(isClipboardDisallowedByHost({ sandbox: { permissions: {} } })).toBe(true);
    expect(isClipboardDisallowedByHost({ sandbox: { permissions: { clipboardWrite: {} } } })).toBe(
      false,
    );

    const outcome = await attemptClipboardCopy("test", {
      hostCapabilities: { sandbox: { permissions: {} } },
    });
    expect(outcome).toEqual({ status: "manual-fallback", reason: "host-capability" });
  });

  it("uses navigator.clipboard.writeText when allowed", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await attemptClipboardCopy("hello\tworld", {
      doc: {
        permissionsPolicy: { allowsFeature: () => true },
      } as unknown as Parameters<typeof isClipboardAllowedByPolicy>[0],
      nav: { clipboard: { writeText } },
    });
    expect(outcome).toEqual({ status: "copied", via: "clipboard-api" });
    expect(writeText).toHaveBeenCalledWith("hello\tworld");
  });

  it("falls back cleanly when clipboard-write policy denies access", async () => {
    const outcome = await attemptClipboardCopy("test", {
      doc: {
        permissionsPolicy: { allowsFeature: () => false },
      } as unknown as Parameters<typeof isClipboardAllowedByPolicy>[0],
    });
    expect(outcome).toEqual({ status: "manual-fallback", reason: "permissions-policy" });
  });
});
