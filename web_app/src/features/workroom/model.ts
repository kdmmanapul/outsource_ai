import type {
  Contact,
  Observation,
  Message,
  Reply,
  Opportunity,
  SequenceEnrollment,
  JobRun,
} from "@outreach/database";
export type WorkroomInput = {
  contacts: ReadonlyArray<
    Pick<Contact, "id" | "name" | "campaign_id" | "suppressed" | "replied_at">
  >;
  evidence: ReadonlyArray<Pick<Observation, "contact_id">>;
  messages: ReadonlyArray<Pick<Message, "id" | "status">>;
  replies: ReadonlyArray<Pick<Reply, "id" | "classification">>;
  opportunities: ReadonlyArray<Pick<Opportunity, "id" | "stage">>;
  enrollments: ReadonlyArray<
    Pick<SequenceEnrollment, "id" | "status" | "contact_id">
  >;
  jobs: ReadonlyArray<Omit<JobRun, "lease_token">>;
  observedAt: string;
};
export type DeskId =
  "prospects" | "research" | "review" | "runner" | "replies" | "sales";
export type WorkroomDestination =
  "Leads" | "Campaigns" | "Sequences" | "Inbox" | "Pipeline" | "Import";
export type Desk = {
  id: DeskId;
  label: string;
  kind: "Operator" | "Dry-run worker";
  count: number;
  unit: string;
  state: string;
  tone: "neutral" | "waiting" | "active" | "attention";
  description: string;
  destination: WorkroomDestination;
};
export function workroomModel(data: WorkroomInput) {
  const at = Date.parse(data.observedAt);
  if (!Number.isFinite(at))
    throw new Error("Workroom requires a valid snapshot timestamp");
  const openContacts = data.contacts.filter(
    (c) => !c.suppressed && !c.replied_at,
  );
  const activeEnrollments = new Set(
    data.enrollments.filter((e) => e.status === "active").map((e) => e.id),
  );
  const running = data.jobs.filter(
    (j) =>
      j.status === "running" &&
      activeEnrollments.has(j.enrollment_id) &&
      j.lease_expires_at !== null &&
      Date.parse(j.lease_expires_at) > at,
  );
  const recovering = data.jobs.filter(
    (j) =>
      j.status === "running" &&
      (!activeEnrollments.has(j.enrollment_id) ||
        !j.lease_expires_at ||
        !(Date.parse(j.lease_expires_at) > at)),
  );
  const failed = data.jobs.filter((j) => j.status === "failed");
  const queued = data.jobs.filter((j) => j.status === "queued");
  const due = queued.filter(
    (j) =>
      activeEnrollments.has(j.enrollment_id) &&
      Date.parse(j.available_at) <= at,
  );
  const drafts = data.messages.filter((m) => m.status === "draft").length;
  const research = openContacts.filter(
    (c) => !data.evidence.some((e) => e.contact_id === c.id),
  ).length;
  const unassigned = openContacts.filter((c) => !c.campaign_id).length;
  const replyReview = data.replies.filter(
    (r) => r.classification === "review",
  ).length;
  const openSales = data.opportunities.filter(
    (o) => !["closed_lost", "payment_received"].includes(o.stage),
  ).length;
  const desks: Desk[] = [
    {
      id: "prospects",
      label: "Prospect desk",
      kind: "Operator",
      count: unassigned,
      unit: "unassigned prospects",
      state: unassigned ? "Needs assignment" : "No assignment queue",
      tone: unassigned ? "waiting" : "neutral",
      description:
        "Imported contacts awaiting a campaign. Intake is manual; no discovery agent is running.",
      destination: "Leads",
    },
    {
      id: "research",
      label: "Research desk",
      kind: "Operator",
      count: research,
      unit: "contacts without evidence",
      state: research ? "Needs research" : "No research queue",
      tone: research ? "waiting" : "neutral",
      description:
        "Eligible contacts with no saved research observations. Source review and evidence capture are manual.",
      destination: "Leads",
    },
    {
      id: "review",
      label: "Review desk",
      kind: "Operator",
      count: drafts,
      unit: "drafts awaiting review",
      state: drafts ? "Awaiting operator" : "No review queue",
      tone: drafts ? "waiting" : "neutral",
      description:
        "Human-authored drafts awaiting review. Approval remains an operator decision; AI writing is not configured.",
      destination: "Campaigns",
    },
    {
      id: "runner",
      label: "Worker station",
      kind: "Dry-run worker",
      count: running.length,
      unit: "running practice tasks",
      state:
        failed.length || recovering.length
          ? "Needs attention"
          : running.length
            ? "Running practice tasks"
            : queued.length
              ? "Work queued"
              : "No tasks running",
      tone:
        failed.length || recovering.length
          ? "attention"
          : running.length
            ? "active"
            : queued.length
              ? "waiting"
              : "neutral",
      description:
        "Runs approved practice schedules. These tasks never send email. Open Sequences to inspect, pause or retry them.",
      destination: "Sequences",
    },
    {
      id: "replies",
      label: "Reply desk",
      kind: "Operator",
      count: replyReview,
      unit: "replies needing review",
      state: replyReview ? "Needs classification" : "No reply review queue",
      tone: replyReview ? "waiting" : "neutral",
      description:
        "Manually recorded replies marked for review. Mailbox synchronization and automatic reply classification are not configured.",
      destination: "Inbox",
    },
    {
      id: "sales",
      label: "Sales desk",
      kind: "Operator",
      count: openSales,
      unit: "open opportunities",
      state: openSales ? "Operator follow-up" : "No open opportunities",
      tone: openSales ? "waiting" : "neutral",
      description:
        "Opportunities requiring sales work. A pipeline value is not collected revenue, and this view does not make commercial commitments.",
      destination: "Pipeline",
    },
  ];
  return {
    desks,
    running,
    recovering,
    failed,
    queued,
    due,
    simulated: data.jobs.filter(
      (j) => j.status === "succeeded" && j.result === "simulated_no_delivery",
    ).length,
  };
}
