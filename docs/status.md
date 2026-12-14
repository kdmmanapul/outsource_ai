# Implementation status

Updated 2026-12-15. Manual acquisition, durable dry-run sequences and local setup preflight are implemented; this is **not the full initial release** described in the product specification.

## Codebase audit — December 15

- [Audit report](audits/2026-12-15-codebase.md): four locally reproduced issues remain open: whitespace bypass of the erased-email RPC guard, future payments counted as collected, receipt attribution after contract rewrites, and local activity/storage limits without supported recovery. `node scripts/audit-repro.mjs` demonstrates them with fictional records and ephemeral PostgreSQL; no remote database is accessed.
- Typecheck, lint, format check, production build, 64 Vitest tests and 16 Chromium checks passed during the audit. Registry audit returned two high transitive worker-tooling advisories and one moderate CSV dependency advisory; exploitability qualifications and upgrade targets are in the report. No hosted security/concurrency verification or application fixes were performed.
- Added a [phone/desktop development runbook](runbooks/phone-and-desktop.md). Remote access to the same PC and separate cloud checkouts have different synchronization requirements; neither synchronizes browser-local lead records.

## Working local client desk — December 15

- Researched examples now have an explicit **Add to my leads** action. It imports buyer/request/source, research notes and an exact published USD project budget where available. It creates an unverified new lead, never copies sample contact/proposal stages or messages, and detects duplicate sources including archived records. Monthly budget ranges remain in the research text and are not converted to fixed project budgets. Import is an operator action; nothing is automatically seeded or re-researched.
- **Today** (`/dashboard-preview?tab=today`) derives one task per active lead: overdue/today actions, source checks, proposal review, starting-payment review, first-message drafting or scheduling the next action. Buttons open the relevant lead/form. Future dated actions wait in Follow-ups; closed/archived leads are excluded. Suggestions do not send notifications, messages or charges. Manila dates update while the desk stays open.
- **Accounts & settings → Customize proposal defaults** stores scope/revision allowance, exclusions, USD price, deposit percentage, timeline and payment terms in the local workspace. Shared validated form fields populate new proposals; existing versions retain their own values. Older backups gain backward-compatible defaults; fresh workspace restores recover backed-up defaults while existing custom defaults are preserved on merges. Mobile navigation scrolls horizontally instead of consuming several rows.
- Verification after these improvements: **64 Vitest tests, 16 Chromium checks**, strict typecheck, lint, formatting and production build. Browser checks cover researched imports/archived duplicates/budget uncertainty, defaults persistence and immutable earlier proposals, daily-task navigation and mobile layouts alongside the original end-to-end workflow. Screenshots: `today-desktop.png`, `today-mobile.png`, `proposal-defaults-mobile.png` in `test-results/`.
- `/dashboard-preview` now starts an empty, usable browser-local workspace; the previous samples moved to `/dashboard-preview/examples`. Add/edit/archive/restore source-only leads, review source status, save/copy an outreach draft, record sent messages or replies manually, manage next actions and view the pipeline. Search, filters, selected lead and view are URL-backed. These remain development-only routes.
- Versioned proposal builder includes scope/revision allowance, exclusions, USD price, starting-payment percentage and timeline, with text copy/download and retained earlier versions. Acceptance requires a sent proposal and signed-contract reference. Received payments require an accepted contract; duplicate references, future receipts and overpayments are rejected. Draft revisions do not replace accepted financial terms. Deal stages never imply revenue.
- IndexedDB persistence uses transactional revision checks, validates all loaded/merged documents, rejects stale tab edits and never resets unreadable storage. Export/validated atomic merge backups and raw recovery export are available. No example records are imported automatically. Local data is not synchronized to Supabase; there is no provider sending, charging, cloud sync, PDF export, refunds or receipt editing.
- Local checks cover domain transitions, duplicate sources, Manila follow-up dates, reply/close cancellation, payment integrity, proposal history and backup conflicts. Browser checks exercise lead-to-deposit persistence, outreach drafting/copying, archive/restore, cross-tab conflicts, reload filters, mobile dialogs and corrupt-backup rejection. Test screenshots use explicit fictional fixtures in isolated browser contexts; no collected revenue from a real client is claimed.
- Verification: 62 Vitest tests and 13 Chromium checks, strict typecheck, zero-warning lint, formatting and production build. The browser suite also covers valid backup round-trip merging and raw recovery export without replacing unreadable local records. Same-device local mode is usable; hosted integration and synchronization are not implemented or verified.

## Client acquisition dashboard preview — December 15

