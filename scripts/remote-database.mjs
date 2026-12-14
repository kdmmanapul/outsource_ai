export function databaseUrl(env, kind) {
  if (!["development", "test"].includes(env.APP_ENV))
    throw new Error(
      "APP_ENV must be development or test. Production access is excluded from these scripts.",
    );
  const test = kind === "test";
  const value = test ? env.TEST_DATABASE_URL : env.DATABASE_URL;
  const expected = test
    ? env.TEST_DATABASE_HOST
    : env.DEVELOPMENT_DATABASE_HOST;
  if (!value || !expected)
    throw new Error(
      `Configure ${test ? "TEST_DATABASE_URL and TEST_DATABASE_HOST" : "DATABASE_URL and DEVELOPMENT_DATABASE_HOST"}`,
    );
  const url = new URL(value);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== expected ||
    !url.password ||
    !url.username ||
    /prod/i.test(url.hostname)
  )
    throw new Error(
      "Database guard rejected the connection. Use an explicitly named isolated remote environment.",
    );
  if (test && value === env.DATABASE_URL)
    throw new Error("Tests require a separate isolated database URL");
  if (
    env.DATABASE_ENVIRONMENT_CONFIRMATION !==
    `isolated-${test ? "test" : "development"}`
  )
    throw new Error(
      "Set DATABASE_ENVIRONMENT_CONFIRMATION to isolated-development or isolated-test only after verifying the project in Supabase.",
    );
  return value;
}
