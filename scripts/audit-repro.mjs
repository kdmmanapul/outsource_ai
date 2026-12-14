// Read-only audit reproductions: fictional local data and an ephemeral database.
// No environment files, remote connections or provider calls.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  applyDeskCommand,
  emptyDesk,
} from "../packages/core/src/client-desk.ts";

const context = () => ({ id: randomUUID(), now: "2026-12-15T00:00:00.000Z" });
let state = applyDeskCommand(
  emptyDesk,
  {
    type: "add",
    input: {
      name: "Audit fixture",
      business: "Fictional business",
      sourceUrl: "https://example.test/request",
      contactRoute: "Manual",
      request: "A fictional website request for the audit.",
      budgetMinor: null,
      verified: false,
      deadline: "",
      nextDate: "",
      nextAction: "",
    },
  },
  context(),
);
const leadId = state.leads[0].id;
for (let i = 0; i < 199; i++)
  state = applyDeskCommand(
    state,
    { type: "note", leadId, text: `Fixture ${i}` },
    context(),
  );
assert.equal(state.leads[0].activity.length, 200);
assert.throws(
  () =>
    applyDeskCommand(
      state,
      { type: "archive", leadId, archived: true },
      context(),
    ),
  /activity limit/,
);
assert.throws(
  () =>
    applyDeskCommand(
      state,
      { type: "stage", leadId, stage: "lost" },
      context(),
    ),
  /activity limit/,
);
console.log(
  "CONFIRMED: a lead at 200 activities cannot be archived or closed.",
);

const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;`);
  const dir = new URL(
    "../infrastructure/supabase/migrations/",
    import.meta.url,
  );
  for (const name of (await readdir(dir))
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(await readFile(new URL(name, dir), "utf8"));
  const user = randomUUID(),
    org = randomUUID();
  await db.query("insert into auth.users values ($1)", [user]);
  await db.query(
    "insert into public.organizations(id,name) values ($1,'Audit fixture')",
    [org],
  );
  await db.query("insert into public.organization_members values ($1,$2)", [
    org,
    user,
  ]);
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  const command = async (operation, payload, rpc = "acquisition_command") =>
    db.query(`select public.${rpc}($1::uuid,$2::text,$3::jsonb)`, [
      org,
      operation,
      JSON.stringify(payload),
    ]);
  const prospect = {
    name: "Fixture",
    email: "erased@example.test",
    company: "Fixture",
    domain: "example.test",
  };
  await command("import", { rows: [prospect] });
  const contact = (await db.query("select id from public.contacts")).rows[0].id;
  await command("reply", {
    contactId: contact,
    eventId: "audit-reply",
    body: "Interested",
    classification: "interested",
  });
  const opportunity = (await db.query("select id from public.opportunities"))
    .rows[0].id;
  const terms = {
    id: opportunity,
    stage: "contract_signed",
    value: 200000,
    currency: "USD",
    nextAction: "",
    contract: "fixture-contract-A",
  };
  await command("opportunity", terms);
  await command("payment", {
    opportunityId: opportunity,
    amount: 100000,
    currency: "USD",
    reference: "audit-future",
    collectedAt: "2099-01-01T00:00:00Z",
  });
  const future = (
    await db.query(
      "select count(*)::int as n from public.payments where collected_at > now() and status='collected'",
    )
  ).rows[0].n;
  assert.equal(future, 1);
  console.log("CONFIRMED: a payment dated 2099 is stored as collected.");
  await command("opportunity", {
    ...terms,
    value: 100,
    currency: "EUR",
    contract: "fixture-contract-B",
  });
  const mismatch = (
    await db.query(
      "select p.currency as receipt_currency,o.currency as contract_currency,o.contract_reference,o.value_minor,p.amount_minor from public.payments p join public.opportunities o on o.id=p.opportunity_id",
    )
  ).rows[0];
  assert.equal(mismatch.receipt_currency, "USD");
  assert.equal(mismatch.contract_currency, "EUR");
  assert.equal(mismatch.contract_reference, "fixture-contract-B");
  console.log(
    "CONFIRMED: collected USD receipt remains linked to a rewritten EUR contract with a lower value and different reference.",
  );
  await command("erase_contact", { contactId: contact }, "review_command");
  await command("import", {
    rows: [{ ...prospect, email: ` ${prospect.email} ` }],
  });
  const reimport = (
    await db.query(
      "select count(*)::int as n from public.contacts where not suppressed and trim(email)='erased@example.test'",
    )
  ).rows[0].n;
  assert.equal(reimport, 1);
  console.log(
    "CONFIRMED: direct authenticated RPC with whitespace around an erased email bypasses the tombstone and creates an unsuppressed contact.",
  );
} finally {
  await db.close();
}
