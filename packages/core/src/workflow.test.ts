import { describe, it, expect } from "vitest";
import {
  normalizeDomain,
  previewCsv,
  qualify,
  dispatchBlockers,
  followUpDates,
  paymentPlan,
  collectedRevenue,
} from "./index";
import type { Evidence, DispatchState } from "./index";
describe("prospect normalization", () => {
  it("normalizes domains and email without merging same-name contacts", () => {
    expect(normalizeDomain("https://WWW.Example.com/team")).toBe("example.com");
    const result = previewCsv(
      "name,email,company,domain\nSam,SAM@example.com,Example,www.example.com\nSam,sam@example.com,Example,example.com\nSam,other@example.com,Example,example.com",
    );
    expect(result.rows).toHaveLength(2);
    expect(result.duplicates).toBe(1);
    expect(result.errors).toEqual([]);
  });
  it("handles quotes, BOM, bad rows and hostile domains", () => {
    expect(
      previewCsv(
        '\uFEFFname,email,company,domain\n"Sam, Jr",sam@example.com,Example,example.com',
      ).rows[0].name,
    ).toBe("Sam, Jr");
    expect(
      previewCsv("name,email,company,domain\nSam,bad,Example,example.com")
        .errors,
    ).toHaveLength(1);
    for (const value of [
      "http://127.0.0.1",
      "http://localhost",
      "file:///a",
      "http://user:pass@example.com",
    ])
      expect(() => normalizeDomain(value)).toThrow();
  });
});
describe("qualification", () => {
  const item: Evidence = {
    id: "a",
    signal: "developer",
    verified: true,
    confidence: 0.9,
    quote: "Looking for developer",
    observation: "Looking for developer",
    sourceUrl: "https://example.com",
    retrievedAt: "2026-12-10T00:00:00Z",
  };
  it("counts each signal only once and excludes inference", () => {
    expect(
      qualify([
        item,
        { ...item, id: "b" },
        { ...item, id: "c", signal: "funding", verified: false },
      ]).score,
    ).toBe(30);
  });
  it("supports campaign weights and clamps scores", () => {
    expect(qualify([item], { developer: 120 }).score).toBe(100);
    expect(qualify([{ ...item, signal: "no_need" }]).score).toBe(0);
  });
});
describe("outbound controls", () => {
  const safe: DispatchState = {
    approved: true,
    campaignActive: true,
    killSwitch: false,
    suppressed: false,
    replied: false,
    verifiedEmail: true,
    senderReady: true,
    budgetRemaining: 10,
    estimatedCost: 1,
    alreadyClaimed: false,
  };
  it("requires every dispatch gate independently", () => {
    expect(dispatchBlockers(safe)).toEqual([]);
    for (const key of [
      "approved",
      "campaignActive",
      "verifiedEmail",
      "senderReady",
    ] as const)
      expect(dispatchBlockers({ ...safe, [key]: false })).toHaveLength(1);
    for (const key of [
      "killSwitch",
      "suppressed",
      "replied",
      "alreadyClaimed",
    ] as const)
      expect(dispatchBlockers({ ...safe, [key]: true })).toHaveLength(1);
    expect(dispatchBlockers({ ...safe, budgetRemaining: 0 })).toContain(
      "Budget exhausted",
    );
  });
  it("schedules elapsed UTC days deterministically", () =>
    expect(
      followUpDates(new Date("2026-12-10T00:00:00Z")).map((d) =>
        d.toISOString(),
      ),
    ).toEqual([
      "2026-12-10T00:00:00.000Z",
      "2026-12-13T00:00:00.000Z",
      "2026-12-17T00:00:00.000Z",
      "2026-12-24T00:00:00.000Z",
    ]));
});
describe("cash accounting", () => {
  it("uses correct policy boundaries", () => {
    expect(paymentPlan(49_999)).toEqual([100]);
    expect(paymentPlan(50_000)).toEqual([50, 50]);
    expect(paymentPlan(200_001)).toEqual([40, 30, 30]);
    expect(paymentPlan(500_001)).toEqual([30, 40, 30]);
    expect(paymentPlan(1_000_001)).toBeNull();
  });
  it("never counts pending payments and never combines currencies", () =>
    expect(
      collectedRevenue([
        { amount: 100, currency: "USD", status: "collected" },
        { amount: 1000, currency: "USD", status: "pending" },
        { amount: 50, currency: "PHP", status: "collected" },
      ]),
    ).toEqual({ USD: 100, PHP: 50 }));
});
