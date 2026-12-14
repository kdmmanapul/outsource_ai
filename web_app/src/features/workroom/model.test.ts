import { describe, it, expect } from "vitest";
import { workroomModel, type WorkroomInput } from "./model";
const observedAt = "2026-12-14T09:00:00.000Z";
const empty: WorkroomInput = {
  contacts: [],
  evidence: [],
  messages: [],
  replies: [],
  opportunities: [],
  enrollments: [],
  jobs: [],
  observedAt,
};
const job: WorkroomInput["jobs"][number] = {
  id: "job-1",
  organization_id: "org",
  enrollment_id: "enrollment",
  message_id: "message",
  step: 1,
  delay_days: 0,
  kind: "dry_run",
  status: "running",
  due_at: observedAt,
  available_at: observedAt,
  attempts: 1,
  max_attempts: 3,
  lease_expires_at: "2026-12-14T09:02:00.000Z",
  started_at: observedAt,
  completed_at: null,
  last_error_code: null,
  result: null,
  created_at: observedAt,
};
describe("truthful workroom state", () => {
  it("does not invent active agents or tasks for an empty workspace", () => {
    const model = workroomModel(empty);
    expect(model.running).toHaveLength(0);
    expect(
      model.desks.every((d) => d.count === 0 && d.tone === "neutral"),
    ).toBe(true);
    expect(model.desks.filter((d) => d.kind === "Operator")).toHaveLength(5);
  });
  it("counts only valid leases in known active enrollments as running", () => {
    const data = {
      ...empty,
      enrollments: [
        { id: "enrollment", status: "active" as const, contact_id: "contact" },
      ],
      jobs: [
        job,
        { ...job, id: "expired", lease_expires_at: observedAt },
        { ...job, id: "missing", lease_expires_at: null },
      ],
    };
    const model = workroomModel(data);
    expect(model.running.map((j) => j.id)).toEqual(["job-1"]);
    expect(model.recovering).toHaveLength(2);
    expect(model.desks.find((d) => d.id === "runner")?.tone).toBe("attention");
  });
  it("does not describe paused or future queues as due for execution", () => {
    const data = {
      ...empty,
      enrollments: [
        { id: "enrollment", status: "paused" as const, contact_id: "contact" },
        { id: "active", status: "active" as const, contact_id: "other" },
      ],
      jobs: [
        { ...job, status: "queued" as const, lease_expires_at: null },
        {
          ...job,
          id: "future",
          enrollment_id: "active",
          status: "queued" as const,
          available_at: "2026-12-15T09:00:00Z",
          lease_expires_at: null,
        },
      ],
    };
    expect(workroomModel(data).due).toHaveLength(0);
  });
  it("keeps operator queues separate from active worker activity and excludes stopped prospects", () => {
    const model = workroomModel({
      ...empty,
      contacts: [
        {
          id: "one",
          name: "Fixture",
          campaign_id: null,
          suppressed: false,
          replied_at: null,
        },
        {
          id: "stopped",
          name: "Suppressed fixture",
          campaign_id: null,
          suppressed: true,
          replied_at: null,
        },
      ],
      messages: [{ id: "draft", status: "draft" }],
      replies: [{ id: "reply", classification: "review" }],
    });
    expect(model.desks.find((d) => d.id === "research")?.count).toBe(1);
    expect(model.desks.find((d) => d.id === "review")?.state).toBe(
      "Awaiting operator",
    );
    expect(model.running).toHaveLength(0);
  });
  it("labels completed jobs as simulations only when the persisted result says so", () => {
    expect(
      workroomModel({
        ...empty,
        jobs: [
          {
            ...job,
            status: "succeeded",
            result: "simulated_no_delivery",
            lease_expires_at: null,
          },
        ],
      }).simulated,
    ).toBe(1);
    expect(() => workroomModel({ ...empty, observedAt: "invalid" })).toThrow();
  });
});