- Added development-only `/dashboard-preview/automation` and `/dashboard-preview/settings`, linked from the dashboard navigation with the same light/dark theme. Automation supports validated browser-scoped preview preferences (channel, proposed cap, follow-up gaps), a fictional-recipient rehearsal and explicit blocked/manual outcomes. Cookies are scoped to the preview; no operational worker reads them, no jobs are created and no provider is called. Live sending remains disabled.
- Accounts & settings exposes only a boolean result from local web-environment validation, never secret values or validation errors. Hosted access remains unverified. It includes workspace setup/sign-in guidance, unselected email sender setup, AI integration status and external Reddit/Facebook login links that do not connect accounts. There is no credential-entry form, token storage or OAuth integration.
- Verified nine Chromium checks, including preview-plan persistence/invalid-cookie fallback, no POSTs during rehearsals, explicit disabled live sending, account navigation, mobile overflow and cross-page theme persistence. Additional screenshots: `test-results/automation-desktop.png`, `automation-mobile.png`, `accounts-settings-desktop.png`, `accounts-settings-mobile-light.png`.
- Development-only `/dashboard-preview/examples` presents the original sample lead desk, published-budget filters, search, source links, selected-request brief, session-only shortlisting, editable/copyable proposal drafts and a virtual-office link. Six conversation-derived examples have explicitly illustrative workflow stages. Explicit imports can save a new unverified lead to browser storage; no cloud records are written, no discovery runs and no proposals are sent. Reload clears example-only edits and shortlisting. The route returns not-found in production.
- Stated budgets, unknown budgets and the operator's $2,000 target remain distinct. Secondary Facebook evidence and unconfirmed availability are disclosed. Deposits display no verified payment; preview stages never imply delivery or a collected deposit.
- Visual refinement: default charcoal dark mode and muted sage light mode, semantic color tokens, larger supporting text, editorial headings, clear focus/hover states, responsive controls and reduced-motion support. A keyboard-accessible theme switch stores a validated theme cookie scoped to `/dashboard-preview`; the server reads it before rendering to avoid a wrong-theme flash on reload. This preference affects the preview only.
- Local verification: strict typecheck, lint, formatting, 54 Vitest tests, production build, and six Chromium checks passed, including desktop filtering/drafting/clipboard/reload behavior, keyboard theme switching, theme persistence in both directions, mobile overflow and reduced-motion navigation. Theme screenshots are in `test-results/dashboard-dark.png`, `dashboard-light.png`, `dashboard-mobile-dark.png` and `dashboard-mobile-light.png`. Hosted authentication and persistence remain unverified; this preview is not connected to the authenticated dashboard.

## Implemented

- Business/engineering boundaries and a standalone pnpm engineering repository; no root dependencies, mobile app or Docker.
- Next.js responsive operator shell; invitation-only password sign-in integration, server session checks, organization selection and sign-out.
- Normalized PostgreSQL tables, RLS, tenant-scoped foreign keys, explicit read grants and transaction-scoped mutation functions.
- CSV preview/import and manual entry; atomic batch persistence, domain/email normalization and tenant deduplication.
- Company/contact views; operator-entered research with source/quote/confidence/time; deterministic configurable qualification with one contribution per signal.
- Five operator-configured campaign defaults via explicit bootstrap, campaign editing and pause controls.
- Evidence-referenced manual message drafting, editing that revokes approval, approval actor/time, cancellation and explicitly labeled dry runs.
- Manual reply recording/classification, duplicate event handling, unsubscribe suppression, reply cancellation and deduplicated opportunity creation.
- Opportunity list/Kanban, stage/value/contract reference/next action, collected receipts with unique references and currency-separated cash totals.
- Global stop policy, budget configuration (not metering/enforcement), transactional audit trail and mutation rate limiting on the main command.
- Bounded current-view JSON export and contact erasure with restricted pseudonymous suppression tombstones.
- Native migration/bootstrap/test scripts, Windows/Linux CI, architecture and recovery/setup documentation.
- `pnpm setup:local` creates private separate configuration files without overwriting existing ones. `pnpm check:setup` validates missing values/project consistency without exposing credentials; an explicit `--database` adds read-only migration/operator/RLS inspection. It never migrates or bootstraps automatically.
- Web configuration accepts publishable/legacy anon keys and rejects modern secret keys and service-role JWTs.
- KISS operator flow: one contextual next-action card on Overview/Workroom, compact campaign settings, ordinary decimal money inputs with exact server-side conversion to integer cents, and clear practice-only sending labels. Office movement/camera controls are opt-in through Explore office; technical diagnostics/history are collapsed by default and mobile scrolling works in normal mode.
- Optional Workroom presents one isometric virtual office with six labeled role avatars, desks, a meeting nook and lounge. Camera pan/zoom, keyboard-accessible role selection and obstacle-aware visitor walking affect only the scene. Queues/worker indicators derive from loaded records; no autonomous meetings or agent sessions are staged. Manual/opt-in refresh and the development-only preview remain available without introducing business-data writes.
- Persistent multi-step dry-run sequences, recipient timezone/weekday/hour windows, minimum calendar gaps and UTC campaign caps. Every step requires its own approved message.
- Native one-batch worker and pinned Trigger.dev 4.9.7 task adapter, with no automatic cron or deployment. A limited PostgreSQL worker role replaces broad administrator/service-role credentials.
- Fenced leases, retained attempts, bounded backoff, failed-job inspection/manual retry, pause/resume and cancellation tied to reply, suppression, edits, reassignment, campaign/global controls and privacy erasure.

