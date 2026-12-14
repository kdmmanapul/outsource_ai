# Continue development on your phone and desktop

Verified against OpenAI's current documentation on 2026-12-15. Menu names and availability can vary by app rollout and workspace policy.

Repository: [kdmmanapul/outsource_ai](https://github.com/kdmmanapul/outsource_ai). Its root contains the engineering project itself. Locally, this checkout is `C:\Users\USER\Downloads\Kodastra\outreach_ai_business\outreach_tech`. Business materials in the parent folder are outside the repository.

## Recommended: control the same PC from your phone

This keeps work on the existing Windows checkout and makes switching devices straightforward.

1. Update the desktop and ChatGPT mobile apps. Sign in to the same account and workspace.
2. On the PC, open **Settings → Connections → Control this Mac or PC → Set up/Add**. Approve remote access and any required identity verification.
3. Scan the displayed QR code with your phone and complete pairing.
4. Keep the PC powered, awake, online and the host app running. Remote work stops when that host is unavailable.
5. On your phone, open **Codex**, or **Remote** if your app still uses that label. Select the paired Windows PC and this project, then open the existing task to continue it. Use that task for prompts, diffs, results and approvals.
6. At your PC, reopen the same task and continue. Because execution stayed on the same host, you do not need a Git pull just to switch screens.

The phone controls Codex on the host; it does not execute this Node project locally. iOS and Android availability depends on rollout. If the entry is absent after updating, check account/workspace access and any admin Remote Control setting. For tasks using Windows Computer Use, the host desktop must also remain available/unlocked.

Official references: [Mobile](https://learn.chatgpt.com/docs/mobile) and [Remote connections](https://learn.chatgpt.com/docs/remote-connections).

## Alternative: use Codex Cloud when the PC is off

1. On the web or desktop, start a task with **Work in → Cloud**. Connect GitHub if prompted and grant access to this repository.
2. Select an available environment, or create a reusable one for `kdmmanapul/outsource_ai`.
3. Ask Codex to inspect `AGENTS.md`, `ARCHITECTURE.md` and `docs/status.md`, then prepare the Node version in `.node-version`, pnpm 9.15 and `pnpm install --frozen-lockfile`. This project does not require Docker or WSL.
4. Verify typecheck, lint, tests and build. For browser work, install Chromium with `pnpm exec playwright install chromium` and run `pnpm test:e2e`. Browser/runtime dependencies may need environment setup.
5. Review the setup before publishing a reusable environment. Initially omit Supabase/provider credentials; most local tests and preview development need no hosted service.
6. On your phone, select **Codex → Cloud** and the available environment. Continue the same cloud task from web or desktop when you return.

Cloud tasks have their own files and can run while the PC sleeps. Local `.env` files, processes, sign-ins and IndexedDB do not automatically transfer. See [Codex Cloud](https://learn.chatgpt.com/docs/cloud) and [environments](https://learn.chatgpt.com/docs/environments/modes).

## Move completed changes between a cloud checkout and this PC

Git synchronizes committed code. Use a feature branch and pull request for cloud changes; avoid simultaneous edits to the same branch in separate checkouts.

1. In the cloud task, request a named branch, tests, a commit and a push/PR when ready. Do not include credentials or lead backups.
2. Review and merge the pull request on GitHub.
3. On this PC, finish and commit any local changes first, then run from the engineering checkout:

   ```powershell
   git switch main
   git pull --ff-only origin main
   pnpm install --frozen-lockfile
   pnpm dev
   ```

4. To send local work back, commit reviewed changes to a branch, push it, and tell the cloud task which branch or commit to use. Keep unrelated work on separate branches. If fast-forward pull is rejected, reconcile the branches; do not force-push or discard local work.

Example task prompt:

> Work on kdmmanapul/outsource_ai. Read AGENTS.md, ARCHITECTURE.md, docs/status.md and docs/audits/2026-12-15-codebase.md. Fix audit item A1 on a feature branch, add regression coverage, run the relevant checks and summarize the diff. Do not send outreach, apply hosted migrations or use paid providers. Keep environment files and operational data out of Git.

## Developing on a phone versus using the outreach app on a phone

Remote Codex access is for continuing development. It does not publish the web app or synchronize browser records. The polished `/dashboard-preview` desk is currently development-only and stores leads in the browser where you entered them. On another browser/device it starts separately. `localhost:3000` on your phone refers to the phone, not this PC. Reliable shared lead data needs an authenticated hosted interface connected to persistence; publishing that and migrating local data are separate engineering tasks.

For current code quality and release blockers, see the [audit](../audits/2026-12-15-codebase.md). Do not treat a successful push or production build as a completed deployment.
