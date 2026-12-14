import { describe, it, expect } from "vitest";
import { inspectSetup, inspectManagedSetup } from "./setup-checks.mjs";
const web = {
  APP_ENV: "development",
  SUPABASE_URL: "https://fixture.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture_not_a_real_key",
};
const admin = {
  APP_ENV: "development",
  DATABASE_URL:
    "postgres://postgres:private-fixture-password@db.fixture.supabase.co/postgres",
  DEVELOPMENT_DATABASE_HOST: "db.fixture.supabase.co",
  DATABASE_ENVIRONMENT_CONFIRMATION: "isolated-development",
  BOOTSTRAP_USER_ID: "10000000-0000-4000-8000-000000000001",
};
describe("local setup diagnostics", () => {
  it("reports missing configuration without network calls", () =>
    expect(inspectSetup({}).filter((c) => c.status === "blocked")).toHaveLength(
      3,
    ));
  it("checks project consistency without exposing credentials", () => {
    const checks = inspectSetup({ web, admin });
    expect(checks.every((c) => c.status === "ready")).toBe(true);
    expect(JSON.stringify(checks)).not.toContain("private-fixture-password");
    expect(JSON.stringify(checks)).not.toContain(web.SUPABASE_PUBLISHABLE_KEY);
    const pooler = {
      ...admin,
      DATABASE_URL:
        "postgres://postgres.other:private-fixture-password@aws-0.example.pooler.supabase.com/postgres",
      DEVELOPMENT_DATABASE_HOST: "aws-0.example.pooler.supabase.com",
    };
    expect(
      inspectSetup({ web, admin: pooler }).find(
        (c) => c.name === "Project consistency",
      )?.status,
    ).toBe("blocked");
  });
  it("blocks service-role keys and requires manual verification of custom domains", () => {
    expect(
      inspectSetup({
        web: {
          ...web,
          SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture_not_a_real_key",
        },
        admin,
      }).find((c) => c.name === "Web configuration")?.status,
    ).toBe("blocked");
    expect(
      inspectSetup({
        web: { ...web, SUPABASE_URL: "https://custom.example.test" },
        admin,
      }).find((c) => c.name === "Project consistency")?.status,
    ).toBe("manual");
  });
  it("keeps optional worker configuration out of initial web readiness", () => {
    expect(
      inspectSetup({ web, admin }).some((c) => c.status === "blocked"),
    ).toBe(false);
    expect(
      inspectSetup({ web, admin }, true).find(
        (c) => c.name === "Optional dry-run worker",
      )?.status,
    ).toBe("blocked");
  });
});
describe("read-only managed preflight query fixtures", () => {
  function database(responses) {
    const statements = [];
    const tx = async (parts, ...values) => {
      statements.push({ text: parts.join("?"), values });
      return responses.shift();
    };
    return { statements, begin: async (callback) => callback(tx) };
  }
  it("starts a read-only transaction and reports checks without business content", async () => {
    const sql = database([
      [],
      [{ present: true }],
      [{ name: "001.sql" }],
      [{ present: true }],
      [{ count: 1 }],
      Array.from({ length: 15 }, () => ({ relrowsecurity: true })),
    ]);
    const result = await inspectManagedSetup(
      sql,
      ["001.sql"],
      admin.BOOTSTRAP_USER_ID,
    );
    expect(sql.statements[0].text).toBe("set transaction read only");
    expect(result.every((c) => c.status === "ready")).toBe(true);
  });
  it("stops before application queries when migrations are absent", async () => {
    const sql = database([[], [{ present: true }], []]);
    expect(
      (await inspectManagedSetup(sql, ["001.sql"], admin.BOOTSTRAP_USER_ID))[0]
        .status,
    ).toBe("blocked");
    expect(sql.statements).toHaveLength(3);
  });
  it("reports disabled RLS and missing bootstrap without writing or fixing them", async () => {
    const sql = database([
      [],
      [{ present: true }],
      [{ name: "001.sql" }],
      [{ present: false }],
      [{ count: 0 }],
      [],
    ]);
    const result = await inspectManagedSetup(
      sql,
      ["001.sql"],
      admin.BOOTSTRAP_USER_ID,
    );
    expect(result.filter((c) => c.status === "blocked")).toHaveLength(3);
    expect(
      sql.statements.slice(1).every((s) => s.text.trim().startsWith("select")),
    ).toBe(true);
  });
});
