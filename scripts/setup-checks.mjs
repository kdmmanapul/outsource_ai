import { readEnvironment } from "@outreach/config";
import { databaseUrl } from "./remote-database.mjs";
const missing = (env, names) =>
  names.filter(
    (key) => !env[key]?.trim() || /^(YOUR_|REPLACE_|EXISTING_)/i.test(env[key]),
  );
const projectFromWeb = (env) => {
  try {
    return new URL(env.SUPABASE_URL).hostname.match(
      /^([a-z0-9]+)\.supabase\.co$/,
    )?.[1];
  } catch {
    return undefined;
  }
};
function projectFromDatabase(env) {
  try {
    const url = new URL(env.DATABASE_URL);
    return (
      url.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/)?.[1] ??
      (/\.pooler\.supabase\.com$/.test(url.hostname)
        ? decodeURIComponent(url.username).split(".")[1]
        : undefined)
    );
  } catch {
    return undefined;
  }
}
export function inspectSetup(
  { web = {}, admin = {}, worker = {} },
  includeWorker = false,
) {
  const checks = [];
  const add = (name, ok, detail) =>
    checks.push({ name, status: ok ? "ready" : "blocked", detail });
  const webMissing = missing(web, [
    "APP_ENV",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
  ]);
  if (webMissing.length)
    add(
      "Web configuration",
      false,
      `Fill ${webMissing.join(", ")} in web_app/.env.local.`,
    );
  else {
    try {
      readEnvironment({ ...web, NODE_ENV: "development" });
      add(
        "Web configuration",
        true,
        "Required values are valid locally; hosted access has not been checked.",
      );
    } catch {
      add(
        "Web configuration",
        false,
        "Use development APP_ENV, a valid HTTPS URL and a publishable/anon key. Secret/service-role keys are rejected.",
      );
    }
  }
  const adminMissing = missing(admin, [
    "APP_ENV",
    "DATABASE_URL",
    "DEVELOPMENT_DATABASE_HOST",
    "DATABASE_ENVIRONMENT_CONFIRMATION",
  ]);
  if (adminMissing.length)
    add(
      "Database administration",
      false,
      `Fill ${adminMissing.join(", ")} in .env. Confirm this is an isolated development project before setting the acknowledgement.`,
    );
  else {
    try {
      if (admin.APP_ENV !== "development")
        throw new Error("Use a declared development target");
      databaseUrl(admin, "development");
      add(
        "Database administration",
        true,
        "Local connection guard accepts the declared development target; actual project isolation needs operator verification.",
      );
    } catch {
      add(
        "Database administration",
        false,
        "Check APP_ENV, exact database host, URL credentials and isolated-development acknowledgement. No connection was attempted.",
      );
    }
  }
  const webRef = projectFromWeb(web),
    dbRef = projectFromDatabase(admin);
  if (webRef && dbRef)
    add(
      "Project consistency",
      webRef === dbRef,
      webRef === dbRef
        ? "Standard web/database project references match."
        : "Web and administrator connections name different Supabase projects.",
    );
  else
    checks.push({
      name: "Project consistency",
      status: "manual",
      detail:
        "Verify the web URL and database username/project reference belong to the same isolated project; custom/unknown connection formats cannot be matched automatically.",
    });
  add(
    "Initial operator UUID",
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      admin.BOOTSTRAP_USER_ID ?? "",
    ),
    "Set BOOTSTRAP_USER_ID in .env to the existing Supabase Auth operator UUID. This does not create an Auth user.",
  );
  if (includeWorker) {
    const absent = missing(worker, [
      "APP_ENV",
      "WORKER_ENVIRONMENT_CONFIRMATION",
      "WORKER_DATABASE_URL",
      "WORKER_DATABASE_HOST",
    ]);
    let valid = false;
    try {
      const url = new URL(worker.WORKER_DATABASE_URL);
      valid =
        worker.APP_ENV === "development" &&
        worker.WORKER_ENVIRONMENT_CONFIRMATION === "isolated-development" &&
        ["postgres:", "postgresql:"].includes(url.protocol) &&
        url.hostname === worker.WORKER_DATABASE_HOST &&
        /^outreach_worker_[a-z0-9_]+$/.test(
          decodeURIComponent(url.username).split(".")[0],
        ) &&
        !!url.password &&
        !/^(PASSWORD|ENCODED_PASSWORD)$/.test(url.password) &&
        !/DEV_HOST|YOUR_|prod/i.test(url.hostname);
    } catch {
      /* Missing/invalid worker values are reported without echoing input. */
    }
    add(
      "Optional dry-run worker",
      !absent.length && valid,
      "Fill servers/worker/.env with the dedicated isolated development login. Native execution does not require Trigger.dev.",
    );
  }
  return checks;
}
export async function inspectManagedSetup(sql, expectedMigrations, userId) {
  return sql.begin(async (tx) => {
    await tx`set transaction read only`;
    const [registry] =
      await tx`select to_regclass('public.schema_migrations') is not null as present`;
    if (!registry.present)
      return [
        {
          name: "Managed migrations",
          status: "blocked",
          detail:
            "Migration registry is absent. Verify the target, then run pnpm db:migrate.",
        },
      ];
    const applied = await tx`select name from public.schema_migrations`;
    const absent = expectedMigrations.filter(
      (name) => !applied.some((row) => row.name === name),
    );
    if (absent.length)
      return [
        {
          name: "Managed migrations",
          status: "blocked",
          detail: `Pending migration files: ${absent.join(", ")}. Run pnpm db:migrate after target verification.`,
        },
      ];
    const [user] =
      await tx`select exists(select 1 from auth.users where id=${userId}::uuid) as present`;
    const [member] =
      await tx`select count(*)::integer as count from public.organization_members where user_id=${userId}::uuid`;
    const policies =
      await tx`select relname,relrowsecurity from pg_catalog.pg_class where relnamespace='public'::regnamespace and relname in ('organizations','organization_members','companies','contacts','campaigns','research_observations','messages','replies','opportunities','payments','audit_logs','erasure_tombstones','sequence_enrollments','job_runs','job_attempts')`;
    const rls =
      policies.length === 15 && policies.every((row) => row.relrowsecurity);
    return [
      {
        name: "Managed migrations",
        status: "ready",
        detail:
          "All current migration filenames are recorded. This is not a schema-drift or functional verification.",
      },
      {
        name: "Managed operator",
        status: user.present ? "ready" : "blocked",
        detail: user.present
          ? "Configured Auth user exists; no email/password was read."
          : "Create the internal Auth user and update BOOTSTRAP_USER_ID.",
      },
      {
        name: "Managed membership",
        status: member.count > 0 ? "ready" : "blocked",
        detail:
          member.count > 0
            ? "The operator has organization membership."
            : "After confirming the intended project/user, run pnpm db:bootstrap once for the first organization.",
      },
      {
        name: "Managed RLS flags",
        status: rls ? "ready" : "blocked",
        detail: rls
          ? "Expected tables have RLS enabled. Authorization and authenticated browser tests are still required."
          : "Expected tables or their RLS flags are missing. Review migration state.",
      },
    ];
  });
}
