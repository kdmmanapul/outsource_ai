# Implementation status

## Zero-budget acquisition pack — December 18

- Added a standalone Google Sheets/personal Gmail draft-only workflow and setup runbook, reusing existing discovery concepts without expanding the application. Includes operator approval, email/agency duplicate checks, reserved draft operations with uncertain-outcome reconciliation, manual-send tracking and reply/decline suppression of follow-up reminders. No send operation, trigger or paid provider is configured.
- Saved reusable nonfinancial business context in `docs/client-acquisition-context.md`. Actual contacts, review drafts, tracker, research snapshots and private financial context are under ignored `.private/acquisition/`; they are deliberately absent from Git and must be backed up privately.
- Read-only research retrieved 20 Australian small-agency directory profiles with published telephone contacts and prepared evidence-based review texts. First-party agency sites are blocked by the current Cloud domain policy: none of these 20 is verified as currently hiring or email-ready. One separate international requester-published contracting brief has a published contact; independent agency identity and suitability remain unverified. No emails were guessed and all approvals remain FALSE.
- Ten local Gmail/Sheets fixture tests cover draft-only behavior, duplicate suppression, reservation/reconciliation, quota gates, manual sends, replies, suppression and unsafe message inputs. These are not live Gmail integration tests. No account was connected and no real message or Gmail draft was created. Current official Google quotas could not be verified through the active policy; the connector remains gated pending that review and account authorization.
- Typecheck, lint, all 117 unit/SQL tests, formatting and production build pass. CSV shape, approval defaults, private financial exclusions and ZIP integrity were checked. A visual check of the optional local HTML pack was blocked by Chromium's administrator policy for file URLs; no successful visual check is claimed.

Updated 2026-12-18. Manual acquisition, durable dry-run sequences and local setup preflight are implemented; this is **not the full initial release** described in the product specification.

## Render Blueprint — December 15

- Added a native Node Render web-service Blueprint at repository root, with pinned Node/pnpm, frozen workspace installation, explicit build-time development dependencies, Render PORT binding, external Supabase requirements and manual deployments. No database, worker, schedule or migration is provisioned.
- Documented that discovery, the local desk, Settings guide and other preview routes remain development-only and render not-found in a production Render server (streamed pages may return HTTP 200; the discovery API returns HTTP 404). Authenticated production exposure of those features remains separate work; the Blueprint does not bypass guards.
- Render provisioning/deployment and hosted Supabase verification have not been performed. YAML parsing, formatting, the exact Blueprint install/build command under production settings, and its start command on PORT=10000 passed locally. Root setup responded with HTTP 200; preview pages carried the not-found digest/noindex with no discovery/guide content; the discovery API returned 404. Render-side schema validation was unavailable from the current Cloud network and must still run at Blueprint import.

## Environment templates — December 15

- Clarified that the application uses Supabase PostgreSQL and Supabase Auth, not Neon. Root `.env.example` is database administration only; the web and optional worker have their own templates.
- Added provider/value-location guidance and left isolation acknowledgements blank until the operator confirms the target project. Removed misleading dummy worker credentials and unused root web values. No private environment files or real secrets were changed.
- Kept email/AI/Upwork keys absent while their adapters remain unimplemented; public discovery needs no API key. Updated the setup runbook to copy the correct web template separately.

## Settings setup walkthrough — December 15

- Added Settings → Setup & walkthrough at `/dashboard-preview/settings/guide`, matching the development-only client desk. Covers discovery/filtering, source and agency verification, duplicate-aware saving, proposal preparation, manual sending, follow-ups, receipts and backups.
- Includes business-mailbox setup and provider-owned SPF/DKIM/DMARC instructions, manual send/reply verification, current source/API requirements, optional developer configuration reference, hosted-workspace verification, phone previews and troubleshooting.
- Explicitly distinguishes browser-local leads from the separate authenticated Supabase workspace; configuring Supabase does not sync or migrate local records. Email/AI/Upwork integration gaps remain explicit. The page has no credential inputs, key storage, account connection, paid calls or live sending.
- Typecheck, lint, formatting, production build, 107 unit/SQL tests and five Settings/guide browser checks pass, including phone layout, navigation, integration boundaries and no secret-entry fields or POST submissions. Scoped an existing automation assertion to its application status message so Next.js compilation indicators cannot cause a false failure.

## Preview readiness and latest dry run — December 15

