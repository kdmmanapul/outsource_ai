# Managed development setup

1. Create a dedicated Supabase **development** project; record its project reference. Keep production separate. Confirm costs/plan in the dashboard before purchasing anything. Disable public sign-ups in Authentication settings. Provision the initial operator using Supabase Auth dashboard; do not add application self-registration.
2. Copy root `.env.example` to `.env` for administration scripts, and separately copy `web_app/.env.example` to `web_app/.env.local` for Next. For the web copy only `APP_ENV=development`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. Never put `DATABASE_URL` or a service-role key in the web environment. Use the publishable/anon key with RLS, not an admin key.
3. In `.env`, enter the development direct or session-pooler Postgres connection string from Supabase. Require TLS. Set `DEVELOPMENT_DATABASE_HOST` to its exact hostname and `DATABASE_ENVIRONMENT_CONFIRMATION=isolated-development` only after checking the project. Host checks cannot prove a Supabase pooler's project identity: verify its username/project reference as well. Configuration cannot discover whether a mislabeled URL is production.
4. Run `pnpm db:migrate`. Migrations are sorted, transactional, recorded and serialized by an advisory lock. Do not use the Docker-dependent local Supabase stack.
5. Set `BOOTSTRAP_USER_ID` to the existing Auth user UUID and run `pnpm db:bootstrap`. This creates Kodastra, its membership and the five requested paused campaigns. It creates no fake prospects, outreach or financial records. The command refuses users with existing memberships. Additional organizations/members require deliberate administrator provisioning.
6. Restart `pnpm dev`, sign in, and import a small CSV. Required headers are `name,email,company,domain`; optional `role,country`. Preview and confirm. Assign a campaign, enter sourced evidence, inspect score, draft, activate campaign, review/approve, and record a dry run. Record an interested reply and track the resulting opportunity/contract/payment.

For persisted scheduling and independent execution, follow the [dry-run worker runbook](worker.md). Apply all current migrations before opening the updated app; its queries require the sequence/job tables.

## Isolated remote tests

Create a separate test project and apply the migrations there with development acknowledgement during setup. Then set `TEST_DATABASE_URL`, `TEST_DATABASE_HOST`, `APP_ENV=test`, and `DATABASE_ENVIRONMENT_CONFIRMATION=isolated-test`. The test URL must differ from DATABASE_URL. Run `pnpm test:database`. All fixtures use `.test` domains and are rolled back. Never target production. PGlite tests alone do not verify hosted RLS/PostgREST.

Before production regenerate database types from the configured Supabase schema (CLI remote `gen types typescript --project-id <ref>`, requiring an authorized access token), review the result against public package contracts, and run hosted isolation/auth tests. Current types are explicitly hand-maintained.

## Credential handling

Keep local environment files untracked. Store deployment secrets in Vercel and future worker-provider secret stores. Rotate compromised credentials and invalidate affected sessions. Logs record operation/code/correlation IDs, not message bodies or raw addresses. The app authenticates every mutation with `getUser`; Supabase controls password rate limiting and session revocation. Apply the same invitation-only Auth settings to every environment.
