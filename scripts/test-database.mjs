import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { databaseUrl } from "./remote-database.mjs";
const sql = postgres(databaseUrl(process.env, "test"), {
  max: 1,
  ssl: "require",
  onnotice: () => {},
});
try {
  for (const file of ["isolation.sql", "sequences.sql"])
    await sql.unsafe(
      await readFile(
        new URL(`../tests/database/${file}`, import.meta.url),
        "utf8",
      ),
    );
  console.log(
    "Database isolation and acquisition checks passed (rolled back).",
  );
} finally {
  await sql.end();
}
