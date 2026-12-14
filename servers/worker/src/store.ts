import postgres from "postgres";
import { z } from "zod";
import { dryRunClaimSchema, type DryRunJobStore } from "@outreach/core";
import type { Json } from "@outreach/database";
const workerEnv = z
  .object({
    APP_ENV: z.enum(["development", "test"]),
    WORKER_ENVIRONMENT_CONFIRMATION: z.enum([
      "isolated-development",
      "isolated-test",
    ]),
    WORKER_DATABASE_URL: z.url(),
    WORKER_DATABASE_HOST: z.string().min(1),
  })
  .superRefine((env, ctx) => {
    if (env.WORKER_ENVIRONMENT_CONFIRMATION !== `isolated-${env.APP_ENV}`)
      ctx.addIssue({
        code: "custom",
        message: "Worker environment acknowledgement must match APP_ENV",
      });
    const url = new URL(env.WORKER_DATABASE_URL);
    const role = decodeURIComponent(url.username).split(".")[0];
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      url.hostname !== env.WORKER_DATABASE_HOST ||
      /prod/i.test(url.hostname) ||
      !/^outreach_worker_[a-z0-9_]+$/.test(role) ||
      !url.password
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Use the exact isolated host and a dedicated outreach_worker_* login, not administrator credentials",
      });
  });
export function readWorkerEnvironment(env: Record<string, string | undefined>) {
  try {
    return workerEnv.parse(env);
  } catch {
    throw new Error(
      "Invalid isolated worker configuration. Check the worker setup runbook.",
    );
  }
}
function failure(operation: string, error: unknown) {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[A-Z0-9]{5}$/.test(error.code)
      ? error.code
      : "unknown";
  return new Error(
    `Worker ${operation} failed (${code}); pending dry-run leases recover on a later tick`,
  );
}
export function createJobStore(
  env: ReturnType<typeof readWorkerEnvironment>,
): DryRunJobStore & { close(): Promise<void> } {
  const sql = postgres(env.WORKER_DATABASE_URL, {
    max: 1,
    ssl: "require",
    connect_timeout: 10,
    connection: { statement_timeout: 15000 },
    onnotice: () => {},
  });
  return {
    async claim(limit) {
      try {
        const rows = await sql<
          { result: Json }[]
        >`select public.claim_dry_run_jobs(${limit}::integer) as result`;
        return z.array(dryRunClaimSchema).max(limit).parse(rows[0]?.result);
      } catch (error) {
        throw failure("claim", error);
      }
    },
    async finish(claim) {
      try {
        const rows = await sql<
          { result: Json }[]
        >`select public.finish_dry_run_job(${claim.organizationId}::uuid,${claim.id}::uuid,${claim.leaseToken}::uuid,'succeeded') as result`;
        return z
          .object({
            status: z.enum([
              "succeeded",
              "queued",
              "failed",
              "cancelled",
              "stale",
            ]),
          })
          .parse(rows[0]?.result).status;
      } catch (error) {
        throw failure("completion", error);
      }
    },
    async close() {
      await sql.end({ timeout: 5 });
    },
  };
}
