import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [
  ...next,
  ...ts,
  {
    ignores: [
      "**/.next/**",
      "**/node_modules/**",
      "**/next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
      "**/.trigger/**",
    ],
  },
  { settings: { react: { version: "19.3.1" }, next: { rootDir: "web_app/" } } },
  {
    files: ["packages/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "next",
            "next/*",
            "react",
            "@supabase/*",
            "@outreach/database",
            "@outreach/integrations",
          ],
        },
      ],
    },
  },
];
export default config;
