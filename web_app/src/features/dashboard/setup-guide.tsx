import Link from "next/link";
import s from "./setup-guide.module.css";

export function SetupGuide({
  workspaceConfigured,
}: {
  workspaceConfigured: boolean;
}) {
  return (
    <div className={s.guide}>
      <Link href="/dashboard-preview/settings">← Back to Settings</Link>
      <p className={s.eyebrow}>SETUP & WALKTHROUGH</p>
      <h1>From first search to a real conversation.</h1>
      <p>
        Start with discovery and a reviewed manual workflow. Add accounts only
        when the feature needs them.
      </p>
      <aside className={s.callout} aria-label="What to do next">
        <h2>Your next steps</h2>
        <ol>
          <li>
            Find a recent opportunity, verify the original brief, and save a
            lead.
          </li>
          <li>Prepare your business mailbox for manual replies.</li>
          <li>
            Set up the private workspace if you need authenticated records.
            Browser-local lead sync, automated email and AI integrations still
            need implementation.
          </li>
        </ol>
        <p>No email or AI API key is required for public discovery.</p>
      </aside>
      <nav className={s.contents} aria-label="Walkthrough sections">
        <a href="#daily-workflow">Daily workflow</a>
        <a href="#workspace">Workspace & devices</a>
        <a href="#email">Email setup</a>
        <a href="#api-access">API keys & access</a>
        <a href="#verification">Check that it works</a>
        <a href="#troubleshooting">Troubleshooting</a>
      </nav>
      <section id="daily-workflow">
        <h2>1. Run your daily workflow</h2>
        <ol>
          <li>
            <strong>Discover.</strong> Open Discover opportunities and select
            Find opportunities. Start with Fresh · 0–2 days, then choose your
            service, source and work type. Jobs, contracts and client projects
            are all available.
          </li>
          <li>
            <strong>Verify.</strong> Open the original listing. Check that it is
            open, what the buyer or employer needs, the budget/currency, and
            whether agencies can apply. Similar posts on different sites may be
            the same prospect.
          </li>
          <li>
            <strong>Save.</strong> Choose Add to my leads. The saved record
            starts unverified and retains its original posting date. Review its
            source and contact route before marking it verified.
          </li>
          <li>
            <strong>Prepare.</strong> In the lead desk, record the next action
            and date, and prepare a scoped proposal. Proposal defaults in
            Settings apply to new drafts; existing versions stay unchanged.
          </li>
          <li>
            <strong>Review and send manually.</strong> Check facts and pricing.
            Copy the reviewed text into your own mailbox or the platform’s
            application flow. The app does not send it or submit applications.
          </li>
          <li>
            <strong>Track.</strong> Record the contact/reply, update the stage
            and follow-up date, and revisit Today. Record a receipt only after
            verifying payment and linking the accepted proposal/contract.
          </li>
          <li>
            <strong>Back up.</strong> Export a backup from the working lead desk
            regularly, especially before changing devices or clearing browser
            data.
          </li>
        </ol>
        <div className={s.actions}>
          <Link href="/dashboard-preview/discover">Open discovery →</Link>
          <Link href="/dashboard-preview">Open lead desk →</Link>
          <Link href="/dashboard-preview?tab=today">Open Today →</Link>
        </div>
      </section>
      <section id="workspace">
        <h2>2. Choose where your records live</h2>
        <p>
          <strong>Local lead desk:</strong> discovery imports, proposals and
          receipts save in this browser. They do not automatically appear on
          your phone, another browser or another computer. Export and import
          backups to transfer them manually.
        </p>
        <p>
          <strong>Private workspace:</strong> Supabase supports the separate
          authenticated workflow. Connecting it does not transfer or sync the
          local lead desk. Cloud sync for those local records is still a
          development task.
        </p>
        <p className={s.status}>
          Private workspace configuration:{" "}
          {workspaceConfigured
            ? "Present and locally validated; hosted access still unverified."
            : "Setup required; local web configuration is incomplete or invalid."}
        </p>
        <ol>
          <li>
            Create or confirm an isolated Supabase development project and
            provision your internal operator account. Keep public sign-ups
            disabled.
          </li>
          <li>
            Have the developer configure the project URL and publishable key,
            then explicitly authorize development migrations and operator
            bootstrap for that isolated project.
          </li>
          <li>
            Sign in through Workspace setup, save a real test record, and verify
            access and persistence in the authenticated workflow.
          </li>
        </ol>
        <details>
          <summary>Developer configuration reference</summary>
          <p>
            From the repository root, <code>pnpm setup:local</code> creates
            private templates without overwriting existing files. Fill them
            privately, then run <code>pnpm check:setup</code>. No migration runs
            automatically.
          </p>
          <ul>
            <li>
              <code>web_app/.env.local</code>: <code>APP_ENV=development</code>,{" "}
              <code>SUPABASE_URL</code>, <code>SUPABASE_PUBLISHABLE_KEY</code>.
              Use the publishable/anon key, never a service-role or
              database-admin credential.
            </li>
            <li>
              Root <code>.env</code>: database administration only. Configure{" "}
              <code>DATABASE_URL</code>, <code>DEVELOPMENT_DATABASE_HOST</code>,{" "}
              <code>
                DATABASE_ENVIRONMENT_CONFIRMATION=isolated-development
              </code>{" "}
              and <code>BOOTSTRAP_USER_ID</code> after confirming the isolated
              project identity.
            </li>
            <li>
              Follow <code>docs/runbooks/setup.md</code> for authorized
              migration/bootstrap and separate hosted tests. Restart the app
              after changing web configuration.
            </li>
          </ul>
        </details>
        <Link href="/">Open workspace setup →</Link>
      </section>
      <section id="email">
        <h2>3. Set up your business email</h2>
        <p className={s.status}>
          Manual email: use your own mailbox. In-app sender connection and
          automatic sending: not implemented.
        </p>
        <ol>
          <li>
            <strong>Choose the sender.</strong> Use a business mailbox on a
            domain you control. Set the sender name, signature and monitored
            reply address.
          </li>
          <li>
            <strong>Authenticate the domain.</strong> Follow your
            mailbox/provider’s instructions for SPF, DKIM and DMARC. Use its
            exact DNS records and verify them in its dashboard; this app does
            not check DNS or mailbox readiness.
          </li>
          <li>
            <strong>Test manually.</strong> Send to an inbox you control and
            reply back. Check the sender identity, delivery, spam placement and
            reply routing.
          </li>
          <li>
            <strong>Start with a reviewed message.</strong> Verify the contact
            and source, personalize the proposal, include appropriate
            identification and an opt-out route, and respect the original
            platform’s application rules.
          </li>
        </ol>
        <details>
          <summary>What is needed before the app can send email?</summary>
          <p>
            Select a mailbox or sending provider, then implement its supported
            OAuth/API connection, server-side credential storage, sender
            verification, approved-message dispatch, limits, duplicate-send
            protection, reply handling, unsubscribe/suppression handling and
            delivery reconciliation. Verify an explicitly authorized test send
            before enabling live sending.
          </p>
          <p>
            Connecting a mailbox or adding an API key alone will not enable
            these missing features. Dry-run sequences simulate work and never
            deliver email.
          </p>
        </details>
        <Link href="/dashboard-preview/automation">
          Review automation capabilities →
        </Link>
      </section>
      <section id="api-access">
        <h2>4. API keys and source access</h2>
        <div className={s.tableWrap}>
          <table>
            <caption>What each integration needs today</caption>
            <thead>
              <tr>
                <th>Integration</th>
                <th>Current support</th>
                <th>Your setup action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Public discovery</th>
                <td>
                  Public readers are implemented; availability varies by source.
                </td>
                <td>
                  No API key required. Check Source status after each search.
                  Network permissions do not override provider restrictions.
                </td>
              </tr>
              <tr>
                <th>LinkedIn / Reddit</th>
                <td>
                  LinkedIn public job cards only; Reddit public readers may be
                  denied. No private-account or social-message connection.
                </td>
                <td>
                  Respect rate limits and access denials. Opening or signing in
                  on a provider website does not connect the app.
                </td>
              </tr>
              <tr>
                <th>Upwork</th>
                <td>API setup required; no connected reader.</td>
                <td>
                  Obtain marketplace-search approval for an Upwork application.
                  The developer must then implement the approved OAuth/GraphQL
                  integration and verify its permitted scopes.
                </td>
              </tr>
              <tr>
                <th>AI drafting</th>
                <td>No live OpenAI/Anthropic adapter or usage metering.</td>
                <td>
                  Choose a provider when implementing the feature. Its API
                  account/billing is separate from a consumer chat subscription;
                  review spend limits before enabling calls. A key is not needed
                  for today’s manual workflow.
                </td>
              </tr>
              <tr>
                <th>Email provider</th>
                <td>No sender adapter or live dispatch.</td>
                <td>
                  Prepare the business mailbox first. Add credentials only after
                  its supported connector and secure storage exist.
                </td>
              </tr>
              <tr>
                <th>Dry-run worker</th>
                <td>
                  Independent simulated execution is implemented; managed access
                  remains unverified.
                </td>
                <td>
                  Optional: an isolated database and limited worker login, plus
                  a Trigger.dev development project for its CLI flow. No
                  schedule is activated. Follow the worker runbook with your
                  developer.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <details>
          <summary>Where do keys go when a connector is ready?</summary>
          <p>
            Use the host’s secure server-side secret settings and the exact
            variable names/destinations documented by that implemented
            connector. Use limited scopes, separate development credentials and
            rotate revoked keys there. The current email, AI and Upwork
            connectors do not consume a key yet, so no key value is requested
            here.
          </p>
          <p>
            Do not put passwords, tokens or admin keys in lead notes, backups,
            browser storage, chat or GitHub. Only the Supabase URL and
            publishable key belong in the web configuration described above;
            database and worker credentials stay separate.
          </p>
        </details>
      </section>
      <section id="verification">
        <h2>5. Check that it works</h2>
        <ul>
          <li>
            <strong>Discovery:</strong> Source status shows which readers
            loaded, failed, are paused for a rate limit or need setup. An
            unavailable source is not evidence that no opportunities exist.
          </li>
          <li>
            <strong>Local records:</strong> save a lead, reload the desk, export
            a backup, and confirm the record remains. This checks this browser
            only.
          </li>
          <li>
            <strong>Hosted workspace:</strong> a successful configuration check
            is followed by a real sign-in and saved-record check. Local
            validation alone does not prove hosted access.
          </li>
          <li>
            <strong>Email:</strong> your own manual send-and-reply test works.
            The app must still show automated sending as unavailable until its
            connector is implemented and tested.
          </li>
          <li>
            <strong>Phone preview:</strong> in Cloud environment settings, add
            HTTP preview port 3000 and Apply to this chat. Keep the development
            server running; the hosted preview is authenticated. This does not
            sync browser-local lead data.
          </li>
        </ul>
      </section>
      <section id="troubleshooting">
        <h2>6. When something needs attention</h2>
        <details>
          <summary>Source is rate limited, denied or empty</summary>
          <p>
            Wait until the displayed retry time for rate limits. For denied
            access, review source/network permissions and any approved API
            requirements; use the original website manually where available. Do
            not bypass an access denial. An empty loaded batch may simply have
            no matches for the selected age, service or work type.
          </p>
        </details>
        <details>
          <summary>I can’t see my leads on another device</summary>
          <p>
            The local desk belongs to the browser that saved it. Use a backup to
            transfer records. Cloud sync is not implemented for this desk, even
            after the separate Supabase workspace is configured.
          </p>
        </details>
        <details>
          <summary>I added a key but nothing connected</summary>
          <p>
            Only implemented adapters can use credentials. Email, AI drafting
            and Upwork still need integration work; adding unused environment
            values cannot activate them. Ask the developer to verify the
            specific connector without exposing the key.
          </p>
        </details>
        <details>
          <summary>
            Can the app purchase accounts or send outreach during setup?
          </summary>
          <p>
            This walkthrough performs no account purchase, API call, credential
            submission or sending action. Any future paid service, schedule or
            live dispatch needs a concrete implementation and explicit
            authorization.
          </p>
        </details>
      </section>
      <Link href="/dashboard-preview/settings">
        Return to Accounts & Settings →
      </Link>
    </div>
  );
}
