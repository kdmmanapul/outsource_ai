import { describe, it, expect } from "vitest";
import { readEnvironment } from "./env";
describe("environment guard", () => {
  const env = {
    APP_ENV: "development",
    SUPABASE_URL: "https://dev.example.test",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture_not_a_real_key",
  };
  it("accepts an explicit development configuration", () =>
    expect(readEnvironment(env).APP_ENV).toBe("development"));
  it("rejects development using a declared production environment", () =>
    expect(() =>
      readEnvironment({
        ...env,
        APP_ENV: "production",
        NODE_ENV: "development",
      }),
    ).toThrow());
  it("rejects insecure service URLs and missing configuration", () => {
    expect(() =>
      readEnvironment({ ...env, SUPABASE_URL: "http://example.test" }),
    ).toThrow();
    expect(() => readEnvironment({})).toThrow();
  });
  it("rejects modern secret keys and legacy service-role JWTs", () => {
    const key = (role: string) =>
      `fixture.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.fixture-signature`;
    expect(() =>
      readEnvironment({
        ...env,
        SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture_not_a_real_key",
      }),
    ).toThrow();
    expect(() =>
      readEnvironment({
        ...env,
        SUPABASE_PUBLISHABLE_KEY: " sb_secret_fixture_not_a_real_key ",
      }),
    ).toThrow();
    expect(() =>
      readEnvironment({
        ...env,
        SUPABASE_PUBLISHABLE_KEY: key("service_role"),
      }),
    ).toThrow();
    expect(
      readEnvironment({ ...env, SUPABASE_PUBLISHABLE_KEY: key("anon") })
        .APP_ENV,
    ).toBe("development");
  });
});
