import { z } from "zod";
export const draftSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(20).max(4000),
  evidenceIds: z.array(z.uuid()).min(1),
  rationale: z.string().max(2000),
});
export interface MessageGenerator {
  generate(input: {
    company: string;
    name: string;
    offer: string;
    evidence: ReadonlyArray<{ id: string; observation: string }>;
  }): Promise<z.infer<typeof draftSchema>>;
}
export interface EmailSender {
  send(input: {
    idempotencyKey: string;
    to: string;
    subject: string;
    body: string;
  }): Promise<{ providerId: string }>;
  reconcile(idempotencyKey: string): Promise<"sent" | "not_sent" | "unknown">;
}
export type DispatchState = {
  approved: boolean;
  campaignActive: boolean;
  killSwitch: boolean;
  suppressed: boolean;
  replied: boolean;
  verifiedEmail: boolean;
  senderReady: boolean;
  budgetRemaining: number;
  estimatedCost: number;
  alreadyClaimed: boolean;
};
export function dispatchBlockers(s: DispatchState) {
  return [
    !s.approved && "Approval required",
    !s.campaignActive && "Campaign paused",
    s.killSwitch && "Outbound stopped",
    s.suppressed && "Contact suppressed",
    s.replied && "Reply received",
    !s.verifiedEmail && "Email verification required",
    !s.senderReady && "Sender unavailable",
    s.estimatedCost > s.budgetRemaining && "Budget exhausted",
    s.alreadyClaimed && "Dispatch already claimed",
  ].filter((v): v is string => typeof v === "string");
}
export function followUpDates(
  start: Date,
  days: readonly number[] = [0, 3, 7, 14],
) {
  if (
    !Number.isFinite(start.getTime()) ||
    days.some((d) => !Number.isSafeInteger(d) || d < 0)
  )
    throw new Error("Invalid sequence schedule");
  return days.map((d) => new Date(start.getTime() + d * 86400000));
}
