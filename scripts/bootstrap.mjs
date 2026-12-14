import postgres from "postgres";
import { databaseUrl } from "./remote-database.mjs";
const user = process.env.BOOTSTRAP_USER_ID;
if (
  !user ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user)
)
  throw new Error(
    "Set BOOTSTRAP_USER_ID to an existing Supabase Auth user UUID.",
  );
const sql = postgres(databaseUrl(process.env, "development"), {
  max: 1,
  ssl: "require",
});
const campaigns = [
  [
    "Production Readiness and Codebase Rescue",
    "Evidence-backed production readiness, audits and engineering support for founders requesting help.",
    50000,
    300000,
  ],
  [
    "Agency Partnerships",
    "White-label development and engineering capacity for agencies. Indicative prices are monthly.",
    100000,
    500000,
  ],
  [
    "Business Automation",
    "Custom software and AI integrations for identifiable repetitive business workflows.",
    100000,
    500000,
  ],
  [
    "Website Modernization",
    "Responsive redevelopment, lead capture and performance improvements supported by evidence.",
    75000,
    300000,
  ],
  [
    "Startup MVP Development",
    "SaaS MVPs, custom applications and technical execution for early-stage founders.",
    300000,
    750000,
  ],
];
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(603172654)`;
    const users = await tx`select id from auth.users where id=${user}::uuid`;
    if (!users.length)
      throw new Error(
        "User not found. Provision the user in Supabase Auth first.",
      );
    const existing =
      await tx`select organization_id from public.organization_members where user_id=${user}::uuid`;
    if (existing.length)
      throw new Error(
        "User already belongs to an organization; no bootstrap changes made.",
      );
    const [org] =
      await tx`insert into public.organizations(name) values ('Kodastra') returning id`;
    await tx`insert into public.organization_members(organization_id,user_id) values(${org.id},${user}::uuid)`;
    for (const [name, offer, min, max] of campaigns)
      await tx`insert into public.campaigns(organization_id,name,offer,min_price_minor,max_price_minor) values(${org.id},${name},${offer},${min},${max})`;
  });
  console.log(
    "Kodastra organization, membership and five paused campaigns created. No prospects, messages or financial records seeded.",
  );
} finally {
  await sql.end();
}
