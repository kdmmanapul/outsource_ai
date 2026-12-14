"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  prospectSchema,
  previewCsv,
  evidenceSchema,
  draftSchema,
  parseMoneyAmount,
} from "@outreach/core";
import { database } from "@/lib/supabase";
import type { Json } from "@outreach/database";
const id = z.uuid();
const money = z
  .string()
  .transform((value, ctx) => {
    try {
      return parseMoneyAmount(value);
    } catch {
      ctx.addIssue({
        code: "custom",
        message:
          "Enter an amount such as 999.00, with at most two decimal places.",
      });
      return z.NEVER;
    }
  })
  .pipe(z.number().int().min(0).max(2_000_000_000));
const schemas = {
  import: z.object({ rows: z.array(prospectSchema).min(1).max(500) }),
  assign: z.object({ contactId: id, campaignId: id }),
  evidence: evidenceSchema.extend({ contactId: id }),
  draft: draftSchema.extend({ contactId: id }),
  suppress: z.object({ contactId: id }),
  erase_contact: z.object({ contactId: id }),
  edit_message: z.object({
    messageId: id,
    subject: z.string().trim().min(1).max(200),
    body: z.string().trim().min(20).max(4000),
    rationale: z.string().max(2000),
  }),
  cancel_message: z.object({ messageId: id }),
  approve: z.object({ messageId: id }),
  dry_run: z.object({ messageId: id }),
  controls: z.object({ stopped: z.boolean(), budget: money }),
  campaign: z
    .object({
      id: id.optional(),
      name: z.string().trim().min(1).max(200),
      offer: z.string().trim().min(1).max(2000),
      min: money,
      max: money,
      status: z.enum(["active", "paused"]),
      dailyLimit: z.coerce.number().int().min(1).max(100),
      weights: z.record(
        z.enum([
          "developer",
          "challenge",
          "launch",
          "funding",
          "hiring",
          "decision_maker",
          "website",
          "no_need",
        ]),
        z.number().int().min(-100).max(100),
      ),
    })
    .refine((v) => v.max >= v.min, {
      path: ["max"],
      message: "Maximum price must be at least the minimum price.",
    }),
  reply: z.object({
    contactId: id,
    eventId: z.string().trim().min(1).max(200),
    body: z.string().trim().min(1).max(10000),
    classification: z.enum([
      "interested",
      "meeting_requested",
      "pricing_inquiry",
      "needs_information",
      "follow_up_later",
      "referral",
      "not_interested",
      "unsubscribe",
      "out_of_office",
      "automated",
      "review",
    ]),
  }),
  opportunity: z.object({
    id,
    stage: z.enum([
      "interested",
      "discovery_scheduled",
      "discovery_completed",
      "proposal_sent",
      "negotiation",
      "contract_signed",
      "payment_received",
      "closed_lost",
    ]),
    value: money,
    currency: z.string().regex(/^[A-Z]{3}$/),
    nextAction: z.string().max(2000),
    contract: z.string().max(500),
  }),
  payment: z.object({
    opportunityId: id,
    amount: money.refine((v) => v > 0, "Enter an amount greater than zero."),
    currency: z.string().regex(/^[A-Z]{3}$/),
    reference: z.string().trim().min(1).max(200),
    collectedAt: z.iso.datetime(),
  }),
};
export type CommandResult = { ok: boolean; message: string };
export async function command(
  _: CommandResult,
  form: FormData,
): Promise<CommandResult> {
  const parsedOp = z
    .enum([
      "import",
      "manual",
      "assign",
      "evidence",
      "draft",
      "suppress",
      "approve",
      "dry_run",
      "controls",
      "campaign",
      "reply",
      "opportunity",
      "payment",
      "edit_message",
      "cancel_message",
      "erase_contact",
    ])
    .safeParse(form.get("operation"));
  const org = id.safeParse(form.get("org"));
  if (!parsedOp.success || !org.success)
    return { ok: false, message: "Invalid operation or organization." };
  let operation = parsedOp.data;
  const raw: Record<string, unknown> = Object.fromEntries(form);
  try {
    const client = await database();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return { ok: false, message: "Session expired. Sign in again." };
    if (operation === "import") {
      const csv = form.get("csv");
      if (typeof csv !== "string") throw new Error("CSV required");
      const preview = previewCsv(csv);
      if (preview.errors.length)
        return { ok: false, message: preview.errors.slice(0, 5).join(" ") };
      raw.rows = preview.rows;
    }
    if (operation === "manual") {
      raw.rows = [prospectSchema.parse(raw)];
      operation = "import";
    }
    if (operation === "evidence") {
      raw.verified = form.get("verified") === "on";
      raw.confidence = Number(raw.confidence);
      raw.retrievedAt = new Date(String(raw.retrievedAt)).toISOString();
    }
    if (operation === "draft") raw.evidenceIds = form.getAll("evidenceIds");
    if (operation === "controls") raw.stopped = form.get("stopped") === "on";
    if (operation === "campaign") {
      if (!raw.id) delete raw.id;
      raw.weights = JSON.parse(String(raw.weights));
    }
    if (operation === "payment")
      raw.collectedAt = new Date(String(raw.collectedAt)).toISOString();
    const parsed = schemas[operation].safeParse(raw);
    if (!parsed.success)
      return {
        ok: false,
        message: parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .slice(0, 3)
          .join("; "),
      };
    const rpc = ["edit_message", "cancel_message", "erase_contact"].includes(
      operation,
    )
      ? "review_command"
      : "acquisition_command";
    const { data, error } = await client.rpc(rpc, {
      org: org.data,
      operation,
      payload: parsed.data as Json,
    });
    if (error) {
      console.error(
        JSON.stringify({
          event: "command_failed",
          operation,
          code: error.code,
          correlationId: crypto.randomUUID(),
        }),
      );
      const known = [
        "Contact stopped outreach",
        "Approval required for dry run",
        "Only drafts can be approved",
        "Activate campaign before approval",
        "Record the signed contract reference first",
        "Payment currency must match contract",
        "Contact cannot enter outreach",
        "Use verified evidence belonging to this contact",
        "Rate limit: try again in a minute",
        "Use scheduled worker for enrolled messages",
      ];
      return {
        ok: false,
        message:
          known.find((v) => error.message.includes(v)) ??
          (error.code === "23505"
            ? "Duplicate record or payment reference. No duplicate was added."
            : "Operation failed. Check organization access and configuration, then retry."),
      };
    }
    revalidatePath("/");
    const imported =
      typeof data === "object" && data !== null && !Array.isArray(data)
        ? data.imported
        : undefined;
    return {
      ok: true,
      message:
        operation === "import"
          ? `Imported ${imported ?? 0} contacts; existing email addresses were skipped.`
          : operation === "dry_run"
            ? "Dry run recorded. No email was sent."
            : "Saved.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Invalid input or unavailable configuration. Check the fields and retry.",
    };
  }
}
