"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { sequenceSchema } from "@outreach/core";
import { database } from "@/lib/supabase";
import type { Json } from "@outreach/database";
export type SequenceResult = { ok: boolean; message: string };
export async function sequenceAction(
  _: SequenceResult,
  form: FormData,
): Promise<SequenceResult> {
  const operation = z
    .enum(["create", "pause", "resume", "cancel", "retry_job"])
    .safeParse(form.get("operation"));
  const org = z.uuid().safeParse(form.get("org"));
  if (!operation.success || !org.success)
    return { ok: false, message: "Invalid sequence request." };
  try {
    const client = await database();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return { ok: false, message: "Session expired. Sign in again." };
    let payload: Json;
    if (operation.data === "create") {
      const steps = Array.from({ length: 4 }, (_, i) => ({
        messageId: String(form.get(`message${i}`) ?? ""),
        delayDays: Number(form.get(`delay${i}`)),
      })).filter((s) => s.messageId);
      const parsed = sequenceSchema.safeParse({
        contactId: form.get("contactId"),
        startAt: new Date(String(form.get("startAt"))).toISOString(),
        timezone: form.get("timezone"),
        windowStart: form.get("windowStart"),
        windowEnd: form.get("windowEnd"),
        weekdays: form.getAll("weekdays").map(Number),
        steps,
      });
      if (!parsed.success)
        return {
          ok: false,
          message: parsed.error.issues
            .slice(0, 3)
            .map((i) => i.message)
            .join("; "),
        };
      payload = parsed.data;
    } else if (operation.data === "retry_job") {
      payload = { jobId: z.uuid().parse(form.get("jobId")) };
    } else payload = { enrollmentId: z.uuid().parse(form.get("enrollmentId")) };
    const { error } = await client.rpc("sequence_command", {
      org: org.data,
      operation: operation.data,
      payload,
    });
    if (error) {
      console.error(
        JSON.stringify({
          event: "sequence_command_failed",
          operation: operation.data,
          code: error.code,
          correlationId: crypto.randomUUID(),
        }),
      );
      const known = [
        "Outbound stopped",
        "Campaign paused",
        "Contact cannot enter outreach",
        "Choose 1-4 approved messages",
        "Choose approved messages from this contact and campaign",
        "Step delays must start at zero and increase to at most 90 days",
        "Choose a start within the next year",
        "Invalid sending window",
        "No open sequence found",
        "Sequence controls prevent resume",
        "Sequence controls prevent retry",
        "Retry or cancel the failed job first",
        "Job cannot be retried",
        "Approval required",
        "Rate limit: try again in a minute",
      ];
      return {
        ok: false,
        message:
          known.find((m) => error.message.includes(m)) ??
          (error.code === "23505"
            ? "This contact already has an open sequence, or a selected message already has a job. Inspect the existing sequence."
            : "Sequence operation failed. Check access and database migrations."),
      };
    }
    revalidatePath("/");
    return {
      ok: true,
      message:
        operation.data === "create"
          ? "Dry-run sequence saved. No email will be sent."
          : operation.data === "retry_job"
            ? "Job queued for another attempt. Resume the sequence after inspection."
            : "Sequence updated.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Invalid input or unavailable database. Check the fields and retry.",
    };
  }
}
