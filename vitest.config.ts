import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./web_app/src", import.meta.url)) },
  },
  test: {
    include: [
      "packages/**/*.test.ts",
      "scripts/**/*.test.mjs",
      "servers/**/*.test.ts",
      "web_app/src/features/**/*.test.ts",
    ],
    environment: "node",
  },
});
