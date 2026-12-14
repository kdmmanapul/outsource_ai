"use client";
import type { Contact } from "@outreach/database";
import type { WorkspaceData } from "./queries";
import { CommandForm } from "./command-form";
import { scoreContact } from "./lead-table";
import { SequenceCreate } from "@/features/sequences";
export function LeadDetail({
  contact: c,
  data,
  org,
  close,
}: {
  contact: Contact;
  data: WorkspaceData;
  org: string;
  close: () => void;
}) {
  const company = data.companies.find((co) => co.id === c.company_id);
  const evidence = data.evidence.filter((e) => e.contact_id === c.id);
  const score = scoreContact(c, data.evidence, data.campaigns);
  const campaign = data.campaigns.find((ca) => ca.id === c.campaign_id);
  return (
    <aside className="detail" aria-label="Lead detail">
      <div className="toolbar">
        <h2>{c.name}</h2>
        <button className="secondary" onClick={close}>
          Close
        </button>
      </div>
      <p>
        {c.email} · {company?.name}
      </p>
      <p className="badge">
        {score.score}/100 · {score.classification}
      </p>
      {c.suppressed && <p className="error">Suppressed. Outreach stopped.</p>}
      {c.replied_at && (
        <p className="notice">Reply received. Follow-ups stopped.</p>
      )}
      <section>
        <h3>Campaign assignment</h3>
        <CommandForm org={org} operation="assign" label="Assign campaign">
          <input type="hidden" name="contactId" value={c.id} />
          <label>
            Campaign
            <select
              name="campaignId"
              defaultValue={c.campaign_id ?? ""}
              required
            >
              <option value="" disabled>
                Select campaign
              </option>
              {data.campaigns.map((ca) => (
                <option value={ca.id} key={ca.id}>
                  {ca.name}
                </option>
              ))}
            </select>
          </label>
        </CommandForm>
      </section>
      <section>
        <h3>Research evidence</h3>
        <p>
          Record an observation from a source you reviewed. Verified means
          operator checked; it does not mean automated verification.
        </p>
        {evidence.map((e) => (
          <article className="evidence" key={e.id}>
            <span className="badge">
              {e.signal} · {e.verified ? "Operator verified" : "Inference"} ·{" "}
              {Math.round(e.confidence * 100)}%
            </span>
            <p>{e.observation}</p>
            <blockquote>{e.quote}</blockquote>
            <a href={e.source_url} target="_blank" rel="noreferrer">
              Source ↗
            </a>
            <small>{new Date(e.retrieved_at).toLocaleString()}</small>
          </article>
        ))}
        {score.factors.map((f) => (
          <p key={f.signal}>
            {f.signal}: {f.points > 0 ? "+" : ""}
            {f.points} points · evidence {f.evidenceId.slice(0, 8)}
          </p>
        ))}
        <details>
          <summary>Add evidence</summary>
          <CommandForm org={org} operation="evidence" label="Save evidence">
            <input type="hidden" name="contactId" value={c.id} />
            <label>
              Buying signal
              <select name="signal">
                {[
                  "developer",
                  "challenge",
                  "launch",
                  "funding",
                  "hiring",
                  "decision_maker",
                  "website",
                  "no_need",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Observation
              <textarea
                name="observation"
                minLength={10}
                maxLength={2000}
                required
              />
            </label>
            <label>
              Source URL
              <input name="sourceUrl" type="url" required />
            </label>
            <label>
              Supporting quotation
              <textarea name="quote" minLength={10} maxLength={4000} required />
            </label>
            <label>
              Confidence (0–1)
              <input
                name="confidence"
                type="number"
                step="0.05"
                min="0"
                max="1"
                defaultValue="0.8"
                required
              />
            </label>
            <label>
              Retrieved at (your local time)
              <input name="retrievedAt" type="datetime-local" required />
            </label>
            <label className="check">
              <input name="verified" type="checkbox" />I reviewed the source and
              verified this observation
            </label>
          </CommandForm>
        </details>
      </section>
      <section>
        <h3>Compose outreach</h3>
        <p>
          Manual drafting is available. AI generation and sending are not
          configured. Keep the first message under 120 words and include sender
          identity and opt-out instructions.
        </p>
        {campaign && !c.suppressed && !c.replied_at ? (
          <CommandForm org={org} operation="draft" label="Save for approval">
            <input type="hidden" name="contactId" value={c.id} />
            <label>
              Subject
              <input name="subject" maxLength={200} required />
            </label>
            <label>
              Message
              <textarea
                name="body"
                minLength={20}
                maxLength={4000}
                rows={6}
                required
              />
            </label>
            <label>
              Personalization rationale
              <input name="rationale" maxLength={2000} required />
            </label>
            <fieldset>
              <legend>Verified supporting evidence</legend>
              {evidence
                .filter((e) => e.verified)
                .map((e) => (
                  <label className="check" key={e.id}>
                    <input type="checkbox" name="evidenceIds" value={e.id} />
                    {e.observation}
                  </label>
                ))}
              {!evidence.some((e) => e.verified) && (
                <p>Add verified evidence before drafting.</p>
              )}
            </fieldset>
          </CommandForm>
        ) : (
          <p>
            Assign a campaign and ensure this contact is eligible for outreach.
          </p>
        )}
      </section>
      <section>
        <h3>Record an inbound reply</h3>
        <p>
          Manual entry from your mailbox. Classification is an operator
          decision. Every new reply stops pending outreach; interested replies
          create one opportunity.
        </p>
        <CommandForm org={org} operation="reply" label="Record reply">
          <input type="hidden" name="contactId" value={c.id} />
          <label>
            Unique mailbox message / event ID
            <input name="eventId" required maxLength={200} />
          </label>
          <label>
            Original reply
            <textarea name="body" required maxLength={10000} />
          </label>
          <label>
            Classification
            <select name="classification">
              {[
                "review",
                "interested",
                "meeting_requested",
                "pricing_inquiry",
                "needs_information",
                "follow_up_later",
                "referral",
                "not_interested",
                "unsubscribe",
                "out_of_office",
                "automated",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </CommandForm>
      </section>
      <section>
        <h3>Dry-run sequence</h3>
        <SequenceCreate
          org={org}
          contact={c}
          messages={data.messages}
          enrollments={data.enrollments}
        />
      </section>
      <section>
        <h3>Suppression</h3>
        <CommandForm
          org={org}
          operation="suppress"
          label="Suppress contact and cancel outreach"
        >
          <input type="hidden" name="contactId" value={c.id} />
        </CommandForm>
      </section>
      <details>
        <summary>Privacy deletion</summary>
        <p>
          Erase contact details, research, message content and reply content.
          Financial references and audit records remain. A restricted email hash
          prevents reimport. This cannot be undone.
        </p>
        <CommandForm
          org={org}
          operation="erase_contact"
          label="Erase contact information"
        >
          <input type="hidden" name="contactId" value={c.id} />
          <label className="check">
            <input type="checkbox" required />I am authorized to erase this
            contact and understand the retained records
          </label>
        </CommandForm>
      </details>
    </aside>
  );
}
