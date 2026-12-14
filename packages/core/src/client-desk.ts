import { z } from "zod";
import { parseMoneyAmount } from "./revenue.ts";

export const deskStages = [
  "new",
  "contacted",
  "replied",
  "proposal",
  "negotiating",
  "won",
  "lost",
] as const;
const stageSchema = z.enum(deskStages);
const date = z.union([z.literal(""), z.iso.date()]);
const boundedMoney = z.number().int().min(0).max(100_000_000);
const id = z.uuid();
const timestamp = z.iso.datetime();
const sourceUrl = z
  .url()
  .max(2000)
  .refine(
    (value) => ["https:", "http:"].includes(new URL(value).protocol),
    "Use an http or https source URL.",
  );
export const defaultProposalDefaults = {
  scope:
    "One responsive website with agreed pages, enquiry form, deployment and two revision rounds.",
  exclusions:
    "Domain, hosting, paid tools, ecommerce, custom integrations and additional revisions are quoted separately.",
  priceMinor: 200_000,
  depositPercent: 50,
  timelineDays: 7,
  paymentTerms:
    "Remaining balance due before launch unless otherwise agreed in writing.",
};
export const proposalDefaultsSchema = z.object({
  scope: z.string().trim().min(10).max(6000),
  exclusions: z.string().trim().max(3000),
  priceMinor: boundedMoney.min(1),
  depositPercent: z.number().int().min(1).max(100),
  timelineDays: z.number().int().min(1).max(365),
  paymentTerms: z.string().trim().min(10).max(3000),
});
export type DeskProposalDefaults = z.infer<typeof proposalDefaultsSchema>;
const proposalSchema = z.object({
  id,
  version: z.number().int().min(1),
  scope: z.string().trim().min(10).max(6000),
  exclusions: z.string().trim().max(3000),
  priceMinor: boundedMoney.min(1),
  depositPercent: z.number().int().min(1).max(100),
  timelineDays: z.number().int().min(1).max(365),
  paymentTerms: z
    .string()
    .trim()
    .min(10)
    .max(3000)
    .default(defaultProposalDefaults.paymentTerms),
  status: z.enum(["draft", "sent", "accepted"]),
  contractReference: z.string().trim().max(300),
  createdAt: timestamp,
});
const receiptSchema = z.object({
  id,
  proposalId: id,
  amountMinor: boundedMoney.min(1),
  reference: z.string().trim().min(1).max(200),
  collectedAt: timestamp,
});
export const deskLeadSchema = z.object({
  id,
  name: z.string().trim().min(2).max(200),
  business: z.string().trim().min(2).max(200),
  sourceUrl,
  publishedAt: timestamp.nullable().optional(),
  contactRoute: z.string().trim().max(300),
  messageDraft: z.string().max(6000).default(""),
  request: z.string().trim().min(10).max(6000),
  budgetMinor: boundedMoney.nullable(),
  verified: z.boolean(),
  deadline: date,
  nextDate: date,
  nextAction: z.string().trim().max(500),
  stage: stageSchema,
  archived: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
  proposals: z.array(proposalSchema).max(20),
  receipts: z.array(receiptSchema).max(100),
  activity: z
    .array(
      z.object({
        id,
        at: timestamp,
        kind: z.enum([
          "change",
          "note",
          "contact",
          "reply",
          "proposal",
          "receipt",
        ]),
        text: z.string().min(1).max(6000),
      }),
    )
    .max(200),
});
export const deskStateSchema = z.object({
  version: z.literal(1),
  leads: z.array(deskLeadSchema).max(500),
  proposalDefaults: proposalDefaultsSchema.default(defaultProposalDefaults),
});
export type DeskState = z.infer<typeof deskStateSchema>;
export type DeskLead = z.infer<typeof deskLeadSchema>;
export type DeskProposal = z.infer<typeof proposalSchema>;
export const emptyDesk: DeskState = {
  version: 1,
  leads: [],
  proposalDefaults: defaultProposalDefaults,
};
export const leadInputSchema = deskLeadSchema.pick({
  name: true,
  business: true,
  sourceUrl: true,
  publishedAt: true,
  contactRoute: true,
  request: true,
  budgetMinor: true,
  verified: true,
  deadline: true,
  nextDate: true,
  nextAction: true,
});
export type DeskLeadInput = z.infer<typeof leadInputSchema>;
export type DeskCommand =
  | { type: "proposal_defaults"; input: DeskProposalDefaults }
  | { type: "add"; input: DeskLeadInput }
  | { type: "edit"; leadId: string; input: DeskLeadInput }
  | { type: "archive"; leadId: string; archived: boolean }
  | { type: "stage"; leadId: string; stage: DeskLead["stage"] }
  | { type: "note"; leadId: string; text: string }
  | { type: "outreach_draft"; leadId: string; text: string }
  | { type: "contact" | "reply"; leadId: string; text: string }
  | { type: "followup"; leadId: string; nextDate: string; nextAction: string }
  | {
      type: "proposal";
      leadId: string;
      scope: string;
      exclusions: string;
      priceMinor: number;
      depositPercent: number;
      timelineDays: number;
      paymentTerms?: string;
    }
  | { type: "proposal_sent"; leadId: string }
  | { type: "proposal_accepted"; leadId: string; contractReference: string }
  | {
      type: "receipt";
      leadId: string;
      amountMinor: number;
      reference: string;
      collectedAt: string;
    };

