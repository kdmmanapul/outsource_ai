import { beforeEach, describe, it, expect, vi } from "vitest";
const fixture = vi.hoisted(() => ({
  user: { id: "10000000-0000-4000-8000-000000000001" } as { id: string } | null,
  rpc: vi.fn(async () => ({ data: { id: "resource" }, error: null })),
}));
vi.mock("@/lib/supabase", () => ({
  database: async () => ({
    auth: { getUser: async () => ({ data: { user: fixture.user } }) },
    rpc: fixture.rpc,
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { command } from "./actions";
import { weights } from "@outreach/core";
const id = "20000000-0000-4000-8000-000000000001";
function form(operation: string, fields: Record<string, string>) {
  const f = new FormData();
  f.set("org", id);
  f.set("operation", operation);
  for (const [key, value] of Object.entries(fields)) f.set(key, value);
  return f;
}
beforeEach(() => {
  fixture.user = { id: "10000000-0000-4000-8000-000000000001" };
  fixture.rpc.mockClear();
});
describe("money form to persistence boundary", () => {
  it("converts campaign dollar prices to integer cents for the database command", async () => {
    const result = await command(
      { ok: false, message: "" },
      form("campaign", {
        name: "Fixture campaign",
        offer: "Fixture offer",
        min: "999.00",
        max: "1499.00",
        status: "paused",
        dailyLimit: "10",
        weights: JSON.stringify(weights),
      }),
    );
    expect(result.ok).toBe(true);
    expect(fixture.rpc).toHaveBeenCalledWith(
      "acquisition_command",
      expect.objectContaining({
        payload: expect.objectContaining({ min: 99900, max: 149900 }),
      }),
    );
  });
  it("converts receipt amounts exactly without sending payments or counting an estimate", async () => {
    const result = await command(
      { ok: false, message: "" },
      form("payment", {
        opportunityId: id,
        amount: "499.50",
        currency: "USD",
        reference: "fixture-receipt",
        collectedAt: "2026-12-14T00:00:00.000Z",
      }),
    );
    expect(result.ok).toBe(true);
    expect(fixture.rpc).toHaveBeenCalledWith(
      "acquisition_command",
      expect.objectContaining({
        payload: expect.objectContaining({ amount: 49950, currency: "USD" }),
      }),
    );
  });
  it("rejects excessive decimal precision before a database mutation", async () => {
    const result = await command(
      { ok: false, message: "" },
      form("controls", { budget: "100.001" }),
    );
    expect(result.ok).toBe(false);
    expect(fixture.rpc).not.toHaveBeenCalled();
  });
  it("still requires a server-authenticated user before any mutation", async () => {
    fixture.user = null;
    expect(
      (
        await command(
          { ok: false, message: "" },
          form("controls", { budget: "100.00" }),
        )
      ).ok,
    ).toBe(false);
    expect(fixture.rpc).not.toHaveBeenCalled();
  });
});
