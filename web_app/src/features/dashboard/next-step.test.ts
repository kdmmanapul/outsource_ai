import { describe, it, expect } from "vitest";
import { nextAcquisitionStep, type ProgressInput } from "./next-step";
const empty: ProgressInput = {
  contacts: [],
  evidence: [],
  messages: [],
  replies: [],
  opportunities: [],
};
const contact = {
  id: "fixture",
  name: "Fixture",
  campaign_id: null,
  suppressed: false,
  replied_at: null,
};
describe("operator next action", () => {
  it("starts an empty workspace with one import action", () =>
    expect(nextAcquisitionStep(empty).target).toBe("Import"));
  it("prioritizes replies and open opportunities over new prospecting", () => {
    expect(
      nextAcquisitionStep({
        ...empty,
        replies: [{ classification: "review" }],
        opportunities: [{ stage: "interested" }],
      }).target,
    ).toBe("Inbox");
    expect(
      nextAcquisitionStep({
        ...empty,
        opportunities: [{ stage: "interested" }],
      }).target,
    ).toBe("Pipeline");
  });
  it("does not suggest work on suppressed contacts", () =>
    expect(
      nextAcquisitionStep({
        ...empty,
        contacts: [{ ...contact, suppressed: true }],
        messages: [{ contact_id: contact.id, status: "draft" }],
      }).target,
    ).toBe("Import"));
  it("opens the exact lead requiring campaign assignment or evidence", () => {
    expect(
      nextAcquisitionStep({ ...empty, contacts: [contact] }),
    ).toMatchObject({
      target: "Leads",
      contactId: contact.id,
      label: "Choose campaign",
    });
    expect(
      nextAcquisitionStep({
        ...empty,
        contacts: [{ ...contact, campaign_id: "campaign" }],
      }).label,
    ).toBe("Research prospect");
  });
  it("requires verified evidence before suggesting a draft", () => {
    const data = {
      ...empty,
      contacts: [{ ...contact, campaign_id: "campaign" }],
      evidence: [{ contact_id: contact.id, verified: false }],
    };
    expect(nextAcquisitionStep(data).label).toBe("Research prospect");
    expect(
      nextAcquisitionStep({
        ...data,
        evidence: [{ contact_id: contact.id, verified: true }],
      }).label,
    ).toBe("Write message");
  });
  it("routes existing drafts to review without promising delivery", () =>
    expect(
      nextAcquisitionStep({
        ...empty,
        contacts: [contact],
        messages: [{ contact_id: contact.id, status: "draft" }],
      }),
    ).toMatchObject({ target: "Campaigns", label: "Review drafts" }));
});
