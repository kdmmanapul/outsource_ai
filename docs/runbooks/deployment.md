# Deployment and recovery

Production deployment has not been attempted. Required gates: managed authentication/RLS tests, complete sender/worker/reply slice, sender compliance review, integration security checks, operational monitoring and all local checks. Do not treat a successful Next build as production readiness.

For the requested Render target, use the root `render.yaml` and [Render deployment runbook](render.md). The discovery/local-desk/Settings guide routes remain development-only and are not exposed by that production configuration.

For an alternative authorized development preview, import the engineering repository into Vercel and set the Next.js project root to `web_app`. Enable workspace files outside the root if required. Install from the workspace lockfile; build the web package. Set only the appropriate environment variables from the setup runbook. Use the matching Supabase project and configure allowed Auth URLs. Do not reuse production data for previews. Verify root/setup, authenticated sign-in, membership isolation, CSV import and sign-out after deployment.

GitHub Actions runs native Windows/Linux checks with no service containers and no production deployment job. Worker typechecking/tests are included; no task registration or cron activation occurs in CI. Managed tests require a separately provisioned test project and secrets; the default CI uses embedded PostgreSQL instead. See the [worker runbook](worker.md) before any authorized managed-worker setup.

To stop outbound policy, check Settings → global outbound kill switch. This cancels approved messages. Campaign pause also cancels its approvals. Current release has no sender, so no external messages can be dispatched. Once a sender exists, stop it at the provider too for already accepted work; application cancellation cannot recall accepted messages.

If a mutation fails, inspect the operator-facing error, audit records and server logs by operation/correlation ID. Retry imports and reply recording with the same identifiers. Payment references are unique; inspect the existing payment before retrying. Do not blindly replay unknown delivery outcomes when future sending is enabled.

Rollback application code through a known reviewed deployment on the selected host (Render for the Blueprint above). Database migrations are forward-only once applied; use compensating reviewed migrations and a tested managed backup restore plan. Never delete migrations or reset production. Restore procedures and recovery objectives still need validation with the actual managed projects.