- Collapsed detailed source diagnostics and fixed inherited header styling/contrast. Shortened introductory copy so filters and live results are easier to reach on phones. Desktop/mobile screenshots were captured from the actual loaded results, not fixture data.
- Read-only live collection returned 326 raw rows, 310 unique URLs and 126 fresh matches (100 projects, 25 contracts and 1 unspecified work type). No records were imported and no messages/applications sent. Nine source readers loaded; 15 Reddit readers were unavailable, three LinkedIn readers rate-limited, and Upwork required setup. Listings are not qualified buyers or verified agency-eligible roles.
- No HTTP preview port is configured yet; an owner-only phone-accessible link requires adding port 3000 in environment settings. Shared-browser control failed, so visual verification used the project’s headless Chromium tooling. Typecheck, lint, formatting, production build, 107 unit/SQL tests and all four discovery browser checks pass for the preview changes.

## Jobs, contracts and marketplace readers — December 15

- Added public LinkedIn job-card readers for software, AI automation and mobile remote searches; Freelancer public development/automation project readers; a PeoplePerHour public technology-project reader, and a separate Hacker News hiring feed. Remotive uses its explicit job-type metadata. All opportunity types are included by default; work type filters distinguish employment, contract/freelance, client projects and unspecified type. Agency eligibility is not inferred.
- LinkedIn initially returned 10 parseable public job cards, with date-only posting precision preserved. Subsequent live requests returned HTTP 429. Requests to the same host now run serially; Retry-After is honored with a 15-minute fallback and in-process host backoff. Source status distinguishes rate limiting, unavailable access and setup requirements. No challenge/login bypass or identity spoofing is used.
- Live endpoint batch: 309 raw rows, 293 unique URLs, 125 fresh rows. Unique work types: 8 employment, 42 contract, 145 project and 98 unspecified; fresh types: 23 contract, 101 project and 1 unspecified. These are listing matches, not qualified/distinct buyers. Freelancer readers loaded 93 and 99 rows; hiring feed loaded 100. LinkedIn was unavailable/rate-limited during that batch; Reddit remained unavailable.
- Upwork public feed and documentation requests returned 403. The official OAuth2 SDK identifies authenticated GraphQL as its supported route. User does not have confirmed marketplace API approval. Upwork is explicitly marked API setup required, with no connected reader; it is not counted as loaded. See [marketplace setup](runbooks/marketplace-readers.md).
- PeoplePerHour’s observed public page yielded 17 relevant project/hourly listings. Embedded state is parsed as JSON without executing page scripts; timezone-free posting times remain date-only. Guru remains a manual research link. Added HTML/JSON parsing, unsafe URL rejection, source/date fidelity, work-type/deduplication and host-backoff regressions. Final validation passes: typecheck, lint, formatting, production build, 107 unit/SQL tests and four discovery browser checks. The broader 20-test browser suite also passed before the final PeoplePerHour reader addition.

## Buyer-request precision — December 15

- Tightened client matching to requests for developers, agencies, contractors, specialists or implementation help, with a bounded role phrase or scoped/paid delivery evidence. A generic “looking for” or mention of hiring no longer suffices. Filtered detectable job-seeking, learning-roadmap, free-template, self-promotion and product-recommendation discussions; agencies explicitly hiring subcontractors remain eligible.
- Reclassified the previously captured live batch, without fetching new listings: 18 raw client signals reduced to 5 request matches. Two retained fresh posts appear to represent one prospect; the previously reviewed n8n topic was closed. This is a regression comparison, not five newly verified or distinct clients.
- LinkedIn, Facebook and broad freelance marketplaces still have manual research links, not automated readers. Remotive remains an employment feed. Specialist forums supplement broader buyer discovery; they do not establish broad agency-client coverage.
- Added regression coverage for false positives observed in the dry run and for legitimate web/mobile/SaaS/automation and agency-subcontracting requests. Typecheck, lint, production build, formatting, 95 unit/SQL tests and all three discovery browser checks pass. The stale development server required a restart before browser validation; initial stalled runs did not validate application behavior.

## Live discovery dry run — December 15

- After the network settings update, the read-only endpoint loaded n8n, Make, Bubble, Ask HN and Remotive. All 15 Reddit community readers remained unavailable; a separate native request returned upstream HTTP 403. No leads were saved and no messages were sent.
- The current batch returned 30 raw candidates: 18 client signals and 12 employment listings. Client ages: 7 fresh, 1 at 3–7 days, 5 at 8–30 days, and 5 at 31+ days. These are unqualified keyword matches, not distinct verified buyers.
- Manual screening identified one strong fresh agency-fit prospect: the open Make AI voice/automation brief. A matching n8n brief used the same public username and was closed; count these as one likely prospect. Numeric USD budget and buyer identity remain unverified. Other fresh matches included advice, job-seeker and promotional posts.
- Remaining quality gaps: overly broad intent matching, cross-platform duplicate detection and original-topic closure checks. The latter two were performed manually for the strongest fresh matches only. LinkedIn/Facebook/marketplace links were not automatically scanned. A dry-run report was generated outside the repository for user review.

