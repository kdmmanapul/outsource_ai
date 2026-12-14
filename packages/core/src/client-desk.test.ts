import { describe, expect, test } from "vitest";
import {
  agreedProposal,
  applyDeskCommand,
  depositFor,
  deskAmount,
  deskToday,
  deskDailyActions,
  defaultProposalDefaults,
  emptyDesk,
  followupBucket,
  latestProposal,
  mergeDeskBackup,
  proposalDocument,
  readDeskState,
  receivedFor,
  type DeskCommand,
  type DeskState,
} from "./client-desk.ts";

const now = "2026-12-15T04:00:00.000Z";
const leadId = "00000000-0000-4000-8000-000000000001";
let counter = 10;
function run(state: DeskState, command: DeskCommand) {
  return applyDeskCommand(state, command, {
    id: `00000000-0000-4000-8000-${String(counter++).padStart(12, "0")}`,
    now,
  });
}
function seed() {
  return applyDeskCommand(
    emptyDesk,
    {
      type: "add",
      input: {
        name: "Fixture Buyer",
        business: "Fixture Studio",
        sourceUrl: "https://example.com/request",
        contactRoute: "",
        request: "A website for the upcoming launch.",
        budgetMinor: null,
        verified: false,
        deadline: "",
        nextDate: "",
        nextAction: "",
      },
    },
    { id: leadId, now },
  );
}
function proposed() {
  return run(seed(), {
    type: "proposal",
    leadId,
    scope: "Five pages and two revision rounds.",
    exclusions: "Hosting and paid services.",
    priceMinor: 200_000,
    depositPercent: 50,
    timelineDays: 7,
  });
}
function accepted() {
  return run(run(proposed(), { type: "proposal_sent", leadId }), {
    type: "proposal_accepted",
    leadId,
    contractReference: "SIGNED-FIXTURE-1",
  });
}

