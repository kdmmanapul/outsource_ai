# OutreachAI engineering

A private acquisition operations workspace for Kodastra. Current milestone: a persisted **manual** acquisition workflow with durable **dry-run** sequences. Automated enrichment, AI generation and live email are not implemented. See [status](docs/status.md).

For the complete setup, operator workflow, architecture explanation and troubleshooting, start with [guide.md](guide.md).

For switching between devices, see [phone and desktop development](docs/runbooks/phone-and-desktop.md). Current findings and release limitations are in the [2026-12-15 audit](docs/audits/2026-12-15-codebase.md).

## Run locally

For an existing development Supabase project, run `pnpm setup:local`, fill the separate private files it creates, then run `pnpm check:setup`. Existing files are preserved. `pnpm check:setup --database` adds explicit read-only hosted checks after local configuration passes. See [the setup guide](guide.md#4-set-up-managed-supabase-development).

Requirements: native Node **26.14.0 LTS** and **pnpm 9.15.0**. No Docker or WSL.

```text
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. Without Supabase configuration the app presents setup instructions, not demo records. For sign-in and persistence follow [managed development setup](docs/runbooks/setup.md). Do not paste credentials into chat or commit them.

The optional Workroom is an isometric virtual office with labeled role avatars, desks, a meeting nook, pan/zoom and a movable visitor. Queue/status labels use actual loaded records; avatar presence and visitor movement are visual only. Before configuration, open the [development preview](http://localhost:3000/workroom-preview); it contains no organization data and is unavailable outside development.

Normal use is simple: follow the suggested next action, select avatars to inspect queues, and use Explore office only for camera/visitor controls. Prices are entered in dollars, not cents; storage still uses integer minor units. The first usable business flow is import → evidence → draft → review, with manual reply and receipt tracking after the managed project is connected.

```text
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm format:check
```

`pnpm test` includes deterministic domain tests and actual SQL migration/workflow tests in embedded PostgreSQL (PGlite). This is not a substitute for remote Supabase verification. `pnpm test:database` uses a separately configured isolated managed test database and rolls fixtures back. The setup browser test expects no configured Supabase environment.

## Boundaries

`web_app/`: App Router, auth, server actions and operations features. `packages/core/`: normalization, qualification, dispatch rules, sequence date arithmetic and cash accounting. `packages/database/`: migration-aligned hand-maintained types and SQL tests. `packages/config/`: environment guard. `infrastructure/`: schema and RLS. `scripts/`: native managed-database commands. `docs/`: decisions, status and runbooks.

`servers/worker/` owns independent dry-run execution. `pnpm worker:once` runs a bounded native Node batch; `pnpm worker:dev` starts the pinned Trigger.dev CLI after configuration. Both require an isolated database and limited worker login. Follow the [worker runbook](docs/runbooks/worker.md). No cloud schedule is automatically activated and no real email is sent. This is a standalone engineering repository; the business root remains outside it.

Current provider credentials: Supabase project URL, publishable key, and direct/pooler Postgres credentials for migration/bootstrap only. The web app does not use database-admin credentials. Future provider setup is tracked in [integration decisions](docs/integrations/providers.md).
