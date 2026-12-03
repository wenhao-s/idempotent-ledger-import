import { describe, expect, it } from "vitest";
import { toYen, yenFromBigintColumn } from "@/ledger/money";

describe("money", () => {
  it("accepts safe integers only", () => {
    expect(toYen(-3300)).toBe(-3300);
    expect(() => toYen(100.5)).toThrow(RangeError);
    expect(() => toYen(2 ** 53)).toThrow(RangeError);
  });

  it("parses bigint columns without silent precision loss", () => {
    expect(yenFromBigintColumn("9007199254740991")).toBe(Number.MAX_SAFE_INTEGER);
    expect(() => yenFromBigintColumn("9007199254740993")).toThrow(/outside the safe-integer range/);
    expect(() => yenFromBigintColumn("-9007199254740993")).toThrow(/outside the safe-integer range/);
  });
});
