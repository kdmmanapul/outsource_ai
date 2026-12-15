# Render web deployment

The repository-root `render.yaml` defines one native Node web service. It uses the free plan, `main`, Node 26.14.0 and pnpm 9.15.0. Automatic deploys are disabled. No Render Postgres database, worker, cron, migration or bootstrap command is included. Supabase remains the external PostgreSQL/Auth provider. This file prepares deployment; no Render service has been created or deployed by adding it.

## What will be available

Render runs the production Next.js server. The authenticated Supabase workspace is at `/`; without configuration it shows setup instructions. Hosted Auth/RLS and persisted workflows still require verification against the chosen Supabase project.

**Discovery, the browser-local lead desk, Settings walkthrough, examples and Workroom preview currently require development mode. They render Next.js not-found responses in production, including `/api/discovery` and `/dashboard-preview/settings/guide`.** This Blueprint does not remove those guards or run a development server on the public web. To deploy those features, first add authenticated production routes, organization-scoped persistence where appropriate, and access/abuse controls for discovery. Configuring Render or Supabase alone does not perform that integration or sync existing browser-local leads.

## Create the service when deployment is authorized

1. In Render, create a Blueprint linked to `kdmmanapul/outsource_ai`, using `render.yaml` on `main`. Leave Root Directory at the repository root, not `web_app`; the build needs all workspace packages and the root lockfile.
2. Review the free-plan limits and selected service settings before creating it. An existing service's plan is not changed merely by editing this file. Cold starts and availability depend on the Render plan. Do not purchase an upgrade automatically.
3. Supply `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` securely in Render. They must belong to the same intended Supabase project. Use its publishable/legacy anon key, never a service-role key. The Blueprint supplies `APP_ENV=production` and `NODE_ENV=production` for the production server.
4. Keep database administration, test and worker credentials out of the web service. Apply authorized migrations/operator provisioning separately to an independently verified isolated project, following the setup runbook; those scripts reject production targets. This Blueprint does not authorize or automate production database changes.
5. Add the actual Render/custom app URL to the intended project's Supabase Auth Site URL/redirect configuration as needed. Disable public sign-ups and provision the internal operator. Do not invent a Render URL before the service exists.
6. Review deployment gates in [deployment and recovery](deployment.md), then explicitly deploy from Render. The initial Blueprint creation/deploy still needs review even though automatic deploys are off.

## Build and startup

Node 26 no longer bundles Corepack. The build therefore installs pinned pnpm into the ignored project-local `.render-tools` directory using npm, then installs the workspace with `--frozen-lockfile --prod=false`. Keeping development dependencies during build supplies TypeScript and the build toolchain even with `NODE_ENV=production`. The local pnpm executable remains in the deployment artifact, so startup needs no global install or package-manager download.

The build uses `pnpm build`, which targets the web package. Startup runs the package's existing `next start` command, binds to `0.0.0.0` and uses Render's assigned `PORT`. Do not set a fixed port or change `NODE_ENV` to expose preview routes. Confirm Render can provision the pinned Node version rather than lowering the repository's engine requirement silently.

## Verify and recover

- Wait for the root HTTP health check and confirm the sign-in page. This proves the web process responds; it does not prove database health, membership isolation or source availability.
- Verify authorized sign-in, organization membership, a persisted record and sign-out against the selected Supabase project. Repeat the relevant hosted security/integration checks before a production release.
- Expect not-found views from the development-only pages above; streamed Next.js pages can have HTTP 200 while carrying a not-found digest and noindex metadata. The discovery API returns HTTP 404. Their continued absence is a known implementation boundary, not a successful production discovery deployment.
- Use Render's reviewed deployment rollback for application code. Do not reverse or delete applied SQL migrations; follow the database recovery runbook.

Local command/startup validation does not establish successful Render provisioning, deployment, billing, authentication or hosted database access. The official Blueprint schema endpoint could not be fetched from the current Cloud network; Render's own Blueprint validation must still run during import.
