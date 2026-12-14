import { describe, it, expect } from "vitest";
import { databaseUrl } from "./remote-database.mjs";
const env = {
  APP_ENV: "development",
  DATABASE_URL: "postgres://user:password@dev.example.test/db",
  DEVELOPMENT_DATABASE_HOST: "dev.example.test",
  DATABASE_ENVIRONMENT_CONFIRMATION: "isolated-development",
};
describe("remote database safeguards", () => {
  it("accepts explicitly acknowledged isolated development configuration", () =>
    expect(databaseUrl(env, "development")).toBe(env.DATABASE_URL));
  it("refuses production environments, host mismatches and missing acknowledgement", () => {
    for (const change of [
      { APP_ENV: "production" },
      { DEVELOPMENT_DATABASE_HOST: "other.example.test" },
      { DATABASE_ENVIRONMENT_CONFIRMATION: "" },
      {
        DATABASE_URL: "postgres://user:password@production.example.test/db",
        DEVELOPMENT_DATABASE_HOST: "production.example.test",
      },
    ])
      expect(() => databaseUrl({ ...env, ...change }, "development")).toThrow();
  });
  it("requires a distinct isolated test connection", () => {
    expect(() =>
      databaseUrl(
        {
          ...env,
          TEST_DATABASE_URL: env.DATABASE_URL,
          TEST_DATABASE_HOST: env.DEVELOPMENT_DATABASE_HOST,
          DATABASE_ENVIRONMENT_CONFIRMATION: "isolated-test",
        },
        "test",
      ),
    ).toThrow();
    const test = {
      ...env,
      APP_ENV: "test",
      TEST_DATABASE_URL: "postgres://user:password@test.example.test/db",
      TEST_DATABASE_HOST: "test.example.test",
      DATABASE_ENVIRONMENT_CONFIRMATION: "isolated-test",
    };
    expect(databaseUrl(test, "test")).toBe(test.TEST_DATABASE_URL);
  });
});
