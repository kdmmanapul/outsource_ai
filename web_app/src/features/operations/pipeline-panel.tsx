import type { WorkspaceData } from "./queries";
import { CommandForm } from "./command-form";
import { moneyInputValue } from "@outreach/core";
export const stages = [
  "interested",
  "discovery_scheduled",
  "discovery_completed",
  "proposal_sent",
  "negotiation",
  "contract_signed",
  "payment_received",
  "closed_lost",
];
export function PipelinePanel({
  org,
  data,
  kanban,
}: {
  org: string;
  data: WorkspaceData;
  kanban: boolean;
}) {
  if (!data.opportunities.length)
    return (
      <div className="empty">
        <h2>No opportunities yet</h2>
        <p>Record an interested reply to create an opportunity.</p>
      </div>
    );
  return (
    <>
      {kanban && (
        <div className="kanban">
          {stages.map((stage) => (
            <section key={stage}>
              <h3>{stage.replaceAll("_", " ")}</h3>
              {data.opportunities
                .filter((o) => o.stage === stage)
                .map((o) => (
                  <article key={o.id}>
                    <b>
                      {data.contacts.find((c) => c.id === o.contact_id)?.name}
                    </b>
                    <p>
                      {new Intl.NumberFormat("en", {
                        style: "currency",
                        currency: o.currency,
                      }).format(o.value_minor / 100)}
                    </p>
                    <small>{o.next_action || "Set a next action"}</small>
                  </article>
                ))}
            </section>
          ))}
        </div>
      )}
      {data.opportunities.map((o) => (
        <details className="panel" key={o.id}>
          <summary>
            {data.contacts.find((c) => c.id === o.contact_id)?.name} ·{" "}
            {o.stage.replaceAll("_", " ")} · {o.currency}{" "}
            {(o.value_minor / 100).toFixed(2)}
          </summary>
          <CommandForm org={org} operation="opportunity">
            <input type="hidden" name="id" value={o.id} />
            <label>
              Stage
              <select name="stage" defaultValue={o.stage}>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <div className="grid-two">
              <label>
                Contract value ({o.currency})
                <input
                  name="value"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={moneyInputValue(o.value_minor)}
                  required
                />
              </label>
              <label>
                Currency
                <input
                  name="currency"
                  pattern="[A-Z]{3}"
                  defaultValue={o.currency}
                  required
                />
              </label>
            </div>
            <label>
              Signed contract reference
              <input
                name="contract"
                defaultValue={o.contract_reference ?? ""}
                maxLength={500}
              />
            </label>
            <label>
              Next action
              <textarea name="nextAction" defaultValue={o.next_action} />
            </label>
          </CommandForm>
          <h3>Collected payments</h3>
          {data.payments
            .filter((p) => p.opportunity_id === o.id)
            .map((p) => (
              <p key={p.id}>
                {p.currency} {(p.amount_minor / 100).toFixed(2)} · {p.reference}{" "}
                · {new Date(p.collected_at).toLocaleDateString()}
              </p>
            ))}
          <p>
            Record only money actually received. A signed contract reference is
            required. Unique references prevent duplicate entries.
          </p>
          <CommandForm
            org={org}
            operation="payment"
            label="Record collected payment"
          >
            <input type="hidden" name="opportunityId" value={o.id} />
            <input type="hidden" name="currency" value={o.currency} />
            <label>
              Amount received ({o.currency})
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
              />
            </label>
            <label>
              Payment reference
              <input name="reference" maxLength={200} required />
            </label>
            <label>
              Received at (local time)
              <input name="collectedAt" type="datetime-local" required />
            </label>
          </CommandForm>
        </details>
      ))}
    </>
  );
}
