import { describe, expect, it } from "vitest";
import { addMonths, buildSchedule } from "../src/modules/loans/amortisation";

const start = new Date(Date.UTC(2026, 0, 15));

describe("buildSchedule", () => {
  it("calculates the standard monthly payment (£8,000 over 36 months at 7.9% APR)", () => {
    const { monthlyPaymentMinor } = buildSchedule(8_000_00, 790, 36, start);
    // Independently: 8000 * r / (1 - (1+r)^-36), r = 0.079/12, gives £250.32
    expect(monthlyPaymentMinor).toBe(250_32);
  });

  it("repays exactly the amount borrowed, to the penny", () => {
    const { instalments } = buildSchedule(8_000_00, 790, 36, start);
    const principal = instalments.reduce((s, i) => s + i.principalMinor, 0);
    expect(principal).toBe(8_000_00);
  });

  it("has one instalment per month, each due a month after the last", () => {
    const { instalments } = buildSchedule(1_200_00, 500, 12, start);
    expect(instalments).toHaveLength(12);
    expect(instalments[0]!.dueDate.toISOString().slice(0, 10)).toBe(
      "2026-02-15",
    );
    expect(instalments[11]!.dueDate.toISOString().slice(0, 10)).toBe(
      "2027-01-15",
    );
  });

  it("charges less interest each month as the balance falls", () => {
    const { instalments } = buildSchedule(5_000_00, 990, 24, start);
    for (let i = 1; i < instalments.length; i++) {
      expect(instalments[i]!.interestMinor).toBeLessThanOrEqual(
        instalments[i - 1]!.interestMinor,
      );
    }
  });

  it("every instalment total is principal plus interest", () => {
    const { instalments } = buildSchedule(3_333_33, 1234, 18, start);
    for (const i of instalments)
      expect(i.totalMinor).toBe(i.principalMinor + i.interestMinor);
  });

  it("handles 0% APR by splitting the principal evenly", () => {
    const { instalments, totalInterestMinor } = buildSchedule(
      1_000_00,
      0,
      4,
      start,
    );
    expect(totalInterestMinor).toBe(0);
    expect(instalments.map((i) => i.totalMinor)).toEqual([
      250_00, 250_00, 250_00, 250_00,
    ]);
  });

  it("rejects invalid input", () => {
    expect(() => buildSchedule(0, 790, 12, start)).toThrow(RangeError);
    expect(() => buildSchedule(100_00, 790, 0, start)).toThrow(RangeError);
    expect(() => buildSchedule(100_00, -1, 12, start)).toThrow(RangeError);
    expect(() => buildSchedule(10.5, 790, 12, start)).toThrow(RangeError);
  });
});

describe("addMonths", () => {
  it("clamps to the end of shorter months", () => {
    expect(
      addMonths(new Date(Date.UTC(2026, 0, 31)), 1)
        .toISOString()
        .slice(0, 10),
    ).toBe("2026-02-28");
    expect(
      addMonths(new Date(Date.UTC(2028, 0, 31)), 1)
        .toISOString()
        .slice(0, 10),
    ).toBe("2028-02-29");
  });

  it("crosses year boundaries", () => {
    expect(
      addMonths(new Date(Date.UTC(2026, 10, 10)), 3)
        .toISOString()
        .slice(0, 10),
    ).toBe("2027-02-10");
  });
});
