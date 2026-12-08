import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, parseAmountToMinor } from "./format";

describe("parseAmountToMinor", () => {
  it.each([
    ["12", 1200],
    ["12.5", 1250],
    ["12.50", 1250],
    ["0.01", 1],
    ["1,250.75", 125075],
    ["£42.10", 4210],
    [" 7.00 ", 700],
    // Classic float trap: 0.1 + 0.2 !== 0.3, and 19.99 * 100 = 1998.9999...
    ["19.99", 1999],
    ["1.10", 110],
  ])("parses %j as %i minor units", (input, expected) => {
    expect(parseAmountToMinor(input)).toBe(expected);
  });

  it.each(["", "abc", "12.345", "-5", "1e3", "12.", ".5", "12..5"])(
    "rejects %j",
    (input) => {
      expect(parseAmountToMinor(input)).toBeNull();
    },
  );
});

describe("formatMoney", () => {
  it("formats pounds and euros from minor units", () => {
    expect(formatMoney(123456, "GBP")).toBe("£1,234.56");
    expect(formatMoney(5000, "EUR")).toBe("€50.00");
  });

  it("can always show the sign, as on a statement", () => {
    expect(formatMoney(1250, "GBP", "en", "exceptZero")).toBe("+£12.50");
    expect(formatMoney(-1250, "GBP", "en", "exceptZero")).toBe("-£12.50");
  });
});

describe("formatDate", () => {
  it("formats in UK time, so a late-evening UTC timestamp shows the right day", () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in London (BST).
    expect(formatDate("2026-06-30T23:30:00Z", "en")).toBe("1 Jul 2026");
  });

  it("uses Welsh month names in Welsh", () => {
    expect(formatDate("2027-01-03T12:00:00Z", "cy", "long")).toBe(
      "3 Ionawr 2027",
    );
  });
});
