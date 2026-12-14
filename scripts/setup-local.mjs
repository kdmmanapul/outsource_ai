import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const flags = process.argv.slice(2).filter((v) => v !== "--");
if (flags.some((v) => v !== "--worker"))
  throw new Error("Use pnpm setup:local [--worker]");
const files = [
  [
    ".env",
    "# Development database administration only. Fill privately; never commit.\nAPP_ENV=development\nDATABASE_URL=\nDEVELOPMENT_DATABASE_HOST=\nDATABASE_ENVIRONMENT_CONFIRMATION=\nBOOTSTRAP_USER_ID=\n",
  ],
  [
    "web_app/.env.local",
    await readFile(new URL("../web_app/.env.example", import.meta.url), "utf8"),
  ],
];
if (flags.includes("--worker"))
  files.push([
    "servers/worker/.env",
    await readFile(
      new URL("../servers/worker/.env.example", import.meta.url),
      "utf8",
    ),
  ]);
for (const [relative, body] of files) {
  const path = new URL(`../${relative}`, import.meta.url);
  try {
    await writeFile(path, body, { flag: "wx", mode: 0o600 });
    console.log(`Created ${relative} (values still required).`);
  } catch (error) {
    if (error.code === "EEXIST") console.log(`Preserved existing ${relative}.`);
    else
      throw new Error(
        `Cannot create ${relative}. Check directory permissions.`,
      );
  }
}
console.log(
  `Fill the files locally, then run pnpm check:setup. No network request or database change was made. See ${fileURLToPath(new URL("../guide.md", import.meta.url))}`,
);
