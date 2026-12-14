import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
const fixture = vi.hoisted(() => ({
  responses: [] as unknown[],
  queries: [] as { text: string; values: unknown[] }[],
  close: vi.fn(async () => {}),
}));
vi.mock("postgres", () => ({
  default: () =>
    Object.assign(
      async (parts: TemplateStringsArray, ...values: unknown[]) => {
        fixture.queries.push({ text: parts.join("?"), values });
        const result = fixture.responses.shift();
        if (result instanceof Error) throw result;
        return [{ result }];
      },
      { end: fixture.close },
    ),
}));
import { createJobStore, readWorkerEnvironment } from "./store.ts";
const env = {
  APP_ENV: "test",
  WORKER_ENVIRONMENT_CONFIRMATION: "isolated-test",
  WORKER_DATABASE_URL:
    "postgres://outreach_worker_test:fixture@database.example.test/db",
  WORKER_DATABASE_HOST: "database.example.test",
};
const claim = {
  id: "60000000-0000-4000-8000-000000000001",
  organizationId: "20000000-0000-4000-8000-000000000001",
  leaseToken: "70000000-0000-4000-8000-000000000001",
  attempt: 1,
};
beforeEach(() => {
  fixture.responses.length = 0;
  fixture.queries.length = 0;
  fixture.close.mockClear();
});
afterEach(() => vi.restoreAllMocks());
describe("worker configuration", () => {
  it("requires isolated acknowledgement and a dedicated login; refuses production and administrator credentials", () => {
    expect(readWorkerEnvironment(env).APP_ENV).toBe("test");
    for (const patch of [
      { APP_ENV: "production" },
      { WORKER_ENVIRONMENT_CONFIRMATION: "isolated-development" },
      { WORKER_DATABASE_HOST: "other.example.test" },
      {
        WORKER_DATABASE_URL:
          "postgres://postgres:fixture@database.example.test/db",
      },
      {
        WORKER_DATABASE_URL:
          "https://outreach_worker_test:fixture@database.example.test/db",
      },
    ])
      expect(() => readWorkerEnvironment({ ...env, ...patch })).toThrow();
  });
});
describe("PostgreSQL worker adapter with deterministic connection fixtures", () => {
  it("uses parameterized narrow commands without transmitting message content and releases its connection", async () => {
    fixture.responses.push([claim], { status: "succeeded" });
    const store = createJobStore(readWorkerEnvironment(env));
    expect(await store.claim(5)).toEqual([claim]);
    expect(await store.finish(claim, "succeeded")).toBe("succeeded");
    await store.close();
    expect(fixture.queries[0].values).toEqual([5]);
    expect(fixture.queries[1].values).toEqual([
      claim.organizationId,
      claim.id,
      claim.leaseToken,
    ]);
    expect(fixture.queries[1].text).toContain("'succeeded'");
    expect(fixture.close).toHaveBeenCalledOnce();
  });
  it("rejects unexpected worker results rather than inventing success", async () => {
    fixture.responses.push({ status: "delivered" });
    const store = createJobStore(readWorkerEnvironment(env));
    await expect(store.finish(claim, "succeeded")).rejects.toThrow(
      "Worker completion failed",
    );
  });
  it("reports database failures without raw provider messages or connection strings", async () => {
    fixture.responses.push(
      Object.assign(new Error("sensitive fixture content"), { code: "42501" }),
    );
    const store = createJobStore(readWorkerEnvironment(env));
    await expect(store.claim(5)).rejects.toThrow("Worker claim failed (42501)");
  });
});