export function deskAmount(input: string): number {
  const amount = parseMoneyAmount(input);
  return boundedMoney.parse(amount);
}
export function deskMoney(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount / 100);
}
export function deskToday(now: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}
export function sourceIdentity(value: string): string {
  const url = new URL(value);
  url.hash = "";
  for (const key of [...url.searchParams.keys()])
    if (key.startsWith("utm_") || ["fbclid", "gclid"].includes(key))
      url.searchParams.delete(key);
  url.searchParams.sort();
  return url.toString().replace(/\/$/, "");
}
export function receivedFor(lead: DeskLead): number {
  return lead.receipts.reduce((sum, receipt) => sum + receipt.amountMinor, 0);
}
export function latestProposal(lead: DeskLead): DeskProposal | undefined {
  return lead.proposals.at(-1);
}
export function agreedProposal(lead: DeskLead): DeskProposal | undefined {
  for (let index = lead.proposals.length - 1; index >= 0; index--) {
    if (lead.proposals[index].status === "accepted")
      return lead.proposals[index];
  }
  return undefined;
}
export function depositFor(proposal: DeskProposal): number {
  return Math.round((proposal.priceMinor * proposal.depositPercent) / 100);
}
export function followupBucket(
  lead: DeskLead,
  today: string,
): "overdue" | "today" | "upcoming" | "none" {
  if (lead.archived || ["won", "lost"].includes(lead.stage) || !lead.nextDate)
    return "none";
  return lead.nextDate < today
    ? "overdue"
    : lead.nextDate === today
      ? "today"
      : "upcoming";
}
export type DeskDailyAction = {
  leadId: string;
  kind: "followup" | "verify" | "proposal" | "deposit" | "message" | "schedule";
  title: string;
  detail: string;
  priority: number;
  dueDate: string;
};
export function deskDailyActions(
  leads: DeskLead[],
  today: string,
): DeskDailyAction[] {
  const actions: DeskDailyAction[] = [];
  for (const lead of leads) {
    if (lead.archived || ["won", "lost"].includes(lead.stage)) continue;
    const base = { leadId: lead.id, dueDate: lead.nextDate };
    const bucket = followupBucket(lead, today);
    if (bucket === "overdue" || bucket === "today") {
      actions.push({
        ...base,
        kind: "followup",
        title: bucket === "overdue" ? "Overdue next action" : "Due today",
        detail: lead.nextAction,
        priority: bucket === "overdue" ? 0 : 1,
      });
    } else if (!lead.verified) {
      actions.push({
        ...base,
        kind: "verify",
        title: "Check the original request",
        detail:
          "Confirm availability, scope and stated budget before making an offer.",
        priority: 2,
      });
    } else if (bucket === "upcoming") {
      continue;
    } else if (
      latestProposal(lead)?.status === "draft" ||
      lead.stage === "replied"
    ) {
      actions.push({
        ...base,
        kind: "proposal",
        title: latestProposal(lead)
          ? "Review the proposal"
          : "Prepare a proposal",
        detail: "Confirm the scope, price, payment terms and timeline.",
        priority: 3,
      });
    } else if (
      agreedProposal(lead) &&
      receivedFor(lead) < depositFor(agreedProposal(lead)!)
    ) {
      actions.push({
        ...base,
        kind: "deposit",
        title: "Review the starting payment",
        detail: `${deskMoney(depositFor(agreedProposal(lead)!) - receivedFor(lead))} remains unrecorded. Check with the buyer; no charge is made here.`,
        priority: 4,
      });
    } else if (lead.stage === "new") {
      actions.push({
        ...base,
        kind: "message",
        title: lead.messageDraft
          ? "Review the first message"
          : "Draft the first message",
        detail:
          "Use the verified request and ask a specific scope or budget question.",
        priority: 5,
      });
    } else if (!lead.nextDate) {
      actions.push({
        ...base,
        kind: "schedule",
        title: "Set the next action",
        detail: "Choose a date and a concrete next step for this conversation.",
        priority: 6,
      });
    }
  }
  return actions.sort(
    (a, b) =>
      a.priority - b.priority ||
      a.dueDate.localeCompare(b.dueDate) ||
      a.leadId.localeCompare(b.leadId),
  );
}
function assertUnique(leads: DeskLead[]) {
  const ids = new Set<string>();
  const sources = new Set<string>();
  const receipts = new Set<string>();
  for (const lead of leads) {
    if (ids.has(lead.id)) throw new Error("Duplicate lead ID in backup.");
    ids.add(lead.id);
    const source = sourceIdentity(lead.sourceUrl);
    if (sources.has(source))
      throw new Error(
        "This source request is already in your workspace, including archived leads.",
      );
    sources.add(source);
    const proposalIds = new Set(lead.proposals.map((proposal) => proposal.id));
    if (proposalIds.size !== lead.proposals.length)
      throw new Error("Duplicate proposal ID.");
    if (
      lead.proposals.some((proposal, index) => proposal.version !== index + 1)
    )
      throw new Error("Proposal versions must stay in order.");
    for (const proposal of lead.proposals)
      if (proposal.status === "accepted" && !proposal.contractReference)
        throw new Error("An accepted proposal needs a contract reference.");
    for (const receipt of lead.receipts) {
      const proposal = lead.proposals.find(
        (item) => item.id === receipt.proposalId,
      );
      if (
        !proposal ||
        proposal.status !== "accepted" ||
        !proposal.contractReference
      )
        throw new Error(
          "Receipts must reference an accepted proposal and contract.",
        );
      const reference = receipt.reference.toLowerCase();
      if (receipts.has(reference))
        throw new Error("That receipt reference is already recorded.");
      receipts.add(reference);
    }
    if (
      receivedFor(lead) >
      (agreedProposal(lead)?.priceMinor ??
        latestProposal(lead)?.priceMinor ??
        0)
    )
      throw new Error(
        "Receipts cannot exceed the latest agreed project value.",
      );
    if (
      (lead.archived || ["won", "lost"].includes(lead.stage)) &&
      lead.nextDate
    )
      throw new Error(
        "Archived or closed leads cannot have pending follow-ups.",
      );
    if (lead.nextDate && !lead.nextAction.trim())
      throw new Error("Add a next action for the follow-up date.");
  }
}
export function readDeskState(input: unknown): DeskState {
  const state = deskStateSchema.parse(input);
  assertUnique(state.leads);
  if (new TextEncoder().encode(JSON.stringify(state)).length > 2_000_000)
    throw new Error(
      "Workspace is limited to 2 MB. Export a backup and archive completed work.",
    );
  return state;
}
export function mergeDeskBackup(
  current: DeskState,
  incoming: unknown,
): DeskState {
  const backup = readDeskState(incoming);
  const next = structuredClone(current);
  if (
    !current.leads.length &&
    JSON.stringify(current.proposalDefaults) ===
      JSON.stringify(defaultProposalDefaults)
  ) {
    next.proposalDefaults = backup.proposalDefaults;
  }
  for (const lead of backup.leads) {
    const existing = next.leads.find((item) => item.id === lead.id);
    if (existing && JSON.stringify(existing) !== JSON.stringify(lead))
      throw new Error(
        "Backup conflicts with an existing lead. No records were changed.",
      );
    if (!existing) next.leads.push(lead);
  }
  return readDeskState(next);
}
export function applyDeskCommand(
  state: DeskState,
  command: DeskCommand,
  context: { id: string; now: string },
): DeskState {
  id.parse(context.id);
  timestamp.parse(context.now);
  const next = structuredClone(readDeskState(state));
  if (command.type === "proposal_defaults") {
    next.proposalDefaults = proposalDefaultsSchema.parse(command.input);
  } else if (command.type === "add") {
    const input = leadInputSchema.parse(command.input);
    const lead: DeskLead = {
      ...input,
      id: context.id,
      messageDraft: "",
      stage: "new",
      archived: false,
      createdAt: context.now,
      updatedAt: context.now,
      proposals: [],
      receipts: [],
      activity: [
        {
          id: context.id,
          at: context.now,
          kind: "change",
          text: "Lead added manually.",
        },
      ],
    };
    next.leads.unshift(lead);
  } else {
    const lead = next.leads.find((item) => item.id === command.leadId);
    if (!lead) throw new Error("Lead no longer exists. Refresh the workspace.");
    if (lead.archived && command.type !== "archive")
      throw new Error("Restore the archived lead before making changes.");
    const event = {
      id: context.id,
      at: context.now,
      kind: "change" as DeskLead["activity"][number]["kind"],
      text: "",
    };
    if (command.type === "edit") {
      Object.assign(lead, leadInputSchema.parse(command.input));
      event.text = "Lead details updated.";
    }
    if (command.type === "outreach_draft") {
      lead.messageDraft = z.string().trim().max(6000).parse(command.text);
      event.text = "Outreach draft updated. Nothing sent.";
    }
    if (command.type === "archive") {
      lead.archived = command.archived;
      lead.nextDate = "";
      lead.nextAction = "";
      event.text = command.archived
        ? "Lead archived. Pending follow-up cleared."
        : "Lead restored.";
    }
    if (command.type === "stage") {
      lead.stage = stageSchema.parse(command.stage);
      if (["won", "lost", "replied"].includes(lead.stage)) {
        lead.nextDate = "";
        lead.nextAction = "";
      }
      event.text = `Stage changed to ${lead.stage}. No payment implied.`;
    }
    if (
      command.type === "note" ||
      command.type === "contact" ||
      command.type === "reply"
    ) {
      event.text = z.string().trim().min(1).max(6000).parse(command.text);
      event.kind = command.type;
      if (command.type === "contact") {
        if (["won", "lost"].includes(lead.stage))
          throw new Error("Reopen this lead before recording new outreach.");
        if (lead.stage === "new") lead.stage = "contacted";
      }
      if (command.type === "reply") {
        if (!["won", "lost"].includes(lead.stage)) lead.stage = "replied";
        lead.nextDate = "";
        lead.nextAction = "";
      }
    }
    if (command.type === "followup") {
      if (["won", "lost"].includes(lead.stage))
        throw new Error("Reopen the lead before scheduling a next action.");
      lead.nextDate = date.parse(command.nextDate);
      lead.nextAction = z.string().trim().max(500).parse(command.nextAction);
      event.text = lead.nextDate
        ? `Next action on ${lead.nextDate}: ${lead.nextAction}`
        : "Pending next action cleared.";
    }
    if (command.type === "proposal") {
      if (["won", "lost"].includes(lead.stage))
        throw new Error("Reopen the lead before revising its proposal.");
      const proposal = proposalSchema.parse({
        id: context.id,
        version: lead.proposals.length + 1,
        scope: command.scope,
        exclusions: command.exclusions,
        priceMinor: command.priceMinor,
        depositPercent: command.depositPercent,
        timelineDays: command.timelineDays,
        paymentTerms:
          command.paymentTerms ?? next.proposalDefaults.paymentTerms,
        status: "draft",
        contractReference: "",
        createdAt: context.now,
      });
      lead.proposals.push(proposal);
      event.kind = "proposal";
      event.text = `Proposal v${proposal.version} drafted. Earlier versions retained.`;
    }
    if (
      command.type === "proposal_sent" ||
      command.type === "proposal_accepted"
    ) {
      if (["won", "lost"].includes(lead.stage))
        throw new Error("Reopen the lead before updating a proposal.");
      const proposal = latestProposal(lead);
      if (!proposal) throw new Error("Create a proposal first.");
      if (command.type === "proposal_sent") {
        if (proposal.status !== "draft")
          throw new Error("This proposal is already marked sent or accepted.");
        proposal.status = "sent";
        lead.stage = "proposal";
        event.text = `You recorded proposal v${proposal.version} as sent manually. The app did not send it.`;
      } else {
        if (proposal.status !== "sent")
          throw new Error("Record the proposal as sent before accepting it.");
        proposal.contractReference = z
          .string()
          .trim()
          .min(1)
          .max(300)
          .parse(command.contractReference);
        proposal.status = "accepted";
        lead.stage = "negotiating";
        lead.nextDate = "";
        lead.nextAction = "";
        event.text = `Proposal v${proposal.version} accepted; contract reference recorded. No payment implied.`;
      }
      event.kind = "proposal";
    }
    if (command.type === "receipt") {
      const proposal = agreedProposal(lead);
      if (!proposal || proposal.status !== "accepted")
        throw new Error(
          "Accept a proposal and record its signed-contract reference first.",
        );
      const receipt = receiptSchema.parse({
        id: context.id,
        proposalId: proposal.id,
        amountMinor: command.amountMinor,
        reference: command.reference,
        collectedAt: command.collectedAt,
      });
      if (receipt.collectedAt > context.now)
        throw new Error("A received payment cannot be dated in the future.");
      lead.receipts.push(receipt);
      event.kind = "receipt";
      event.text = `${deskMoney(receipt.amountMinor)} receipt recorded manually (${receipt.reference}).`;
    }
    lead.updatedAt = context.now;
    if (lead.activity.length >= 200)
      throw new Error(
        "Lead activity limit reached. Export a backup before starting a new workspace.",
      );
    lead.activity.unshift(event);
  }
  return readDeskState(next);
}
export function proposalDocument(
  lead: DeskLead,
  proposal: DeskProposal,
): string {
  const deposit = depositFor(proposal);
  return `KODASTRA — WEBSITE PROPOSAL\nPrepared for ${lead.name} / ${lead.business}\nVersion ${proposal.version} · USD\n\nSCOPE\n${proposal.scope}\n\nEXCLUSIONS\n${proposal.exclusions || "Confirm exclusions before acceptance."}\n\nPRICE & PAYMENT\nProject total: ${deskMoney(proposal.priceMinor)}\nStarting payment (${proposal.depositPercent}%): ${deskMoney(deposit)}\nRemaining balance: ${deskMoney(proposal.priceMinor - deposit)}\n${proposal.paymentTerms}\n\nTIMELINE\n${proposal.timelineDays} calendar days after the starting payment, content and required access are received.\n\nCHANGES & ACCEPTANCE\nChanges outside this scope require a separate written quote. Confirm the scope, revision allowance, payment terms and delivery date in writing before work begins.\n${proposal.contractReference ? `Contract reference: ${proposal.contractReference}` : "Contract reference: awaiting agreement"}\n`;
}
