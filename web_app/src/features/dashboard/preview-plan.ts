import { z } from "zod";

// Browser-scoped design preferences, never read by an operational worker.
export const previewPlanSchema = z.object({
  channel: z.enum(["email", "reddit", "facebook"]),
  dailyLimit: z.number().int().min(1).max(50),
  followups: z.boolean(),
  firstDelay: z.number().int().min(1).max(30),
  secondDelay: z.number().int().min(1).max(30),
});
export type PreviewPlan = z.infer<typeof previewPlanSchema>;
export const defaultPreviewPlan: PreviewPlan = {
  channel: "email",
  dailyLimit: 10,
  followups: true,
  firstDelay: 3,
  secondDelay: 4,
};
export function readPreviewPlan(value: string | undefined): PreviewPlan {
  try {
    return previewPlanSchema.parse(JSON.parse(decodeURIComponent(value ?? "")));
  } catch {
    return defaultPreviewPlan;
  }
}