## Verified locally

- TypeScript strict checking across all packages, web application and worker (TypeScript 5.9.3 satisfies the current Next/Trigger toolchains).
- ESLint with zero warnings.
- Fifty-four Vitest tests covering domain/environment rules, money parsing/formatting and form-to-database conversion, authenticated mutation gates, next-action prioritization, secret-key rejection, setup/read-only query fixtures, remote-database safeguards, connection fixtures, Workroom queue/lease classification, isometric projection/visitor routing and actual PostgreSQL migrations/workflow assertions. Sequence assertions cover idempotency, windows/DST, minimum gaps, cap deferral, duplicate claims/completions, expired leases, retry exhaustion, pause/resume, cancellation interleavings, revoked membership, tenant isolation and worker privilege restrictions. Existing import/reply/revenue/privacy checks remain included.
- Three Chromium browser checks: unconfigured setup, first-prospect selection, workspace connection link, opt-in Explore controls, virtual-office role selection, zoom/reset, visitor click-to-walk and camera panning, plus mobile scene-fit/overflow checks. Authenticated browser flows, money-form rendering with hosted data and live Workroom refresh have not been verified.
- Final production build, formatting check and frozen-lockfile offline install pass. The build includes the authenticated export route.

PGlite runs actual PostgreSQL SQL with an explicit test auth schema. It does not run Supabase Auth, hosted PostgREST or cloud networking. No hosted database project was contacted.

## In progress

- No local check remains in progress. The overall automated initial release remains incomplete; hosted verification and the provider-backed acquisition slice are next.

## Blocked on configuration / approval

- Managed development and test Supabase projects, URL/publishable key, migration connection and provisioned internal Auth user. These are necessary to verify hosted authentication, RLS and persisted browser workflows.
- Operator reports an existing Supabase project; development-only isolation is awaiting confirmation and local connection files still need values. The setup checker correctly reports these blockers; no hosted preflight/migration/bootstrap has run.
- Authorized provider accounts/credentials, confirmed plan limits/costs and sending-domain infrastructure before live integration verification. No paid services have been purchased and no real messages sent.
- Dedicated isolated worker database login and authorized Trigger.dev development project before managed-worker verification. No hosted migration, worker registration, schedule activation or deployment has been performed.

## Planned — not implemented

- Automated discovery/enrichment/email verification, provider adapters and full provider cost/permitted-use evaluation.
- Automated research, safe public URL retrieval, AI extraction/personalization and schema-bound provider outputs.
- Persisted score snapshots/version history; current scores recompute from persisted evidence and campaign weights.
- Live dispatch reservations, provider idempotency/reconciliation and uncertain-delivery recovery. Dry-run leases do not guarantee exactly-once external sending.
- Actual sender dispatch, delivery tracking, signed webhooks, automated reply classification and operational inbox synchronization.
- Usage ledger, daily/monthly budget reservation/enforcement, integration health, external-provider failure recovery and critical notifications. Dry-run job recovery is implemented.
- Full campaign ICP/portfolio and reusable sequence templates, saved views, bulk actions, full archival exports and automated retention.
- Calendly/Discord, full organization profile/approved claims, hosted proposal/contract artifacts, refunds and revenue attribution/cost analytics. Local proposal text export is implemented separately.
- Managed integration/concurrency tests, complete authenticated end-to-end flow, deployment, rollback rehearsal and production smoke tests.

## Acceptance boundary

An operator with configured managed projects should be able to execute the manual workflow and schedule durable simulations. Local SQL verifies transaction rules and worker authorization; hosted connectivity, authenticated browser flows and real concurrent connections remain unverified. Successful dry runs mean `simulated_no_delivery`. No automated acquisition, live delivery, meeting, revenue result or production readiness is claimed.
