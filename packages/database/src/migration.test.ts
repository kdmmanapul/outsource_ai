import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { it, expect } from "vitest";
it("applies the actual migration and enforces PostgreSQL isolation and workflow transactions", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`,
    );
    const dir = new URL(
      "../../../infrastructure/supabase/migrations/",
      import.meta.url,
    );
    for (const file of (await readdir(dir)).sort())
      await db.exec(await readFile(new URL(file, dir), "utf8"));
    await db.exec(
      await readFile(
        new URL("../../../tests/database/isolation.sql", import.meta.url),
        "utf8",
      ),
    );
    await db.exec(
      await readFile(
        new URL("../../../tests/database/sequences.sql", import.meta.url),
        "utf8",
      ),
    );
    const result = await db.query<{ count: number }>(
      "select count(*)::int as count from public.organizations",
    );
    expect(result.rows[0].count).toBe(0);
  } finally {
    await db.close();
  }
}, 30000);
