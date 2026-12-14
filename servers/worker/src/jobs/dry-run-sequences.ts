import { schedules } from "@trigger.dev/sdk";
import { runDryRunBatch } from "@outreach/core";
import { createJobStore, readWorkerEnvironment } from "../store";
// No declarative cron: registering dev/deploy does not silently activate billing.
// Attach a schedule deliberately in the development project after configuration.
export const dryRunSequences = schedules.task({
  id: "outreachai-dry-run-sequences",
  maxDuration: 60,
  retry: {
    maxAttempts: 3,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
    factor: 2,
    randomize: true,
  },
  run: async () => {
    const store = createJobStore(readWorkerEnvironment(process.env));
    try {
      return await runDryRunBatch(store, 5);
    } finally {
      await store.close();
    }
  },
});
