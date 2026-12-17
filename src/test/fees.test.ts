import { describe, expect, it } from "vitest";
import { minimumDefaultPenalty, tradeFee } from "@/lib/fees";

describe("transaction fee", () => {
  it("is split 50/50 between both parties", () => {
    expect(tradeFee(10000, 2, 50)).toEqual({ total: 200, each: 100 });
  });
  it("is nothing while the fee is set to zero", () => {
    expect(tradeFee(92000, 0, 50)).toEqual({ total: 0, each: 0 });
  });
});

describe("defaulting bidder penalty", () => {
  it("is at least 5% of the winning bid's agreed value", () => {
    expect(minimumDefaultPenalty(50000, 5)).toBe(2500);
  });
});
