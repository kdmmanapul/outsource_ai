"use client";

import Link from "next/link";
import {
  ArrowRight,
  Database,
  ExternalLink,
  KeyRound,
  LockKeyhole,
  Mail,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import s from "./control-pages.module.css";
import { ProposalDefaultsPanel } from "./proposal-defaults";

export function AccountsPreview({
  workspaceConfigured,
}: {
  workspaceConfigured: boolean;
}) {
  return (
    <>
      <div className={s.heading}>
        <div className={s.eyebrow}>
          <Settings2 size={14} />
          ACCOUNTS & SETTINGS
        </div>
        <h1>
          Your accounts. <em>One place.</em>
        </h1>
        <p>See what is ready, what needs setup and where to sign in.</p>
      </div>
      <div className={s.statusBanner}>
        <ShieldCheck size={21} />
        <div>
          <strong>Connection status, without guesswork</strong>
          <p>
            Local configuration is not a verified connection. Opening a provider
            website does not connect it to this app.
          </p>
        </div>
      </div>
      <section className={s.card} aria-label="Getting started">
        <h2>Setup & walkthrough</h2>
        <p>
          Follow the daily workflow, prepare your business email, understand API
          access, and check what still needs implementation.
        </p>
        <Link className={s.linkButton} href="/dashboard-preview/settings/guide">
          Open setup walkthrough
          <ArrowRight size={14} />
        </Link>
      </section>
      <ProposalDefaultsPanel />
      <div className={s.accountGrid}>
        <section className={s.card}>
          <div className={s.accountTitle}>
            <span className={s.accountIcon}>
              <Database size={21} />
            </span>
            <span className={s.badge}>
              {workspaceConfigured
                ? "CONFIGURED · UNVERIFIED"
                : "SETUP REQUIRED"}
            </span>
          </div>
          <h2>Private workspace</h2>
          <p>
            Supabase handles your operator login and saved business records.
          </p>
          <div className={s.connection}>
            <span className={s.pendingDot} />
            <span>
              {workspaceConfigured
                ? "Local web configuration passes validation; hosted access unverified."
                : "Local web configuration is incomplete or invalid."}
            </span>
          </div>
          <Link className={s.linkButton} href="/">
            <UserRound size={15} />
            {workspaceConfigured
              ? "Open workspace sign-in"
              : "Open workspace setup"}
            <ArrowRight size={14} />
          </Link>
          <details className={s.disclosure}>
            <summary>What needs to be configured?</summary>
            <ol>
              <li>Confirm an isolated Supabase development project.</li>
              <li>
                Fill the private web configuration and separate database
                configuration.
              </li>
              <li>
                Run the setup checker, apply authorized development migrations
                and provision an operator.
              </li>
              <li>Sign in and verify that records can be saved.</li>
            </ol>
          </details>
        </section>
        <section className={s.card}>
          <div className={s.accountTitle}>
            <span className={s.accountIcon}>
              <Mail size={21} />
            </span>
            <span className={s.badge}>NOT CONNECTED</span>
          </div>
          <h2>Email sender</h2>
          <p>
            No sending service selected yet. Email automation remains disabled.
          </p>
          <div className={s.connection}>
            <span className={s.pendingDot} />
            <span>
              Sender connection and live dispatch are not implemented.
            </span>
          </div>
          <details className={s.disclosure}>
            <summary>Set up a sending account</summary>
            <ol>
              <li>
                Choose an existing business mailbox or an outreach-email
                provider.
              </li>
              <li>
                Implement the appropriate connection flow and server-side
                credential storage.
              </li>
              <li>
                Verify the sender, limits, reply handling and opt-out behavior.
              </li>
              <li>Review a test message before authorizing live outreach.</li>
            </ol>
            <p>
              No account purchase or connection is required to explore the
              preview.
            </p>
          </details>
          <Link className={s.linkButton} href="/dashboard-preview/automation">
            Review the automation plan
            <ArrowRight size={14} />
          </Link>
        </section>
        <section className={s.card}>
          <div className={s.accountTitle}>
            <span className={s.accountIcon}>
              <Sparkles size={21} />
            </span>
            <span className={s.badge}>NOT CONNECTED</span>
          </div>
          <h2>AI research & drafting</h2>
          <p>
            Plan for OpenAI or Anthropic assistance. Current drafts are manually
            prepared examples.
          </p>
          <div className={s.connection}>
            <span className={s.pendingDot} />
            <span>
              No live AI provider adapter or usage metering is connected.
            </span>
          </div>
          <details className={s.disclosure}>
            <summary>How will API account setup work?</summary>
            <p>
              The integration needs a separate API account, server-side key
              handling and usage limits. This page does not collect keys or
              activate paid calls.
            </p>
            <p>
              Credential entry will become available when secure storage and the
              provider adapter are implemented.
            </p>
          </details>
          <span className={s.caption}>
            <KeyRound size={13} />
            No API key is stored in this browser.
          </span>
        </section>
        <section className={s.card}>
          <div className={s.accountTitle}>
            <span className={s.accountIcon}>
              <MessageSquare size={21} />
            </span>
            <span className={s.badge}>MANUAL CHANNELS</span>
          </div>
          <h2>Reddit & Facebook</h2>
          <p>
            Read the original request and send a reviewed reply using your own
            account.
          </p>
          <div className={s.connection}>
            <span className={s.pendingDot} />
            <span>
              No social-account connection or automated messaging is
              implemented.
            </span>
          </div>
          <div className={s.actions}>
            <a
              className={s.secondary}
              href="https://www.reddit.com/login/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Reddit login
              <ExternalLink size={13} />
            </a>
            <a
              className={s.secondary}
              href="https://www.facebook.com/login/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Facebook login
              <ExternalLink size={13} />
            </a>
          </div>
          <p className={s.caption}>
            These links open the websites only. They do not grant this app
            account access.
          </p>
        </section>
      </div>
      <section className={`${s.card} ${s.security}`}>
        <LockKeyhole size={22} />
        <div>
          <h2>Keep account access private.</h2>
          <p>
            Sign in to social platforms on their own websites. Provider
            passwords and API keys do not belong in lead notes, drafts or
            browser preferences.
          </p>
        </div>
        <Link href="/dashboard-preview/automation">
          Back to automation
          <ArrowRight size={14} />
        </Link>
      </section>
    </>
  );
}
