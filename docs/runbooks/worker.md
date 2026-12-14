# Dry-run worker

This workload cannot send email. Successful work is a scheduling simulation. Local SQL and adapter fixtures are verified; managed connectivity and Trigger.dev operation are not.

## Native development

1. Complete managed development setup and apply all migrations. `004_dry_run_worker.sql` creates the NOLOGIN `outreach_worker` group, granting only schema usage and execution of two worker functions.
2. In the isolated development database, provision a dedicated `outreach_worker_dev` LOGIN with a strong private password, `NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`, and membership only in `outreach_worker`. Do not grant table privileges or application membership. Keep password provisioning out of version-controlled files and chat. See [Supabase roles](https://supabase.com/docs/guides/database/postgres/roles).
3. Copy `servers/worker/.env.example` to `servers/worker/.env`. Enter the dedicated connection URL and exact host. Use a direct/session-pooler TLS connection; a pooler username can include the project reference. Verify the actual project independently: host checks and acknowledgement cannot identify a mislabeled production URL. See [connection guidance](https://supabase.com/docs/guides/database/connecting-to-postgres).
4. Set `APP_ENV=development` and `WORKER_ENVIRONMENT_CONFIRMATION=isolated-development`. Tests use `test` / `isolated-test`. Production and standard administrator usernames are rejected. Keep this environment separate from `web_app`.
5. In the app, assign an eligible lead to an active campaign and approve separate messages. Open the lead's dry-run sequence form. Choose start time, recipient timezone, weekdays/hour window and increasing offsets (suggested 0/3/7/14). Turn off the global stop policy to exercise scheduling; there is still no sender.
6. Run `pnpm worker:once`. It processes up to five due jobs, closes its single database connection and exits. Rerun as needed; state persists between processes. Open Sequences and refresh for status and attempt history. This command needs no Trigger account and has no resident timer.

## Optional managed development

SDK/CLI/build are pinned at 4.9.7. After approving provider usage, configure an authorized development project/authentication and run `pnpm worker:dev`. It registers the task with the development service. No cron is declared: deliberately attach a development schedule to `outreachai-dry-run-sequences` only after reviewing costs. Development schedules require the CLI to remain running. Cloud task data contains IDs/counts, not message bodies or business documents.

No deployment has been performed. Any later authorized deployment must follow the [native/managed build path](https://trigger.dev/docs/cli-deploy-commands); never use local Docker or `--local-build`. There are no container files. Present configuration deliberately excludes production.

## Recovery and limits

Jobs use two-minute fenced leases and retained attempt history. Stale completion is ignored. A later tick recovers expired leases with exponential backoff (30 seconds increasing up to 15 minutes). Three attempts are allowed initially; manual retry can extend a job to five total attempts. Pausing records interrupted attempts and consumes that finite allowance. Exhaustion/permanent failure pauses enrollment. Inspect the cause, queue a retry, then explicitly resume. Retry does not reset history.

Replies, suppression, reassignment, edits, campaign pause, global stop and deletion cancel pending jobs. Re-enabling policy does not restore them. Reapproved messages may be enrolled only once old work is cancelled; completed simulated messages cannot be reused. A real delivery approval decision remains a separate future requirement.

Windows use recipient time; campaign daily caps use UTC and include running reservations. Delays cannot compress after downtime. Cloud execution expense is not included in the app's budget field. UI/export histories are bounded and the managed response cap can be lower. Hosted TLS/login, real multi-connection contention and full authenticated browser flows still require verification.
