import { readFile, readdir } from "node:fs/promises";
import { parseEnv } from "node:util";
import postgres from "postgres";
import { inspectSetup, inspectManagedSetup } from "./setup-checks.mjs";
import { databaseUrl } from "./remote-database.mjs";
const flags = process.argv.slice(2).filter((v) => v !== "--");
if (flags.some((v) => !["--database", "--worker"].includes(v)))
  throw new Error("Use pnpm check:setup [--database] [--worker]");
async function envFile(path) {
  try {
    return parseEnv(
      await readFile(new URL(`../${path}`, import.meta.url), "utf8"),
    );
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw new Error(`Cannot read ${path}; check the file locally.`);
  }
}
const [web, admin, worker] = await Promise.all([
  envFile("web_app/.env.local"),
  envFile(".env"),
  envFile("servers/worker/.env"),
]);
const checks = inspectSetup({ web, admin, worker }, flags.includes("--worker"));
if (flags.includes("--database")) {
  if (checks.some((c) => c.status === "blocked"))
    checks.push({
      name: "Read-only database inspection",
      status: "blocked",
      detail:
        "Resolve local configuration blockers first. No connection was attempted.",
    });
  else {
    let sql;
    try {
      sql = postgres(databaseUrl(admin, "development"), {
        max: 1,
        ssl: "require",
        connect_timeout: 10,
        connection: { statement_timeout: 10000 },
        onnotice: () => {},
      });
      const migrations = (
        await readdir(
          new URL("../infrastructure/supabase/migrations/", import.meta.url),
        )
      )
        .filter((f) => f.endsWith(".sql"))
        .sort();
      checks.push(
        ...(await inspectManagedSetup(
          sql,
          migrations,
          admin.BOOTSTRAP_USER_ID,
        )),
      );
    } catch {
      checks.push({
        name: "Read-only database inspection",
        status: "blocked",
        detail:
          "Connection or read-only inspection failed. Check the isolated project, TLS, credentials, grants and migration state. Credential/provider error text is intentionally hidden.",
      });
    } finally {
      if (sql) {
        try {
          await sql.end({ timeout: 5 });
        } catch {
          checks.push({
            name: "Database connection shutdown",
            status: "blocked",
            detail:
              "Connection did not close cleanly. Review local networking without sharing credentials.",
          });
        }
      }
    }
  }
}
for (const c of checks)
  console.log(`[${c.status.toUpperCase()}] ${c.name}: ${c.detail}`);
console.log(
  "Values, connection strings and secrets are never printed. Local validation alone does not verify authentication, outreach or production readiness.",
);
if (checks.some((c) => c.status === "blocked")) process.exitCode = 1;
