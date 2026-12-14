# ADR 001: manual acquisition first, managed persistence

Accepted for the initial milestone, 2026-12-11.

The existing business folder is `outreach_ai_business`, with an empty `outreach_tech`. Preserve that root instead of renaming it or creating a nested `outreach_AI`. Initialize a single engineering repository inside the existing engineering folder.

Use Next.js App Router and Supabase Cloud for session authentication and relational persistence. Start with manual CSV/evidence/message/reply operations that can support sales work while paid providers and credentials are unavailable. Alternatives: local-only demo data (rejected: cannot verify tenant persistence), an additional API framework (unnecessary), and broad unverified provider scaffolding (would obscure readiness).

Use PostgreSQL RPC commands for transactional authorization and workflow changes. Revoke direct write grants. Serialize on organization rows; low initial volume makes this a simpler choice than prematurely introducing distributed locks. This does not guarantee external provider atomicity. Live dispatch requires a durable outbox and reconciliation before implementation is considered complete.

Native Node 26.14.0 and pnpm 9.15.0 are installed. Retain this pnpm version for reproducibility. Registry checks selected Next 16.5.1/React 19.3.1. TypeScript 7.0.2 and ESLint 10.16.0 were evaluated but exceed current lint-plugin peer ranges. Use TypeScript 6.0.3 and ESLint 9.39.5. npm flags ESLint 9 as unsupported; upgrade the Next lint-plugin chain together before production maintenance sign-off. Actual transitive versions are locked in pnpm-lock.yaml.

PGlite runs PostgreSQL migrations and transaction checks without Docker or credentials; it cannot verify Supabase Auth, hosted permissions, network, TLS or managed PostgREST. Remote tests are still required. No migrations or seed operations have been run against managed infrastructure.
