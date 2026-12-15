# OutreachAI: setup, operation, and development guide

This guide explains the current implementation and how to set it up. It is intended for the Kodastra operator running the product and the engineer maintaining it.

For continuing development across your phone and PC, follow [the phone/desktop runbook](docs/runbooks/phone-and-desktop.md). Before hosted use, review the [current codebase audit](docs/audits/2026-12-15-codebase.md); its confirmed issues remain open.

**Current release:** manual acquisition operations with persistent dry-run sequences. The application does not yet discover prospects through external APIs, generate AI research/messages, send email, synchronize a mailbox, or book meetings automatically. Successful dry runs are simulations, not delivered messages.

For the current delivery record and remaining work, see [implementation status](docs/status.md). Engineering conventions remain in [AGENTS.md](AGENTS.md); this guide does not replace them.

### Dashboard, automation and account previews

**Bring the researched leads into your desk:** open `/dashboard-preview/examples`, select a request and choose **Add to my leads**, then **Open saved lead**. The import keeps the request, source and research limitations, starts it as a new unverified lead, and leaves unknown budgets unknown. It does not copy sample outreach history. Duplicate requests (including archived leads) open the saved record instead of creating another. Published monthly ranges stay in the request notes rather than becoming a fixed project price. Original posts are not rechecked automatically.

**Start a working day:** select **Today** (`/dashboard-preview?tab=today`). The queue suggests one task per active lead, prioritizing overdue and current-day actions, followed by source checks, proposals, starting-payment checks, drafting and next-action scheduling. Use each row's button to open the relevant form or record. Search/stage/budget filters apply to this view too. Future dates stay in Follow-ups, closed/archived leads do not generate tasks, and no notification or message is sent by opening the queue.

**Set your usual proposal:** go to **Accounts & settings → Customize proposal defaults**. Save scope/revision allowance, exclusions, price, starting-payment percentage, timeline and payment terms. New proposals start from those values; revisions start from their earlier version, and changing defaults never rewrites an existing proposal. Defaults save in the same local workspace and backup. A fresh workspace restores backed-up defaults; merging into an already configured desk preserves its settings.

The main `/dashboard-preview` route is now a **working local client desk**. Open it in the same browser/origin to return to your saved records. Add a lead using its source request URL; an email is optional. You can edit/archive/restore leads, compose and copy an outreach draft, record messages/replies, set dated next actions, move pipeline stages, build versioned proposals, copy/download proposal text, record acceptance with a signed-contract reference and manually record received USD payments. Won/lost stages never create revenue. A recorded reply, acceptance, archive or closed stage clears pending follow-ups; set a new action explicitly if needed.

Records are stored in IndexedDB **on this browser and device only**, separate from Supabase and the example data. Use **Export backup** regularly and before clearing browser data. **Import backup** validates and previews a merge; identical records are skipped and conflicts block the import instead of overwriting records. Stale edits from another tab are rejected; close and reopen the form before retrying. No messages are sent and no clients are charged. Refunds, receipt editing, multi-currency accounting, PDF export and cloud sync are not included.

The desk supports up to 500 leads and a 2 MB validated backup payload, with bounded proposal, activity and receipt history. Search/filter/view selection is reflected in the URL and survives reload. Follow-up dates use the Asia/Manila calendar. Proposal money uses the same exact decimal-to-integer-cent rules as the private workspace. The earlier dashboard examples are now at `/dashboard-preview/examples` and do not populate your working records.

While `pnpm dev` is running, its navigation also includes **Automation** (`/dashboard-preview/automation`) and **Accounts & settings** (`/dashboard-preview/settings`). These routes, the local desk and the example dashboard are unavailable in production.

Automation lets you choose a channel, proposed daily email cap and follow-up gaps. **Save local plan** remembers those non-secret preferences in this browser; it does not schedule jobs or change the private workspace. **Run local rehearsal** shows a blocked result unless you select a fictional approved email recipient. With that fixture it illustrates steps on day 0 and the configured gaps; every result reports zero emails sent. Reddit/Facebook remain manual channels. This is separate from the persisted dry-run worker described later in this guide.

Accounts & settings shows local Supabase configuration readiness, workspace setup/sign-in, and the missing email and AI integrations. Reddit/Facebook links open the providers' own login pages; they do not authorize this app. There are no password/API-key inputs. No sender has been chosen. Live sending, secure provider connection/storage, reply synchronization and delivery safeguards still need implementation and verification before outreach can be enabled.

The top-right light/dark switch remembers its choice throughout these development routes. Example-page edits and shortlisting remain session-only; theme and saved preview-plan preferences persist in browser cookies. Working-desk records persist separately in IndexedDB.

## Contents