describe("client desk workflow", () => {
  test("proposal defaults migrate old backups and never rewrite an existing proposal", () => {
    expect(
      readDeskState({ version: 1, leads: [] }).proposalDefaults.priceMinor,
    ).toBe(200_000);
    const original = accepted();
    const customized = run(original, {
      type: "proposal_defaults",
      input: {
        ...defaultProposalDefaults,
        priceMinor: 250_000,
        depositPercent: 40,
        paymentTerms: "Balance due after approved preview, before launch.",
      },
    });
    expect(latestProposal(customized.leads[0])?.priceMinor).toBe(200_000);
    expect(latestProposal(customized.leads[0])?.paymentTerms).toBe(
      defaultProposalDefaults.paymentTerms,
    );
    const revised = run(customized, {
      type: "proposal",
      leadId,
      scope: "A revised website and one revision round.",
      exclusions: "Hosting",
      priceMinor: 250_000,
      depositPercent: 40,
      timelineDays: 14,
    });
    expect(latestProposal(revised.leads[0])?.paymentTerms).toBe(
      "Balance due after approved preview, before launch.",
    );
    expect(
      proposalDocument(revised.leads[0], latestProposal(revised.leads[0])!),
    ).toContain("Balance due after approved preview");
    expect(() =>
      run(customized, {
        type: "proposal_defaults",
        input: { ...defaultProposalDefaults, depositPercent: 0 },
      }),
    ).toThrow();
    expect(
      mergeDeskBackup(customized, original).proposalDefaults.priceMinor,
    ).toBe(250_000);
    expect(
      mergeDeskBackup(emptyDesk, customized).proposalDefaults.priceMinor,
    ).toBe(250_000);
    const configuredEmpty = run(emptyDesk, {
      type: "proposal_defaults",
      input: { ...defaultProposalDefaults, priceMinor: 300_000 },
    });
    expect(
      mergeDeskBackup(configuredEmpty, customized).proposalDefaults.priceMinor,
    ).toBe(300_000);
  });
  test("daily suggestions prioritize due actions, then verification, and exclude closed leads", () => {
    const unverified = seed();
    expect(deskDailyActions(unverified.leads, "2026-12-15")[0].kind).toBe(
      "verify",
    );
    const due = run(unverified, {
      type: "followup",
      leadId,
      nextDate: "2026-12-14",
      nextAction: "Check requested timeline",
    });
    expect(deskDailyActions(due.leads, "2026-12-15")[0].title).toBe(
      "Overdue next action",
    );
    const verified = run(seed(), {
      type: "edit",
      leadId,
      input: { ...seed().leads[0], verified: true },
    });
    expect(deskDailyActions(verified.leads, "2026-12-15")[0].kind).toBe(
      "message",
    );
    const contacted = run(verified, {
      type: "contact",
      leadId,
      text: "Sent manually.",
    });
    expect(deskDailyActions(contacted.leads, "2026-12-15")[0].kind).toBe(
      "schedule",
    );
    const future = run(contacted, {
      type: "followup",
      leadId,
      nextDate: "2026-12-16",
      nextAction: "Wait for agreed date",
    });
    expect(deskDailyActions(future.leads, "2026-12-15")).toEqual([]);
    const replied = run(future, {
      type: "reply",
      leadId,
      text: "Please send a proposal.",
    });
    expect(deskDailyActions(replied.leads, "2026-12-15")[0].kind).toBe(
      "proposal",
    );
    const closed = run(replied, { type: "stage", leadId, stage: "lost" });
    expect(deskDailyActions(closed.leads, "2026-12-15")).toEqual([]);
    const archived = run(unverified, {
      type: "archive",
      leadId,
      archived: true,
    });
    expect(deskDailyActions(archived.leads, "2026-12-15")).toEqual([]);
  });
  test("source-only leads need no email and duplicate requests fail atomically", () => {
    const state = seed();
    const before = JSON.stringify(state);
    expect(state.leads[0].contactRoute).toBe("");
    expect(() =>
      run(state, {
        type: "add",
        input: {
          ...state.leads[0],
          sourceUrl: "https://example.com/request?utm_source=facebook#comment",
        },
      }),
    ).toThrow("already in your workspace");
    expect(JSON.stringify(state)).toBe(before);
    expect(emptyDesk.leads).toHaveLength(0);
  });
  test("reply, acceptance, close and archive clear the pending follow-up", () => {
    const pending = run(seed(), {
      type: "followup",
      leadId,
      nextDate: "2026-12-15",
      nextAction: "Ask about launch",
    });
    expect(followupBucket(pending.leads[0], "2026-12-16")).toBe("overdue");
    for (const command of [
      { type: "reply", leadId, text: "Buyer replied." },
      { type: "stage", leadId, stage: "won" },
      { type: "archive", leadId, archived: true },
    ] as DeskCommand[]) {
      const state = run(pending, command);
      expect(state.leads[0].nextDate).toBe("");
      expect(followupBucket(state.leads[0], "2026-12-16")).toBe("none");
    }
    const withProposal = run(
      run(proposed(), { type: "proposal_sent", leadId }),
      {
        type: "followup",
        leadId,
        nextDate: "2026-12-16",
        nextAction: "Follow up on proposal",
      },
    );
    expect(
      run(withProposal, {
        type: "proposal_accepted",
        leadId,
        contractReference: "SIGNED",
      }).leads[0].nextDate,
    ).toBe("");
  });
  test("future, today and overdue actions respect the Manila date boundary", () => {
    expect(deskToday("2026-12-14T16:01:00.000Z")).toBe("2026-12-15");
    const state = run(seed(), {
      type: "followup",
      leadId,
      nextDate: "2026-12-15",
      nextAction: "Ask for scope",
    });
    expect(followupBucket(state.leads[0], "2026-12-14")).toBe("upcoming");
    expect(followupBucket(state.leads[0], "2026-12-15")).toBe("today");
    expect(() =>
      run(seed(), {
        type: "followup",
        leadId,
        nextDate: "2026-12-15",
        nextAction: "",
      }),
    ).toThrow("next action");
  });
  test("proposal drafts and won stages never create collected revenue", () => {
    const state = run(proposed(), { type: "stage", leadId, stage: "won" });
    expect(receivedFor(state.leads[0])).toBe(0);
    const proposal = latestProposal(state.leads[0])!;
    expect(depositFor(proposal)).toBe(100_000);
    expect(proposalDocument(state.leads[0], proposal)).toContain(
      "Starting payment (50%): $1,000.00",
    );
    expect(() =>
      run(state, { type: "contact", leadId, text: "Unsolicited new outreach" }),
    ).toThrow("Reopen");
  });
  test("receipt requires an accepted proposal and signed-contract reference", () => {
    const receipt: DeskCommand = {
      type: "receipt",
      leadId,
      amountMinor: 100_000,
      reference: "BANK-1",
      collectedAt: now,
    };
    expect(() => run(proposed(), receipt)).toThrow("Accept a proposal");
    expect(() =>
      run(run(proposed(), { type: "proposal_sent", leadId }), {
        type: "proposal_accepted",
        leadId,
        contractReference: "",
      }),
    ).toThrow();
    expect(receivedFor(run(accepted(), receipt).leads[0])).toBe(100_000);
  });
  test("duplicate receipts, overpayments and future receipts fail without changing state", () => {
    const state = run(accepted(), {
      type: "receipt",
      leadId,
      amountMinor: 100_000,
      reference: "Bank-1",
      collectedAt: now,
    });
    const before = JSON.stringify(state);
    expect(() =>
      run(state, {
        type: "receipt",
        leadId,
        amountMinor: 1,
        reference: "bank-1",
        collectedAt: now,
      }),
    ).toThrow("already recorded");
    expect(() =>
      run(state, {
        type: "receipt",
        leadId,
        amountMinor: 100_001,
        reference: "BANK-2",
        collectedAt: now,
      }),
    ).toThrow("cannot exceed");
    expect(() =>
      run(state, {
        type: "receipt",
        leadId,
        amountMinor: 1,
        reference: "BANK-3",
        collectedAt: "2026-12-16T04:00:00.000Z",
      }),
    ).toThrow("future");
    expect(JSON.stringify(state)).toBe(before);
  });
  test("new drafts retain accepted versions and do not replace the agreed balance", () => {
    const state = run(accepted(), {
      type: "receipt",
      leadId,
      amountMinor: 100_000,
      reference: "BANK-4",
      collectedAt: now,
    });
    const revised = run(state, {
      type: "proposal",
      leadId,
      scope: "A different proposed scope with fewer pages.",
      exclusions: "Hosting",
      priceMinor: 90_000,
      depositPercent: 50,
      timelineDays: 5,
    });
    expect(latestProposal(revised.leads[0])?.version).toBe(2);
    expect(agreedProposal(revised.leads[0])?.priceMinor).toBe(200_000);
    const sent = run(revised, { type: "proposal_sent", leadId });
    expect(() =>
      run(sent, {
        type: "proposal_accepted",
        leadId,
        contractReference: "SIGNED-2",
      }),
    ).toThrow("cannot exceed");
    expect(state.leads[0].proposals).toHaveLength(1);
  });
  test("backup merge deduplicates identical records and rejects conflicting or unsafe content", () => {
    const state = seed();
    expect(mergeDeskBackup(state, state)).toEqual(state);
    expect(
      mergeDeskBackup(emptyDesk, JSON.parse(JSON.stringify(state))),
    ).toEqual(state);
    const edited = run(state, {
      type: "note",
      leadId,
      text: "An updated note.",
    });
    expect(() => mergeDeskBackup(state, edited)).toThrow("conflicts");
    const unsafe = structuredClone(state);
    unsafe.leads[0].sourceUrl = "javascript:alert(1)";
    expect(() => readDeskState(unsafe)).toThrow();
    expect(() => deskAmount("10.001")).toThrow();
    expect(() => deskAmount("-1")).toThrow();
  });
});
