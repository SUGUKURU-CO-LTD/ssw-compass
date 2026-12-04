import { describe, expect, it } from "vitest";
import { toCsv, toMarkdownTable, toTsv } from "../src/export-text.js";
import { renderProgressBar } from "../src/progress.js";

describe("export-text helpers", () => {
  it("formats TSV rows safely for spreadsheet paste", () => {
    const tsv = toTsv(
      ["項目", "状態"],
      [
        ["雇用契約書", "必須"],
        ["支援\t計画書\n備考", "確認済み"],
      ],
    );
    expect(tsv).toBe("項目\t状態\n雇用契約書\t必須\n支援 計画書 備考\t確認済み");
  });

  it("formats RFC 4180 CSV rows", () => {
    expect(toCsv(["a", "b"], [["x,y", 'z"w']])).toBe('a,b\r\n"x,y","z""w"');
  });

  it("formats Markdown tables with escaped pipes", () => {
    const md = toMarkdownTable(["Name", "Note"], [["Item | 1", "Line\n2"]]);
    expect(md).toBe("| Name | Note |\n| --- | --- |\n| Item \\| 1 | Line 2 |");
  });
});

describe("renderProgressBar", () => {
  it("uses native <progress> without inline style attributes", () => {
    const html = renderProgressBar({ value: 75, max: 100, label: "進捗 75%" });
    expect(html).toContain("<progress");
    expect(html).toContain('value="75"');
    expect(html).toContain('max="100"');
    expect(html).not.toContain("style=");
  });

  it("clamps out-of-range values between 0 and max", () => {
    expect(renderProgressBar({ value: -10, label: "min" })).toContain('value="0"');
    expect(renderProgressBar({ value: 180, max: 100, label: "max" })).toContain('value="100"');
  });
});