1. [What you are setting up](#1-what-you-are-setting-up)
2. [Prerequisites and workspace](#2-prerequisites-and-workspace)
3. [Install and preview locally](#3-install-and-preview-locally)
4. [Set up managed Supabase development](#4-set-up-managed-supabase-development)
5. [Complete the first acquisition workflow](#5-complete-the-first-acquisition-workflow)
6. [Set up and run the dry-run worker](#6-set-up-and-run-the-dry-run-worker)
7. [Understand how the system works](#7-understand-how-the-system-works)
8. [Testing and routine development](#8-testing-and-routine-development)
9. [Deployment and environment separation](#9-deployment-and-environment-separation)
10. [Troubleshooting](#10-troubleshooting)
11. [Operating limits and next implementation steps](#11-operating-limits-and-next-implementation-steps)
12. [Reference documents](#12-reference-documents)

## 1. What you are setting up

OutreachAI is a private acquisition workspace for Kodastra. The intended business outcome is collected revenue attributable to acquisition work. The current implementation lets an operator record that work without claiming that automation or sales results already exist.

| Component                                              | Responsibility                                                                                    | Required now?                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Next.js web app                                        | Sign-in, prospects, evidence, campaigns, approval, replies, pipeline, receipts, sequence controls | Yes, for operator use                |
| Supabase Cloud                                         | PostgreSQL persistence and operator authentication                                                | Yes, for sign-in and saved records   |
| Native worker                                          | Execute a bounded batch of scheduled simulations                                                  | Only for scheduled dry-run execution |
| Trigger.dev development runner                         | Optionally invoke the same workload through a managed service                                     | No; native batches work without it   |
| AI, discovery, sender, meeting, notification providers | Future automation                                                                                 | Not implemented/configured           |

There are three independent credential boundaries:

| File                  | Used by                     | Contents                                                                                          |
| --------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- |
| `web_app/.env.local`  | Next.js                     | App environment, Supabase HTTPS URL and publishable key                                           |
| `.env`                | Migration/bootstrap scripts | Isolated development database administrator connection, host acknowledgement, bootstrap user UUID |
| `servers/worker/.env` | Worker                      | Dedicated limited database login and, optionally, Trigger development configuration               |

Do not put administrator database credentials, a Supabase service-role key, or worker credentials in the web app. Local environment files are ignored by Git. Keep actual values out of documentation and chat.

## 2. Prerequisites and workspace

The existing business root is:

```text
C:\Users\USER\Downloads\Kodastra\outreach_ai_business
```

Its engineering repository is `outreach_tech/`. Do not create another `outreach_AI/` wrapper or install application dependencies in the business root.

```text
outreach_ai_business/
├── README.md, AGENTS.md, CLAUDE.md      Business boundaries
└── outreach_tech/                     Engineering repository
    ├── web_app/                       Next.js application
    ├── servers/worker/                Native/Trigger dry-run workload
    ├── packages/core/                 Domain rules and shared contracts
    ├── packages/database/             Database contracts and SQL tests
    ├── packages/config/               Environment validation
    ├── infrastructure/supabase/
    │   └── migrations/                Versioned schema, RLS and functions
    ├── scripts/                       Managed database administration
    ├── tests/                         Database and browser checks
    ├── docs/                          Status, decisions and runbooks
    ├── guide.md                       This guide
    └── package.json, pnpm-lock.yaml    Workspace commands/dependency lock
```

Use native Node.js and pnpm. Docker, WSL, local Supabase containers, a mobile app, and a separate API server are not required.

The current toolchain is Node **26.14.0** and pnpm **9.15.0**. Application versions are pinned/locked in the manifests and workspace lockfile: Next.js 16.5.1, React 19.3.1, TypeScript 5.9.3 and Trigger.dev 4.9.7. Follow the repository versions instead of independently upgrading individual tools. The compatibility rationale is in [ADR 001](docs/decisions/001-foundation.md) and [ADR 002](docs/decisions/002-durable-dry-runs.md).

Most examples below use PowerShell. Application commands themselves run on Windows, macOS and Linux.

```powershell
Set-Location -LiteralPath 'C:\Users\USER\Downloads\Kodastra\outreach_ai_business\outreach_tech'
node --version
pnpm --version
```

If pnpm is not installed, install the repository's version using your normal Node tooling:

```powershell
npm install --global pnpm@9.15.0
```

## 3. Install and preview locally

From `outreach_tech/`:

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local application](http://localhost:3000). Leave the terminal running. Stop it with Ctrl+C when finished.

Without Supabase configuration, the expected screen is **Connect your private workspace**. This is a setup state; the app does not insert demo prospects or bypass authentication. Seeing this screen confirms startup, not working authentication or persistence.

You can install dependencies and run local tests before creating any managed account. Supabase is needed for actual operator use. Trigger.dev is optional for the current milestone.

## 4. Set up managed Supabase development

### 4.1 Create the development project and operator

Create a dedicated Supabase Cloud development project. Keep it separate from production and from the isolated database used for destructive test fixtures. Review the account's costs before purchasing services.

In Supabase Authentication, disable public sign-ups and create the initial internal operator with an email/password account. Ensure the account can sign in and satisfies the project's confirmation settings. Record its Auth user UUID for bootstrap. Application sign-up and self-service organization creation do not exist.

Obtain these values from the development project:

- Project HTTPS URL and publishable key, for the web app.
- Direct or session-pooler PostgreSQL connection string, for migrations/bootstrap.
- Database connection hostname and project reference, to verify isolation.

The project URL and PostgreSQL connection hostname serve different protocols; do not interchange them. A shared pooler hostname alone does not identify the project: also verify the username/project reference. URL-encode reserved characters in connection-string passwords.

### 4.2 Configure database administration

For the fastest start, run `pnpm setup:local`. It creates separate ignored `.env` and `web_app/.env.local` files with blank values, preserves existing files, and makes no network request. Fill them privately, then run `pnpm check:setup`. The checker reports missing variables and basic project mismatches without printing credentials. It does not prove the project is safe to modify.

After independently confirming the target is development and resolving local blockers, `pnpm check:setup --database` performs a read-only inspection of migration filenames, the configured Auth user/membership and expected RLS flags. It never applies migrations or repairs records; hosted authentication/authorization still needs testing. `pnpm setup:local --worker` optionally creates the separate worker file, and `pnpm check:setup --worker` checks its local configuration.

Copy the template only if no local file exists; preserve any existing configuration:

```powershell
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
```

Edit `.env` privately. The minimum values for migrations/bootstrap are:

```dotenv
APP_ENV=development
DATABASE_URL=postgresql://DEV_ADMIN_USER:ENCODED_PASSWORD@DEV_DATABASE_HOST:5432/postgres
DEVELOPMENT_DATABASE_HOST=DEV_DATABASE_HOST
DATABASE_ENVIRONMENT_CONFIRMATION=isolated-development
BOOTSTRAP_USER_ID=EXISTING_SUPABASE_AUTH_USER_UUID
```

These are placeholders. Use your project's actual connection details, including its port and pooler username when applicable. `DEVELOPMENT_DATABASE_HOST` is the hostname only, without a URL scheme, port or path.

The script requires an explicit acknowledgement and checks the configured hostname. This protects against some configuration mistakes; it cannot prove that an incorrectly labeled project is development. Verify the actual project before running it. These scripts are not a production migration workflow.

### 4.3 Apply migrations

```powershell
pnpm db:migrate
```

The script applies pending SQL files in filename order, records them in `schema_migrations`, and uses a transaction/advisory lock. Re-running it skips recorded files. Do not change an already-applied migration to fix deployed behavior; add a reviewed migration instead.

The current migrations establish:

| Migration                   | Purpose                                                                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `001_acquisition.sql`       | Organizations, memberships, companies, contacts, campaigns, evidence, messages, replies, opportunities, payments, audit, RLS and acquisition commands |
| `002_edit_and_privacy.sql`  | Message review/cancellation and contact-erasure safeguards                                                                                            |
| `003_durable_sequences.sql` | Sequence enrollments, jobs, attempts, windows, controls and cancellation triggers                                                                     |
| `004_dry_run_worker.sql`    | Limited worker group, job claiming and transactional simulation completion                                                                            |

Apply all current migrations before running the configured app. The application queries the sequence/job tables as well as the original acquisition tables.

### 4.4 Bootstrap Kodastra

With `BOOTSTRAP_USER_ID` set to the existing Auth UUID:

```powershell
pnpm db:bootstrap
```

This creates the Kodastra organization, associates the operator, and creates five paused campaigns. It does not create prospects, messages, contracts or payments.

| Campaign                                 | Indicative configured range in USD |
| ---------------------------------------- | ---------------------------------- |
| Production Readiness and Codebase Rescue | $500–$3,000                        |
| Agency Partnerships                      | $1,000–$5,000 per month            |
| Business Automation                      | $1,000–$5,000                      |
| Website Modernization                    | $750–$3,000                        |
| Startup MVP Development                  | $3,000–$7,500                      |

These are editable offer defaults, not binding quotes or revenue forecasts. The organization starts with its outbound stop enabled.

Bootstrap refuses an operator who already has organization membership. It is not a repair command. Do not bootstrap another user to add them to the existing organization: that could create another organization. Additional operators require deliberate administrator provisioning of an Auth user and membership in the existing organization.

### 4.5 Configure the web app

Create or edit `web_app/.env.local` with only:

```dotenv
APP_ENV=development
SUPABASE_URL=https://YOUR_DEV_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
```

Do not copy the administrator-filled `.env` into the web app. The application uses the publishable key plus each user's session, protected by database RLS.

Restart `pnpm dev` after changing configuration. Sign in with the provisioned operator. You should see Kodastra and the paused campaigns. If sign-in succeeds but there is no organization, check bootstrap/membership rather than creating a new account.

## 5. Complete the first acquisition workflow

### 5.1 Import prospects

Open **Import**, paste CSV content, preview it, resolve errors, then confirm. Current limits are **500 data rows** and **1,000,000 UTF-8 bytes** per batch.

Required headers: `name,email,company,domain`. Optional headers: `role,country`.

This is a synthetic formatting example for an isolated development project, not a real prospect:

```csv
name,email,company,domain,role,country
Alex Example,alex@example.test,Example Company,example.test,Founder,Philippines
```

Companies deduplicate by normalized domain within an organization. Contacts deduplicate by normalized email within an organization. Matching names alone never merge people. Existing email addresses are skipped rather than overwritten or reassigned. Header casing and surrounding whitespace are normalized; quoted CSV fields are supported.

For one record, use **Leads → Add prospect manually**. Importing creates the company/contact records; it does not research the prospect or verify the email address.

### 5.2 Assign a campaign and record evidence

Open the prospect from **Leads**, assign a campaign, then expand **Add evidence**. Record the observation, source URL, supporting quotation, buying signal, confidence and retrieval time. Mark it verified only after reviewing the source yourself.

The application does not fetch that URL or perform AI research. Source content and any suggested text remain untrusted. Do not turn a guess into a verified finding or infer technical defects merely from the tools a company uses.

Default qualification weights:

| Signal                                          | Weight |
| ----------------------------------------------- | -----: |
| Looking for a developer (`developer`)           |    +30 |
| Public technical challenge (`challenge`)        |    +25 |
| Product launch (`launch`)                       |    +20 |
| Funding announcement (`funding`)                |    +20 |
| Relevant hiring (`hiring`)                      |    +15 |
| Verified decision-maker (`decision_maker`)      |    +10 |
| Evidence-backed website opportunity (`website`) |    +15 |
| No relevant need (`no_need`)                    |    -30 |

Only verified observations with confidence **at least 0.7** contribute. Each signal contributes once, using its highest-confidence eligible evidence. The score clamps to 0–100: 80+ high priority, 60–79 qualified, 40–59 review, below 40 low priority. Campaigns can override the weights.

Scores currently recompute from saved evidence/configuration. Historical score snapshots are not stored. A high score does not authorize delivery or establish that a prospect will buy.

### 5.3 Draft and approve messages

Use **Compose outreach** in the lead detail. Write a subject, message and rationale, and select verified supporting evidence. Message generation is manual in this release. Keep claims supported, identify the sender, and include appropriate opt-out wording. Aim for fewer than 120 words in the first message; this is writing guidance, not a word-count validator.

Review drafts under **Campaigns**. The campaign must be active before approval. Approval records the reviewer and time; editing an approved message revokes approval. Assigning a different campaign cancels pending drafts/approvals, so assign the campaign before drafting.

For an unscheduled approved message, **Record dry run · no email** records an immediate simulation. For a scheduled sequence, use the worker described below. Neither path sends email or establishes delivery. There is no send button connected to an outbound provider.

### 5.4 Schedule simulations

Prepare a distinct approved message for each desired step. In lead detail, expand **Schedule a dry-run sequence** and choose:

- Start in your browser's local time.
- Recipient IANA timezone, such as `Asia/Manila` or `America/New_York`.
- Eligible weekdays and an opening/closing hour.
- One to four approved messages, with increasing day offsets starting at zero.

The suggested offsets are 0, 3, 7 and 14 calendar days. They are measured in the recipient timezone. Windows must open and close within the same day; overnight windows are not supported.

The contact must be eligible, the campaign active, and the global stop off. Turning the stop off only permits the implemented simulations; it does not install or enable a sender. Check Settings before scheduling.

Saving a sequence persists jobs but does not start a process. Run the native worker or configure the optional managed development runner. **Sequences** shows state, due times, next eligible attempts, reasons and attempt history. Refresh it after worker execution.

### 5.5 Record replies and opportunities

Copy a reply from your actual mailbox into the contact's **Record an inbound reply** form. Supply the mailbox's unique message/event ID and choose an operator classification. The app does not receive provider webhooks or synchronize your mailbox yet.

Every newly recorded reply stops pending outreach. `interested`, `meeting_requested` and `pricing_inquiry` create an opportunity, deduplicated per contact. `unsubscribe` also suppresses the contact. Reusing the same event ID does not create duplicate replies/opportunities. Use the original ID when retrying a recording operation.

An out-of-office reply also stops the current sequence; it does not automatically resume it later.

### 5.6 Track contracts and receipts

Open **Pipeline** for Kanban/list views and opportunity editing. Record a next action, estimated/contract value, currency and the signed-contract reference. A reference records an operator's statement; the app does not generate, sign, store or independently verify a contract artifact.

Record only payments actually received. Payments require a signed-contract reference, a matching currency and a unique receipt/reference. Multiple receipts can belong to one opportunity. A proposal, contract value, pipeline stage or unpaid invoice is not collected revenue. Changing the stage to `payment_received` alone does not create a receipt.

The forms accept ordinary amounts with up to two decimal places: enter `999.00` for $999.00 or `499.50` for $499.50. The server converts these exactly to integer cents (`99900` or `49950`) for persistence; you do not need to enter cents yourself. Do not assume zero- or three-decimal currencies are fully supported by the current interface. Totals remain separated by currency; there is no exchange-rate conversion, payment processor, automatic invoicing or refund workflow.

### 5.7 Export, suppress, or erase data

**Settings** offers a JSON export of the current operator view. It has the same query limits as the interface and is not a complete archival export. Store exports securely because they contain prospect information.

Suppress a contact to stop outreach while retaining its record. Privacy erasure removes contact details, research, message and reply content, cancels pending work, and keeps a restricted email hash to prevent reimport. Financial references, company records and audit information remain; review those separately when fulfilling a deletion request. The hash is pseudonymous personal data, not anonymous data. Erasure is irreversible through the UI.

## 6. Set up and run the dry-run worker

### Workroom visual overview

The optional **Workroom** navigation item presents one isometric virtual office with labeled role avatars, desks, a lounge and a meeting nook. Normal mode starts at the prospect desk: select an avatar or roster button to inspect its queue. The main workspace offers one suggested next action based on loaded records, prioritizing reply review and open opportunities before new prospecting. Technical diagnostics and task history are tucked into expandable sections; failed/stale work opens its history automatically.

Choose **Explore office** only when you want camera controls or visitor movement. In that mode, drag to pan, use zoom/reset, or click an open tile to walk around furniture. Normal mode permits ordinary mobile scrolling instead. Visitor movement is local and cosmetic; it does not change workflows or indicate that agents are working or holding meetings. The five operator roles remain manual; the robot role shows actual dry-run job lease status. Empty queues stay empty and completed simulations are never described as delivered email.

The view is a timestamped snapshot of loaded records. Use Refresh, or explicitly enable 15-second refresh while the tab is visible. A valid lease is not a worker health heartbeat. Before database setup, [the empty local preview](http://localhost:3000/workroom-preview) shows the layout without loading organization data. The preview route is available only in development. Workroom does not change approvals, schedules, suppression or sending policy.

### 6.1 Provision its limited login

Apply all migrations first. `outreach_worker` is a NOLOGIN group with permission to execute only the claim/completion functions. It is not an application operator.

Using an administrator connection to the isolated development database, create the login once:

```sql
create role outreach_worker_dev
  login inherit nosuperuser nocreatedb nocreaterole
  noreplication nobypassrls connection limit 2;

grant outreach_worker to outreach_worker_dev;
```

Set a strong password using a private administration tool. If you use an existing native `psql` client, its password prompt avoids putting the password in the command text:

```text
\password outreach_worker_dev
```

Do not use the login until its password is set. Do not grant administrator roles, table privileges, or organization membership to it. `psql` is an optional administration tool, not a requirement for running the application.

### 6.2 Configure its environment

```powershell
if (-not (Test-Path -LiteralPath 'servers/worker/.env')) {
    Copy-Item -LiteralPath 'servers/worker/.env.example' -Destination 'servers/worker/.env'
}
```

Edit privately:

```dotenv
APP_ENV=development
WORKER_ENVIRONMENT_CONFIRMATION=isolated-development
WORKER_DATABASE_URL=postgresql://outreach_worker_dev:ENCODED_PASSWORD@DEV_DATABASE_HOST:5432/postgres
WORKER_DATABASE_HOST=DEV_DATABASE_HOST
```

Use the actual direct/session-pooler port and username format for your project. A pooler username may be `outreach_worker_dev.PROJECT_REFERENCE`. Verify the host, reference and dedicated login together. The worker rejects the ordinary administrator username and accepts only explicitly acknowledged development/test configuration. These checks cannot detect a production project disguised with development labels.

### 6.3 Run a native batch

From `outreach_tech/`:

```powershell
pnpm worker:once
```

It processes up to five due jobs, closes its single database connection, and exits. Rerun it when more work becomes due. It is not a resident process or a timer. The web app does not need to remain open; the database and worker connection must be available.

Successful work records `simulated_no_delivery`. A batch with zero claimed jobs can be normal: nothing may be due, a window may be closed, a cap may have been reached, or a sequence may be paused. Inspect the Sequences view rather than treating every empty batch as an error.

### 6.4 Optional Trigger.dev development runner

Native execution does not require Trigger.dev. After approving provider usage, configure an authorized development project and CLI authentication, plus the `TRIGGER_PROJECT_REF`/`TRIGGER_SECRET_KEY` settings in the worker template. The CLI project reference must be available when `trigger.config.ts` is evaluated; set it in the launching terminal if necessary.

```powershell
$env:TRIGGER_PROJECT_REF = 'proj_YOUR_DEVELOPMENT_REFERENCE'
pnpm worker:dev
```

Keep SDK/build/CLI versions aligned. The registered task is `outreachai-dry-run-sequences`. No cron is declared, so registration does not itself create an automatic schedule. Deliberately attach a development schedule only after reviewing account limits and costs. Development schedules require the CLI to remain running.

Do not assume the app's budget field caps managed-runner expenses: metering and budget enforcement are not implemented. No cloud registration, deployment, scheduled execution or hosted worker connectivity has been verified in this workspace. See the [worker runbook](docs/runbooks/worker.md) and [provider decisions](docs/integrations/providers.md).

### 6.5 Pause, cancellation, and recovery

| Action/event                           | Effect                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| Pause sequence                         | Stops claims, invalidates in-flight leases, retains attempt history                      |
| Resume sequence                        | Explicitly restarts eligible paused work; failed jobs must first be retried or cancelled |
| Cancel sequence                        | Stops pending steps; re-enabling other controls does not revive it                       |
| Reply/unsubscribe/suppression          | Stops pending outreach; unsubscribe also suppresses                                      |
| Campaign pause/global stop             | Cancels affected pending work and approvals as applicable                                |
| Message edit/cancellation/reassignment | Invalidates affected scheduled work; changed content needs approval again                |
| Worker crash/lost database response    | State remains persisted; later ticks reconcile expired leases                            |

Each claim has a unique lease token and a two-minute expiry. A late worker cannot complete a reclaimed/cancelled job using its old token. Automatic retry uses bounded exponential backoff: initially 30 seconds, increasing up to 15 minutes. Jobs start with three allowed attempts. After inspecting a failure, a manual retry can extend the allowance to at most five attempts; explicitly resume the sequence afterward. Interrupted attempts from pausing also consume that finite allowance.

Campaign limits count simulated completions and running reservations by UTC day. Recipient windows are checked again at completion. If earlier work runs late, subsequent steps preserve their minimum calendar gap rather than immediately catching up in a burst.

This recovery protocol is safe for the implemented database-only simulation. It is not proof of exactly-once email delivery. A real sender requires provider reconciliation before unknown outcomes can be retried.

## 7. Understand how the system works

The project is a modular monolith with a separate execution process, not a set of microservices.

```text
Operator browser
    → Next.js feature UI / Server Action
    → Validate input and authenticate the Supabase session
    → Organization-scoped PostgreSQL command transaction
    → Save records and audit activity
    → Refresh operator views

Scheduled simulation
    → Operator saves enrollment and approved step jobs
    → Independent worker claims due jobs under organization locks
    → Worker completes with the current lease token
    → Database rechecks controls and marks simulated completion
```

Important boundaries:

- **Authentication:** Supabase identifies the signed-in operator. There is no public registration flow.
- **Authorization:** database RLS limits reads to organization members. Operator mutations also check membership server-side/in SQL. All organization-owned relationships are tenant-scoped.
- **Transactions:** organization locks serialize operator cancellation and worker completion. Browser credentials cannot directly write business tables. The worker login can execute its narrow functions without directly reading those tables.
- **Business rules:** reusable normalization, scoring, sequence contracts and revenue rules live in `packages/core`; framework code stays in the web app.
- **Untrusted data:** quotes, replies and message content render as text. No arbitrary URL research fetcher or AI tool execution is installed.
- **Persistence:** PostgreSQL retains workflow state between processes; UI state and in-memory timers are not authoritative.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the detailed boundaries and [decision records](docs/decisions/002-durable-dry-runs.md) for the worker rationale.

## 8. Testing and routine development

Run commands from `outreach_tech/` unless explicitly stated otherwise.

Setup helpers: `pnpm setup:local` creates the private web/admin templates; `pnpm check:setup` validates them locally; `pnpm check:setup --database` adds explicit read-only managed checks. Add `--worker` when preparing/checking the optional worker configuration. These commands never print credential values or automatically initialize a hosted database.

| Command                          | Purpose                                                                     |
| -------------------------------- | --------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | Install the locked workspace dependencies                                   |
| `pnpm dev`                       | Start the Next.js development app                                           |
| `pnpm worker:once`               | Run one configured native simulation batch                                  |
| `pnpm worker:dev`                | Start the configured Trigger.dev development CLI                            |
| `pnpm db:migrate`                | Apply pending migrations to the acknowledged development target             |
| `pnpm db:bootstrap`              | Create the initial Kodastra organization/operator/campaigns                 |
| `pnpm typecheck`                 | Strict TypeScript checks, including worker                                  |
| `pnpm lint`                      | Lint with zero allowed warnings                                             |
| `pnpm test`                      | Domain, environment, adapter-fixture and embedded PostgreSQL tests          |
| `pnpm build`                     | Build the web application; does not deploy or build/register a cloud task   |
| `pnpm format:check`              | Check formatting                                                            |
| `pnpm format`                    | Apply formatting across the engineering workspace                           |
| `pnpm test:e2e`                  | Run the Chromium setup-state smoke test                                     |
| `pnpm test:database`             | Run fixtures against a separately configured isolated managed test database |

Install the browser once before E2E checks:

```powershell
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser checks normally start their own app on port **3100** and expect no configured Supabase environment. They cover setup and the empty development Workroom on desktop/mobile. Run them in an unconfigured test checkout/environment; do not overwrite your working `.env.local` to satisfy the tests. They do not exercise authenticated prospect workflows.

If this repository already has a matching development server running, set `PLAYWRIGHT_BASE_URL=http://localhost:3000` in the test process to reuse it instead of starting a conflicting Next.js instance. The same unconfigured-test assumptions apply.

The local suite was last verified with **54 tests**, including actual migrations and workflow assertions in PGlite, an embedded PostgreSQL engine, money-form persistence checks, next-step prioritization, setup fixtures, secret-key rejection, Workroom classification and office navigation. Tests use explicit fixtures and do not call paid providers or send outreach. This does not verify Supabase Auth, hosted networking/TLS, real concurrent database connections, or Trigger.dev execution. GitHub Actions defines native Windows/Linux checks; configuration is not evidence that remote CI has run.

### Isolated managed database tests

Use a distinct Supabase test project. Never run fixtures against production or your active development records. Apply the schema first. The migration script reads `DATABASE_URL`, not `TEST_DATABASE_URL`; when preparing the isolated test project, use a separate ignored `.env.test-migrate` file with the migration target set to that test project and the migration acknowledgement `isolated-development`.

```powershell
node --env-file=.env.test-migrate scripts/migrate.mjs
```

Then use a separate ignored `.env.test` with:

```dotenv
APP_ENV=test
TEST_DATABASE_URL=YOUR_ISOLATED_TEST_DATABASE_CONNECTION
TEST_DATABASE_HOST=YOUR_ISOLATED_TEST_DATABASE_HOST
DATABASE_ENVIRONMENT_CONFIRMATION=isolated-test
```

```powershell
node --env-file=.env.test scripts/test-database.mjs
```

Alternatively, set those test values in the script environment consumed by `pnpm test:database`. Test fixtures roll back, but the target must still be isolated. The guard rejects an identical development/test URL when both are supplied; different-looking connection strings are not proof of different projects.

### Daily engineering workflow

Read `AGENTS.md`, inspect the existing state, and make scoped changes inside the engineering repository. Keep credentials untracked. Add migrations rather than altering applied ones. Run checks relevant to the changed behavior and update status/runbooks when behavior changes. Do not push or deploy without authorization. The engineering Git repository excludes sensitive business directories at the parent level.

## 9. Deployment and environment separation

The selected web deployment target is Render, using the root `render.yaml` and [Render runbook](docs/runbooks/render.md); background execution can use Trigger.dev Cloud. Managed deployment has not been performed and the full release is not production-ready.

For Render, keep the service root at the repository root so pnpm can install all workspace dependencies from the frozen lockfile. Supply only the Supabase URL and publishable key to the web service. Its production server does not expose the development-only discovery, local lead desk or Settings walkthrough routes. Making those available requires authenticated production integration first. Vercel remains an alternative described in the deployment runbook. Worker credentials do not belong in the web deployment. Verify actual install/build settings against the workspace layout before deploying.

A local production-mode web check is available without deployment:

```powershell
pnpm build
pnpm --filter @outreach/web start
```

This does not change `APP_ENV` to production or prove production readiness. Keep it pointed at the configured development project.

The migration/test scripts and current worker deliberately exclude production use. Do not bypass their guards to deploy this milestone. Live release still requires managed authentication/RLS checks, authenticated E2E testing, multi-connection contention tests, integration security/monitoring, sender/webhook/budget implementation and a verified rollback/restore process.

No CI job automatically deploys production. Future authorized worker deployment must use the managed/native build path; local Docker builds are excluded. See [deployment and recovery](docs/runbooks/deployment.md).

## 10. Troubleshooting

| Symptom                                  | Check/action                                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm` is missing or wrong version       | Install/use pnpm 9.15.0; verify the active terminal's PATH and Node version                                                         |
| Setup screen remains visible             | Add the three web variables to `web_app/.env.local`, then restart Next.js                                                           |
| Workspace unavailable                    | Check environment validation, network, all four migrations and organization membership                                              |
| Password sign-in fails                   | Check the provisioned Auth account, password, confirmation settings and project URL/key pairing                                     |
| Signed in but no organization            | Confirm `BOOTSTRAP_USER_ID` and membership; do not repeatedly bootstrap to repair it                                                |
| Migration guard refuses the connection   | Verify the isolated project, exact host, password, environment acknowledgement and URL syntax; do not weaken the guard              |
| Connection timeout or hostname failure   | Check direct versus session-pooler connectivity and the project's actual connection details; keep TLS enabled                       |
| Bootstrap says membership already exists | Inspect the existing organization; this refusal is intentional                                                                      |
| CSV preview fails                        | Use required headers, valid email/domain, correct quoting, at most 500 rows and at most 1 MB                                        |
| Score stays low                          | Evidence must be operator-verified and confidence ≥ 0.7; duplicate signals do not stack                                             |
| Draft/approval fails                     | Check campaign assignment, verified evidence, active campaign and contact suppression/reply status                                  |
| Cannot schedule a sequence               | Turn off stop only for the intended simulation, activate campaign, approve distinct messages and inspect any existing open sequence |
| Worker reports invalid configuration     | Use `servers/worker/.env`, the dedicated `outreach_worker_*` login, matching host and isolation acknowledgement                     |
| Worker receives permission denied        | Verify migration 004 and group membership; do not solve it by granting admin/table access                                           |
| Worker claims zero jobs                  | Check due time, timezone/window/weekdays, campaign cap, predecessor completion and enrollment state                                 |
| Job is running after a crash             | Allow its two-minute lease to expire, then run another tick; recovery also applies backoff                                          |
| Retry does not execute                   | Inspect next eligible time; a manual retry does not automatically resume a paused sequence                                          |
| Duplicate payment/reference rejected     | Inspect the existing receipt instead of creating a new reference for the same payment                                               |
| Test server cannot use port 3100         | Stop the known previous test server, or resolve the port conflict; do not terminate unrelated processes                             |
| Views look stale                         | Use Refresh job status, refresh the page or reopen the detail; worker progress is not streamed live                                 |

If a command fails, preserve the operation name, safe error code and correlation/job ID. Do not paste database URLs, tokens, passwords or unnecessary prospect content into logs or issue reports. A partial/unknown result should be inspected before retrying, especially for financial entries and future external delivery.

## 11. Operating limits and next implementation steps

Current UI/export requests are bounded to the newest 1,000 contacts/messages/opportunities, 100 campaigns, 5,000 observations/payments, 1,000 enrollments, 4,000 jobs and 10,000 attempts. The managed database's response cap may reduce those further. Displayed totals describe loaded records, not an unlimited business ledger.

Other boundaries to remember:

- There is no live sender, email-verification provider, automated discovery/research, AI personalization, mailbox sync, Calendly or Discord integration.
- Saving a budget value does not enforce spending. No provider usage ledger or daily/monthly cost reservation exists.
- Qualification history is recomputed, not versioned as persisted score snapshots.
- Privacy erasure and bounded export are available; automated retention and full archival export are not.
- Contract/receipt tracking is manual; there is no payment processor, refund reconciliation or binding-contract generation.
- Successful local builds/tests do not establish hosted or production readiness. The existing ESLint 9 support limitation is tracked in the decision records.

The next work is hosted verification of the implemented slice, then a provider-backed research/personalization/dispatch workflow with explicit budgets, safe retrieval, sender idempotency/reconciliation, signed webhook processing and operational monitoring. Follow [status](docs/status.md) for the actual implementation boundary. Keep human review in place and do not delay authorized manual sales work while automation is unfinished.

## 12. Reference documents

| Document                                                   | Use it for                                        |
| ---------------------------------------------------------- | ------------------------------------------------- |
| [README](README.md)                                        | Short startup instructions and workspace overview |
| [Implementation status](docs/status.md)                    | Implemented, verified, blocked and planned work   |
| [Architecture](ARCHITECTURE.md)                            | Ownership, data flow and security boundaries      |
| [Engineering instructions](AGENTS.md)                      | Canonical conventions and operational constraints |
| [Managed development setup](docs/runbooks/setup.md)        | Focused Supabase/auth/bootstrap setup             |
| [Worker runbook](docs/runbooks/worker.md)                  | Worker credentials, execution and recovery        |
| [Deployment runbook](docs/runbooks/deployment.md)          | Preview/deployment gates and rollback boundaries  |
| [Provider decisions](docs/integrations/providers.md)       | Integration readiness and cost considerations     |
| [Foundation decision](docs/decisions/001-foundation.md)    | Initial architecture/toolchain reasoning          |
| [Dry-run decision](docs/decisions/002-durable-dry-runs.md) | Worker design and current TypeScript selection    |
