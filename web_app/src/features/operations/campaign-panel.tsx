import type { Campaign } from "@outreach/database";
import { weights, moneyInputValue } from "@outreach/core";
import { CommandForm } from "./command-form";
export function CampaignPanel({
  org,
  campaigns,
}: {
  org: string;
  campaigns: Campaign[];
}) {
  return (
    <>
      <p className="notice">
        Campaigns start paused. Review is always required. Practice sequences
        are available after setup; live email is not connected.
      </p>
      {campaigns.map((c) => (
        <details className="panel" key={c.id}>
          <summary>
            {c.name} <span className="badge">{c.status}</span>
          </summary>
          <CampaignForm org={org} campaign={c} />
        </details>
      ))}
      <details className="panel">
        <summary>Create campaign</summary>
        <CampaignForm org={org} />
      </details>
    </>
  );
}
function CampaignForm({
  org,
  campaign: c,
}: {
  org: string;
  campaign?: Campaign;
}) {
  return (
    <CommandForm
      org={org}
      operation="campaign"
      label={c ? "Update campaign" : "Create paused campaign"}
    >
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid-two">
        <label>
          Name
          <input name="name" defaultValue={c?.name} maxLength={200} required />
        </label>
        <label>
          Status
          <select name="status" defaultValue={c?.status ?? "paused"}>
            <option value="paused">Paused</option>
            <option value="active">Active</option>
          </select>
        </label>
      </div>
      <label>
        Offer and audience
        <textarea
          name="offer"
          defaultValue={c?.offer}
          maxLength={2000}
          required
        />
      </label>
      <div className="grid-two">
        <label>
          Minimum price (USD)
          <input
            name="min"
            type="number"
            min="0"
            step="0.01"
            defaultValue={moneyInputValue(c?.min_price_minor ?? 0)}
            required
          />
        </label>
        <label>
          Maximum price (USD)
          <input
            name="max"
            type="number"
            min="0"
            step="0.01"
            defaultValue={moneyInputValue(c?.max_price_minor ?? 0)}
            required
          />
        </label>
      </div>
      <label>
        Daily practice-run limit
        <input
          name="dailyLimit"
          type="number"
          min="1"
          max="100"
          defaultValue={c?.daily_limit ?? 10}
          required
        />
      </label>
      <details>
        <summary>Qualification weights</summary>
        <p>
          One score per signal. Verified evidence with confidence ≥ 0.7
          qualifies. Scores clamp to 0–100.
        </p>
        <textarea
          name="weights"
          rows={5}
          defaultValue={JSON.stringify(c?.weights ?? weights, null, 2)}
          required
        />
      </details>
    </CommandForm>
  );
}
