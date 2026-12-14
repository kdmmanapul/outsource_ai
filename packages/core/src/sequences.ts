import { z } from "zod";
export const sequenceSchema = z
  .object({
    contactId: z.uuid(),
    startAt: z.iso.datetime(),
    timezone: z
      .string()
      .min(1)
      .max(100)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Choose a valid IANA timezone"),
    windowStart: z.coerce.number().int().min(0).max(23),
    windowEnd: z.coerce.number().int().min(1).max(24),
    weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    steps: z
      .array(
        z.object({
          messageId: z.uuid(),
          delayDays: z.number().int().min(0).max(90),
        }),
      )
      .min(1)
      .max(4),
  })
  .superRefine((value, ctx) => {
    if (value.windowEnd <= value.windowStart)
      ctx.addIssue({
        code: "custom",
        path: ["windowEnd"],
        message: "End must be after start; overnight windows are not supported",
      });
    if (new Set(value.weekdays).size !== value.weekdays.length)
      ctx.addIssue({
        code: "custom",
        path: ["weekdays"],
        message: "Choose each weekday once",
      });
    if (
      new Set(value.steps.map((s) => s.messageId)).size !== value.steps.length
    )
      ctx.addIssue({
        code: "custom",
        path: ["steps"],
        message: "Choose a different approved message for each step",
      });
    if (
      value.steps[0].delayDays !== 0 ||
      value.steps.some(
        (s, i) => i > 0 && s.delayDays <= value.steps[i - 1].delayDays,
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["steps"],
        message: "Start at day 0 and use increasing day offsets",
      });
  });
export type SequenceInput = z.infer<typeof sequenceSchema>;
export const dryRunClaimSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  leaseToken: z.uuid(),
  attempt: z.number().int().min(1).max(5),
});
export type DryRunClaim = z.infer<typeof dryRunClaimSchema>;
export interface DryRunJobStore {
  claim(limit: number): Promise<DryRunClaim[]>;
  finish(
    claim: DryRunClaim,
    outcome: "succeeded",
  ): Promise<"succeeded" | "queued" | "failed" | "cancelled" | "stale">;
}
// Deliberately has no EmailSender dependency: successful work means only that
// the persisted dry-run transaction completed, never delivery to a recipient.
export async function runDryRunBatch(store: DryRunJobStore, limit = 10) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 25)
    throw new Error("Batch limit must be 1-25");
  const claims = z
    .array(dryRunClaimSchema)
    .max(limit)
    .parse(await store.claim(limit));
  const outcomes: Record<string, number> = {};
  for (const claim of claims) {
    const status = await store.finish(claim, "succeeded");
    outcomes[status] = (outcomes[status] ?? 0) + 1;
  }
  return { claimed: claims.length, outcomes };
}
