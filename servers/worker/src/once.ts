import { runDryRunBatch } from "@outreach/core";
import { createJobStore, readWorkerEnvironment } from "./store.ts";
try {
  const env = readWorkerEnvironment(process.env);
  const store = createJobStore(env);
  try {
    const result = await runDryRunBatch(store, 5);
    console.log(
      JSON.stringify({ event: "dry_run_batch_completed", ...result }),
    );
  } finally {
    await store.close();
  }
} catch {
  console.error(
    JSON.stringify({
      event: "dry_run_batch_failed",
      message:
        "Check isolated worker configuration and database availability. Pending leases will recover on a later run.",
    }),
  );
  process.exitCode = 1;
}