## Kodastra client discovery expansion — December 15

- Expanded to 20 fixed JSON source adapters: 15 Reddit communities, n8n/Make/Bubble forum searches, Ask HN and Remotive. Added business-owner/founder communities alongside hiring boards. Requests are bounded to three concurrent reads with pauses between batches; recent-batch coverage is not a crawl of every post or the whole web.
- Client requests and potential buyer signals are now the default; employment remains separately selectable. Added AI automation, web, mobile and SaaS filters. Keyword heuristics exclude detected seller pitches, advice-only posts and explicit agency exclusions; buyer intent, budget, competition and availability remain unverified. Original date/freshness and duplicate-safe local imports are retained.
- Added manual research candidates across LinkedIn, Facebook, freelance marketplaces, founder communities, automation specialists, product/company directories and agency partnership directories. A directory entry is not labeled a client. Saved the broader domain allowlist draft; it is not applied or published. Current-instance n8n and Algolia checks still receive proxy access denials. A direct request to the expanded local endpoint completed with 20 unavailable sources and zero opportunities under the current network policy. Live ingestion remains blocked/unverified.
- Typecheck, lint and 78 unit/SQL tests pass. Production build and all 19 Chromium browser tests pass, including service/type filtering, preservation of source dates, import deduplication and mobile fit. Formatting also passes.

## Opportunity discovery — December 15

- Added development-only **Discover opportunities** with fixed Reddit r/forhire and r/DesignJobs JSON adapters (explicit hiring posts only), plus a separately labeled Remotive remote-employment feed. LinkedIn, Facebook groups, Upwork, Freelancer, Contra and Wellfound remain manual search links; no authenticated/private scraping or low-competition claim is made.
- Source-date freshness filters: 0–2, 3–7, 8–30 and 31+ complete elapsed days, plus Unknown date and Any age. Fresh defaults to less than 72 hours. Original dates survive imports into the local desk, whose age filter persists in the URL. Legacy undated leads stay unknown. No background schedule, cloud synchronization or outreach was added.
- Bounded fixed-URL HTTPS reads, public-address checks on direct connections, inherited proxy routing, JSON schemas, five-minute request coalescing/cache, source failure visibility and deduplication. See [discovery runbook](runbooks/discovery.md).
- Current Cloud access to `www.reddit.com` and `remotive.com` is denied by the domain policy. Domain additions are saved in the environment draft; they have not been applied/published. The actual endpoint returns all three sources unavailable and no fabricated results. Live provider ingestion and API authorization remain unverified.
- Validation: typecheck, lint, production build and 72 unit/SQL tests passed (including bounded-fetch safety checks). All 18 Chromium browser tests passed (including two new fixture-based discovery tests for freshness, duplicate-safe import, saved-lead filtering, mobile fit and source failures).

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

- Broader automated discovery/enrichment/email verification, authenticated provider adapters and full provider cost/permitted-use evaluation; the limited development-only feed adapters above require live access validation.
- Automated research, arbitrary public URL retrieval and AI extraction/personalization. Current discovery uses fixed endpoints and runtime schemas only.
- Persisted score snapshots/version history; current scores recompute from persisted evidence and campaign weights.
- Live dispatch reservations, provider idempotency/reconciliation and uncertain-delivery recovery. Dry-run leases do not guarantee exactly-once external sending.
- Actual sender dispatch, delivery tracking, signed webhooks, automated reply classification and operational inbox synchronization.
- Usage ledger, daily/monthly budget reservation/enforcement, integration health, external-provider failure recovery and critical notifications. Dry-run job recovery is implemented.
- Full campaign ICP/portfolio and reusable sequence templates, saved views, bulk actions, full archival exports and automated retention.
- Calendly/Discord, full organization profile/approved claims, hosted proposal/contract artifacts, refunds and revenue attribution/cost analytics. Local proposal text export is implemented separately.
- Managed integration/concurrency tests, complete authenticated end-to-end flow, deployment, rollback rehearsal and production smoke tests.

## Acceptance boundary

An operator with configured managed projects should be able to execute the manual workflow and schedule durable simulations. Local SQL verifies transaction rules and worker authorization; hosted connectivity, authenticated browser flows and real concurrent connections remain unverified. Successful dry runs mean `simulated_no_delivery`. No automated acquisition, live delivery, meeting, revenue result or production readiness is claimed.
