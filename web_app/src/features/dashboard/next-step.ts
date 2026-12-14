import type {
  Contact,
  Observation,
  Message,
  Reply,
  Opportunity,
} from "@outreach/database";
export type ProgressInput = {
  contacts: ReadonlyArray<
    Pick<Contact, "id" | "name" | "campaign_id" | "suppressed" | "replied_at">
  >;
  evidence: ReadonlyArray<Pick<Observation, "contact_id" | "verified">>;
  messages: ReadonlyArray<Pick<Message, "contact_id" | "status">>;
  replies: ReadonlyArray<Pick<Reply, "classification">>;
  opportunities: ReadonlyArray<Pick<Opportunity, "stage">>;
};
export type NextStep = {
  title: string;
  description: string;
  label: string;
  target: "Import" | "Leads" | "Campaigns" | "Inbox" | "Pipeline";
  contactId?: string;
};
export function nextAcquisitionStep(data: ProgressInput): NextStep {
  if (data.replies.some((r) => r.classification === "review"))
    return {
      title: "A reply needs your review",
      description:
        "Read and classify the recorded reply before planning more outreach.",
      label: "Review replies",
      target: "Inbox",
    };
  if (
    data.opportunities.some(
      (o) => !["closed_lost", "payment_received"].includes(o.stage),
    )
  )
    return {
      title: "Follow up on your opportunities",
      description:
        "Set the next sales action and record actual contract or payment progress.",
      label: "Open pipeline",
      target: "Pipeline",
    };
  if (
    data.messages.some(
      (m) =>
        m.status === "draft" &&
        data.contacts.some(
          (c) => c.id === m.contact_id && !c.suppressed && !c.replied_at,
        ),
    )
  )
    return {
      title: "A message is ready for your review",
      description:
        "Check its recipient and evidence, then approve it. Approval does not send email.",
      label: "Review drafts",
      target: "Campaigns",
    };
  const contacts = data.contacts.filter((c) => !c.suppressed && !c.replied_at);
  if (!contacts.length)
    return {
      title: data.contacts.length
        ? "Find your next prospect"
        : "Start with one prospect",
      description:
        "Import a small CSV or add a prospect manually. Research and drafting remain under your control.",
      label: "Import prospects",
      target: "Import",
    };
  const unassigned = contacts.find((c) => !c.campaign_id);
  if (unassigned)
    return {
      title: "Choose an offer for your prospect",
      description:
        "Assign a campaign before researching and drafting. Reassigning later cancels pending drafts.",
      label: "Choose campaign",
      target: "Leads",
      contactId: unassigned.id,
    };
  const research = contacts.find(
    (c) => !data.evidence.some((e) => e.contact_id === c.id && e.verified),
  );
  if (research)
    return {
      title: "Add a verified observation",
      description:
        "Review a source yourself and save evidence before writing a personalized message.",
      label: "Research prospect",
      target: "Leads",
      contactId: research.id,
    };
  const drafting = contacts.find(
    (c) =>
      !data.messages.some(
        (m) => m.contact_id === c.id && m.status !== "cancelled",
      ),
  );
  if (drafting)
    return {
      title: "Write a focused first message",
      description:
        "Use the verified observation, explain the offer and ask one clear question.",
      label: "Write message",
      target: "Leads",
      contactId: drafting.id,
    };
  return {
    title: "Review your approved work",
    description:
      "Inspect a practice run or record a reply from your mailbox. Live email is not connected.",
    label: "Open messages",
    target: "Campaigns",
  };
}
