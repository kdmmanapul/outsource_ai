import { defineConfig } from "@trigger.dev/sdk";
const project = process.env.TRIGGER_PROJECT_REF;
if (!project || !/^proj_[a-zA-Z0-9]+$/.test(project))
  throw new Error(
    "Set TRIGGER_PROJECT_REF to an authorized development project before starting the worker CLI.",
  );
export default defineConfig({
  project,
  dirs: ["./src/jobs"],
  maxDuration: 60,
  retries: {
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10000,
      factor: 2,
      randomize: true,
    },
  },
});
