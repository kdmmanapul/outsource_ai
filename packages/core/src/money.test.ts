import { describe, it, expect } from "vitest";
import { parseMoneyAmount, moneyInputValue } from "./revenue";
describe("operator money inputs", () => {
  it("converts dollars to exact integer cents without floating-point rounding loss", () => {
    expect(parseMoneyAmount("999")).toBe(99900);
    expect(parseMoneyAmount("499.50")).toBe(49950);
    expect(parseMoneyAmount("0.29")).toBe(29);
    expect(parseMoneyAmount(".50")).toBe(50);
    expect(parseMoneyAmount(" 0 ")).toBe(0);
  });
  it("rejects ambiguous, negative, excessive precision and unsafe amounts", () => {
    for (const value of [
      "",
      "-1",
      "1e3",
      "1,000",
      "$999",
      "1.001",
      "Infinity",
      "999999999999999999999",
    ])
      expect(() => parseMoneyAmount(value)).toThrow();
  });
  it("round-trips persisted integer cents through editable amounts", () => {
    for (const amount of [0, 1, 29, 100, 49950, 99900, 2_000_000_000])
      expect(parseMoneyAmount(moneyInputValue(amount))).toBe(amount);
  });
});
