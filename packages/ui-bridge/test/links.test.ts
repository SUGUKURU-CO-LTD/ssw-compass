import { describe, expect, it, vi } from "vitest";
import {
  ALLOWED_PRIMARY_URI_REGEXP,
  DOMPURIFY_URI_SAFE_ATTR,
  formatNeutralizedUrl,
  openExternalGovLink,
  openExternalSignedLink,
  PRIMARY_SOURCE_URL_REGEXP,
  safePrimaryHref,
  safeSignedDownloadHref,
} from "../src/links.js";

const ALLOWLISTED_GOV_URLS = [
  "https://www.moj.go.jp/isa/applications/ssw/index.html",
  "https://moj.go.jp/isa/",
  "https://isa.go.jp/guidance",
  "https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/",
  "https://www.maff.go.jp/j/new_farmer/n_syurou/tokuteiginou.html",
  "https://www.mlit.go.jp/totikensangyo/const/totikensangyo_const_tk2_000118.html",
  "https://www.meti.go.jp/policy/mono_info_service/",
  "https://www.soumu.go.jp/",
  "https://www.cao.go.jp/",
  "https://www.mofa.go.jp/mofaj/ca/fna/ssw/us/index.html",
  "https://laws.e-gov.go.jp/law/326CO0000000319",
  "https://elaws.e-gov.go.jp/document?lawid=326CO0000000319",
  "https://www.nta.go.jp/",
  "https://mcp.ssw-compass.jp/pro",
];

describe("safePrimaryHref", () => {
  it("allows every official *.go.jp subdomain and the Pro notice URL", () => {
    for (const url of ALLOWLISTED_GOV_URLS) {
      expect(safePrimaryHref(url)).toBe(url);
      expect(ALLOWED_PRIMARY_URI_REGEXP.test(url)).toBe(true);
    }
    expect(PRIMARY_SOURCE_URL_REGEXP.test("https://laws.e-gov.go.jp/")).toBe(true);
  });

  it("blocks non-https, bare go.jp, spoofed userinfo, storage.googleapis.com, and external domains", () => {
    const blocked = [
      "http://www.moj.go.jp/isa/",
      "https://go.jp/",
      "https://moj.go.jp@evil.example/phish",
      "https://evil.example/moj.go.jp",
      "https://moj.go.jp.evil.example/",
      "https://mcp.ssw-compass.jp/admin",
      "https://storage.googleapis.com/bucket/signed.json",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "",
    ];
    for (const url of blocked) {
      expect(safePrimaryHref(url)).toBe("#");
    }
  });

  it("neutralizes untrusted URLs to [external:<host>]", () => {
    expect(formatNeutralizedUrl("https://evil.example/test")).toBe("[external:evil.example]");
    expect(formatNeutralizedUrl("not-a-url")).toBe("[external:invalid]");
    expect(formatNeutralizedUrl("https://www.moj.go.jp/isa/")).toBe("https://www.moj.go.jp/isa/");
  });
});

describe("safeSignedDownloadHref", () => {
  it("allows only https://storage.googleapis.com/<bucket>/<object>", () => {
    const signed = "https://storage.googleapis.com/ssw-pkg/task_123.json?X-Goog-Signature=abc";
    expect(safeSignedDownloadHref(signed)).toBe(signed);
    expect(safeSignedDownloadHref("https://storage.googleapis.com/")).toBe("#");
    expect(safeSignedDownloadHref("http://storage.googleapis.com/ssw-pkg/task.json")).toBe("#");
    expect(safeSignedDownloadHref("https://www.moj.go.jp/isa/")).toBe("#");
  });
});

describe("openExternalGovLink and openExternalSignedLink", () => {
  it("uses app.openLink when host openLinks capability is present", async () => {
    const openLink = vi.fn().mockResolvedValue({ isError: false });
    const app = {
      getHostCapabilities: () => ({ openLinks: {} }),
      openLink,
    };
    const res = await openExternalGovLink(app, "https://isa.go.jp/ssw");
    expect(res).toEqual({ opened: true, via: "host-openLink" });
    expect(openLink).toHaveBeenCalledWith({ url: "https://isa.go.jp/ssw" });
  });

  it("rejects blocked URLs without calling openLink", async () => {
    const openLink = vi.fn().mockResolvedValue({ isError: false });
    const app = {
      getHostCapabilities: () => ({ openLinks: {} }),
      openLink,
    };
    const res = await openExternalGovLink(app, "https://evil.example/");
    expect(res).toEqual({ opened: false, reason: "blocked_url" });
    expect(openLink).not.toHaveBeenCalled();
  });

  it("opens GCS signed URLs only via openExternalSignedLink", async () => {
    const openLink = vi.fn().mockResolvedValue({ isError: false });
    const app = {
      getHostCapabilities: () => ({ openLinks: {} }),
      openLink,
    };
    const signed = "https://storage.googleapis.com/ssw-packages/pkg.json?sig=1";
    expect(await openExternalGovLink(app, signed)).toEqual({
      opened: false,
      reason: "blocked_url",
    });
    expect(await openExternalSignedLink(app, signed)).toEqual({
      opened: true,
      via: "host-openLink",
    });
    expect(openLink).toHaveBeenCalledTimes(1);
  });

  it("DOMPURIFY_URI_SAFE_ATTR never includes URL-bearing attributes", () => {
    for (const forbidden of ["href", "src", "srcset", "action", "formaction", "xlink:href"]) {
      expect(DOMPURIFY_URI_SAFE_ATTR).not.toContain(forbidden);
    }
    expect(DOMPURIFY_URI_SAFE_ATTR).toContain("type");
    expect(DOMPURIFY_URI_SAFE_ATTR).toContain("target");
    expect(DOMPURIFY_URI_SAFE_ATTR).toContain("rel");
  });
});
