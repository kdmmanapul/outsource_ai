import { readFile, readdir } from "node:fs/promises";
import postgres from "postgres";
import { databaseUrl } from "./remote-database.mjs";
const sql = postgres(databaseUrl(process.env, "development"), {
  max: 1,
  ssl: "require",
  onnotice: () => {},
});
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(603172654)`;
    await tx`create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    await tx`revoke all on public.schema_migrations from anon,authenticated`;
    const files = (
      await readdir(
        new URL("../infrastructure/supabase/migrations/", import.meta.url),
      )
    )
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const name of files) {
      const existing =
        await tx`select name from public.schema_migrations where name=${name}`;
      if (existing.length) continue;
      const body = await readFile(
        new URL(
          `../infrastructure/supabase/migrations/${name}`,
          import.meta.url,
        ),
        "utf8",
      );
      await tx.unsafe(body);
      await tx`insert into public.schema_migrations(name) values(${name})`;
      console.log(`Applied ${name}`);
    }
  });
} finally {
  await sql.end();
}
