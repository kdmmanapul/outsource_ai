import { describe, it, expect } from "vitest";
import {
  sequenceSchema,
  runDryRunBatch,
  type DryRunJobStore,
} from "./sequences";
const first = "60000000-0000-4000-8000-000000000001";
const second = "60000000-0000-4000-8000-000000000002";
const valid = {
  contactId: first,
  startAt: "2026-12-13T01:00:00Z",
  timezone: "Asia/Manila",
  windowStart: 9,
  windowEnd: 17,
  weekdays: [1, 2, 3, 4, 5],
  steps: [
    { messageId: first, delayDays: 0 },
    { messageId: second, delayDays: 3 },
  ],
};
describe("sequence validation", () => {
  it("accepts recipient timezone windows and increasing calendar offsets", () =>
    expect(sequenceSchema.parse(valid).steps).toHaveLength(2));
  it("rejects invalid zones, overnight windows, duplicate messages and unordered steps", () => {
    for (const patch of [
      { timezone: "Wrong/Zone" },
      { windowEnd: 8 },
      { weekdays: [] },
      { weekdays: [1, 1] },
      { steps: [{ messageId: first, delayDays: 1 }] },
      {
        steps: [
          { messageId: first, delayDays: 0 },
          { messageId: first, delayDays: 3 },
        ],
      },
      {
        steps: [
          { messageId: first, delayDays: 0 },
          { messageId: second, delayDays: 0 },
        ],
      },
    ])
      expect(sequenceSchema.safeParse({ ...valid, ...patch }).success).toBe(
        false,
      );
  });
});
describe("independent dry-run workload", () => {
  it("completes bounded claims without a sender dependency", async () => {
    const store: DryRunJobStore = {
      claim: async () => [
        { id: first, organizationId: second, leaseToken: first, attempt: 1 },
      ],
      finish: async () => "succeeded",
    };
    expect(await runDryRunBatch(store)).toEqual({
      claimed: 1,
      outcomes: { succeeded: 1 },
    });
  });
  it("retains cancellation races as stale outcomes", async () => {
    const store: DryRunJobStore = {
      claim: async () => [
        { id: first, organizationId: second, leaseToken: first, attempt: 1 },
      ],
      finish: async () => "stale",
    };
    expect((await runDryRunBatch(store)).outcomes).toEqual({ stale: 1 });
  });
  it("does not blindly replay ambiguous completion failures", async () => {
    let calls = 0;
    const store: DryRunJobStore = {
      claim: async () => [
        { id: first, organizationId: second, leaseToken: first, attempt: 1 },
      ],
      finish: async () => {
        calls++;
        throw new Error("Database unavailable");
      },
    };
    await expect(runDryRunBatch(store)).rejects.toThrow("Database unavailable");
    expect(calls).toBe(1);
  });
  it("rejects malformed and excessive claims before processing", async () => {
    const store: DryRunJobStore = {
      claim: async () => [
        { id: "bad", organizationId: second, leaseToken: first, attempt: 1 },
      ],
      finish: async () => {
        throw new Error("Must not execute");
      },
    };
    await expect(runDryRunBatch(store)).rejects.toThrow();
    await expect(runDryRunBatch(store, 26)).rejects.toThrow("Batch limit");
  });
});
