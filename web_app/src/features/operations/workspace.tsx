"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Organization } from "@outreach/database";
import { collectedRevenue, moneyInputValue } from "@outreach/core";
import {
  LayoutDashboard,
  Users,
  Building2,
  Upload,
  Send,
  Inbox,
  Columns3,
  Settings,
  ShieldCheck,
  ListOrdered,
  Armchair,
} from "lucide-react";
import { signOut } from "@/features/auth/actions";
import type { WorkspaceData } from "./queries";
import { LeadTable, scoreContact } from "./lead-table";
import { LeadDetail } from "./lead-detail";
import { ImportPanel } from "./import-panel";
import { CommandForm } from "./command-form";
import { CampaignPanel } from "./campaign-panel";
import { PipelinePanel } from "./pipeline-panel";
import { MessageReview } from "./message-review";
import { SequencePanel } from "@/features/sequences";
import { Workroom } from "@/features/workroom";
import { NextStepCard } from "@/features/dashboard";
const tabs = [
  { id: "Overview", icon: LayoutDashboard },
  { id: "Workroom", icon: Armchair },
  { id: "Leads", icon: Users },
  { id: "Companies", icon: Building2 },
  { id: "Import", icon: Upload },
  { id: "Campaigns", icon: Send },
  { id: "Sequences", icon: ListOrdered },
  { id: "Inbox", icon: Inbox },
  { id: "Pipeline", icon: Columns3 },
  { id: "Settings", icon: Settings },
] as const;
type Tab = (typeof tabs)[number]["id"];
export function Workspace({
  org,
  organizations,
  data,
}: {
  org: Organization;
  organizations: Organization[];
  data: WorkspaceData;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Overview");
  const [selected, setSelected] = useState<string | null>(null);
  const [kanban, setKanban] = useState(true);
  const contact = data.contacts.find((c) => c.id === selected);
  const drafts = data.messages.filter((m) => m.status === "draft");
  const revenue = collectedRevenue(
    data.payments.map((p) => ({
      amount: p.amount_minor,
      currency: p.currency,
      status: p.status,
    })),
  );
  return (
    <div className="app">
      <aside className="sidebar">
        <Link className="wordmark" href="/">
          ◈ OutreachAI
        </Link>
        <select
          aria-label="Organization"
          value={org.id}
          onChange={(e) => {
            router.push(`/?org=${e.target.value}`);
          }}
        >
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <small className="nav-label">ACQUISITION WORKSPACE</small>
        <nav>
          {tabs.map((t) => (
            <button
              aria-current={tab === t.id ? "page" : undefined}
              className={tab === t.id ? "active" : ""}
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setSelected(null);
              }}
            >
              <t.icon size={17} />
              {t.id}
              {t.id === "Campaigns" && drafts.length > 0 && (
                <span className="count">{drafts.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={16} />
          <small>Private operator workspace</small>
          <form action={signOut}>
            <button className="secondary">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="main">
        <header>
          <div>
            <small>Kodastra / Acquisition</small>
            <h1>{tab}</h1>
          </div>
          <span className={`status ${org.outbound_stopped ? "stopped" : ""}`}>
            {org.outbound_stopped
              ? "Scheduled runs paused"
              : "Practice schedules enabled"}{" "}
            · email not connected
          </span>
        </header>
        <div className="content">
          {tab !== "Workroom" && (
            <p className="notice">
              Manual operations release · live research, AI generation and
              automated email are not configured. Dry runs never send email.
            </p>
          )}
          {(tab === "Overview" || tab === "Workroom") && (
            <NextStepCard
              data={data}
              onNavigate={(target, contactId) => {
                setTab(target);
                setSelected(contactId ?? null);
              }}
            />
          )}
          {tab === "Workroom" && (
            <Workroom
              data={data}
              onOpen={setTab}
              onRefresh={() => router.refresh()}
            />
          )}
          {tab === "Overview" && (
            <>
              <div className="metrics">
                <Metric
                  label="Prospects"
                  value={String(data.contacts.length)}
                />
                <Metric
                  label="Qualified (60+)"
                  value={String(
                    data.contacts.filter(
                      (c) =>
                        scoreContact(c, data.evidence, data.campaigns).score >=
                        60,
                    ).length,
                  )}
                />
                <Metric
                  label="Awaiting approval"
                  value={String(drafts.length)}
                />
                <Metric
                  label="Opportunities"
                  value={String(data.opportunities.length)}
                />
              </div>
              <section className="panel">
                <h2>Collected revenue</h2>
                {Object.entries(revenue).length ? (
                  Object.entries(revenue).map(([currency, total]) => (
                    <p className="revenue" key={currency}>
                      {new Intl.NumberFormat("en", {
                        style: "currency",
                        currency,
                      }).format(total / 100)}
                    </p>
                  ))
                ) : (
                  <p className="revenue">No payments recorded</p>
                )}
                <p>
                  Actual receipts only. Pipeline value and unpaid contracts are
                  excluded.
                </p>
              </section>
              <div className="grid-two">
                <details className="panel">
                  <summary>How the workflow works</summary>
                  <ol>
                    <li>Import prospects and review their source.</li>
                    <li>
                      Assign a campaign, record evidence and inspect
                      qualification.
                    </li>
                    <li>Write a message and review it in Campaigns.</li>
                    <li>
                      Record replies, then manage opportunities and receipts.
                    </li>
                  </ol>
                </details>
                <section className="panel">
                  <h2>Recent operator activity</h2>
                  {data.audit.length ? (
                    data.audit.slice(0, 10).map((a) => (
                      <p key={a.id} className="activity">
                        <b>{a.action.replaceAll("_", " ")}</b>
                        <small>{new Date(a.created_at).toLocaleString()}</small>
                      </p>
                    ))
                  ) : (
                    <p>No activity yet.</p>
                  )}
                </section>
              </div>
            </>
          )}
          {tab === "Leads" && (
            <>
              <details className="panel">
                <summary>Add prospect manually</summary>
                <CommandForm
                  org={org.id}
                  operation="manual"
                  label="Add prospect"
                >
                  {[
                    "name",
                    "email",
                    "company",
                    "domain",
                    "role",
                    "country",
                  ].map((field) => (
                    <label key={field}>
                      {field}
                      <input
                        name={field}
                        type={field === "email" ? "email" : "text"}
                        required={!["role", "country"].includes(field)}
                      />
                    </label>
                  ))}
                </CommandForm>
              </details>
              <LeadTable {...data} onSelect={setSelected} />
            </>
          )}
          {tab === "Companies" && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Domain</th>
                    <th>Contacts</th>
                    <th>Added</th>
                  </tr>
                </thead>
                <tbody>
                  {data.companies.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{c.domain}</td>
                      <td>
                        {
                          data.contacts.filter((co) => co.company_id === c.id)
                            .length
                        }
                      </td>
                      <td>{new Date(c.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.companies.length && (
                <p className="empty">
                  Companies are created from imported prospects.
                </p>
              )}
            </div>
          )}
          {tab === "Import" && <ImportPanel org={org.id} />}
          {tab === "Campaigns" && (
            <>
              <section className="panel">
                <h2>
                  Message approval queue{" "}
                  <span className="badge">{drafts.length}</span>
                </h2>
                {!data.messages.length && (
                  <p>
                    No messages. Open a lead to record evidence and compose
                    outreach.
                  </p>
                )}
                {data.messages.map((m) => (
                  <article className="message" key={m.id}>
                    <div className="toolbar">
                      <b>
                        {data.contacts.find((c) => c.id === m.contact_id)?.name}{" "}
                        · {m.subject}
                      </b>
                      <span className="badge">
                        {m.status === "dry_run"
                          ? "Dry run · no send"
                          : m.status}
                      </span>
                    </div>
                    <p className="pre-wrap">{m.body}</p>
                    <small>
                      Rationale: {m.rationale} · {m.evidence_ids.length}{" "}
                      evidence references
                    </small>
                    {m.status === "draft" && (
                      <CommandForm
                        org={org.id}
                        operation="approve"
                        label="Approve reviewed message"
                      >
                        <input type="hidden" name="messageId" value={m.id} />
                        <label className="check">
                          <input type="checkbox" required />I checked the
                          claims, recipient, sender identity and opt-out wording
                        </label>
                      </CommandForm>
                    )}
                    {m.status === "approved" &&
                      !data.jobs.some(
                        (j) =>
                          j.message_id === m.id &&
                          ["queued", "running", "failed"].includes(j.status),
                      ) && (
                        <CommandForm
                          org={org.id}
                          operation="dry_run"
                          label="Record dry run · no email"
                        >
                          <input type="hidden" name="messageId" value={m.id} />
                        </CommandForm>
                      )}
                    <MessageReview org={org.id} message={m} />
                  </article>
                ))}
              </section>
              <CampaignPanel org={org.id} campaigns={data.campaigns} />
            </>
          )}
          {tab === "Sequences" && (
            <>
              <button className="secondary" onClick={() => router.refresh()}>
                Refresh job status
              </button>
              <SequencePanel
                org={org.id}
                contacts={data.contacts}
                enrollments={data.enrollments}
                jobs={data.jobs}
                attempts={data.attempts}
                messages={data.messages}
              />
            </>
          )}
          {tab === "Inbox" && (
            <section className="panel">
              <h2>Recorded replies</h2>
              <p>
                Open a contact to record a reply from your mailbox. Automated
                ingestion is not configured.
              </p>
              {data.replies.map((r) => (
                <article className="message" key={r.id}>
                  <button
                    className="text-button"
                    onClick={() => setSelected(r.contact_id)}
                  >
                    {data.contacts.find((c) => c.id === r.contact_id)?.name}
                  </button>
                  <span className="badge">
                    {r.classification.replaceAll("_", " ")}
                  </span>
                  <p className="pre-wrap">{r.body}</p>
                  <small>{new Date(r.created_at).toLocaleString()}</small>
                </article>
              ))}
              {!data.replies.length && (
                <div className="empty">No replies recorded.</div>
              )}
            </section>
          )}
          {tab === "Pipeline" && (
            <>
              <div className="toolbar">
                <p>Contracts and receipts are tracked separately.</p>
                <button
                  className="secondary"
                  onClick={() => setKanban(!kanban)}
                >
                  {kanban ? "Show list" : "Show Kanban"}
                </button>
              </div>
              <PipelinePanel org={org.id} data={data} kanban={kanban} />
            </>
          )}
          {tab === "Settings" && (
            <>
              <section className="panel">
                <h2>Outbound controls</h2>
                <p>
                  Stopping outbound cancels approved messages. Restarting policy
                  does not restore them. No live sender is installed.
                </p>
                <CommandForm org={org.id} operation="controls">
                  <label className="check">
                    <input
                      name="stopped"
                      type="checkbox"
                      defaultChecked={org.outbound_stopped}
                    />
                    Global outbound kill switch
                  </label>
                  <label>
                    Daily budget (USD)
                    <input
                      name="budget"
                      type="number"
                      min="0"
                      step="0.01"
                      defaultValue={moneyInputValue(org.daily_budget_minor)}
                      required
                    />
                  </label>
                </CommandForm>
                <small>
                  This saves a planning limit. Automatic cost tracking and
                  enforcement are not connected yet.
                </small>
              </section>
              <section className="panel">
                <h2>Data export</h2>
                <p>
                  <a href={`/api/export?org=${org.id}`}>
                    Download current operator view as JSON
                  </a>
                </p>
                <p>
                  Exports have the same record limits as this view. Contact
                  deletion is available inside each lead.
                </p>
              </section>
              <section className="panel">
                <h2>Integration readiness</h2>
                <table>
                  <tbody>
                    {[
                      "Supabase Auth and PostgreSQL: configured",
                      "CSV discovery: available",
                      "Research: manual evidence capture",
                      "AI personalization: not configured",
                      "Email verification: not configured",
                      "Outbound email and webhooks: not configured",
                      "Dry-run worker: implemented; separate configuration required",
                      "Calendly and Discord: not configured",
                    ].map((text) => (
                      <tr key={text}>
                        <td>{text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          )}
          <footer>
            Views load the newest 1,000 contacts/messages/opportunities, 100
            campaigns, 5,000 observations/payments, 1,000 sequences, 4,000 jobs
            and 10,000 attempts (subject to the managed database response cap).
            Totals describe loaded records; use database reporting before
            exceeding these limits.
          </footer>
        </div>
      </main>
      {contact && (
        <LeadDetail
          contact={contact}
          data={data}
          org={org.id}
          close={() => setSelected(null)}
        />
      )}
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
