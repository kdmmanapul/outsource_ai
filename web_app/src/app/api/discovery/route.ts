import { discoveryResponseSchema, discoverySourceIds } from "@outreach/core";
import {
  SourceHttpError,
  fetchSourceJson,
} from "@/features/discovery/fetch-json";
import { sourceUrls } from "@/features/discovery/catalog";
import { parseProvider } from "@/features/discovery/providers";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Result = ReturnType<typeof discoveryResponseSchema.parse>;
let cached: { until: number; result: Promise<Result> } | undefined;
async function collect(): Promise<Result> {
  const readSource = async (id: (typeof discoverySourceIds)[number]) => {
    if (id === "upwork")
      return {
        items: [],
        source: {
          id,
          status: "setup_required" as const,
          message:
            "Upwork requires approved marketplace API access and an OAuth connection. No reader is connected; public feed access returned 403.",
        },
      };
    try {
      return {
        items: parseProvider(id, await fetchSourceJson(id)),
        source: {
          id,
          status: "ok" as const,
          message: "Latest available listings loaded.",
        },
      };
    } catch (error) {
      if (error instanceof SourceHttpError && error.statusCode === 429)
        return {
          items: [],
          source: {
            id,
            status: "rate_limited" as const,
            message: `Source rate limit reached. Requests paused until ${error.retryAt ?? "the provider allows a retry"}.`,
          },
        };
      return {
        items: [],
        source: {
          id,
          status: "unavailable" as const,
          message:
            "Could not load this source. Check network access or provider restrictions; use its search link meanwhile.",
        },
      };
    }
  };
  const outcomes: Awaited<ReturnType<typeof readSource>>[] = [];
  const remaining = [...discoverySourceIds];
  while (remaining.length) {
    const hosts = new Set<string>();
    const batch: (typeof discoverySourceIds)[number][] = [];
    for (let index = 0; index < remaining.length && batch.length < 3;) {
      const host = new URL(sourceUrls[remaining[index]]).hostname;
      if (hosts.has(host)) {
        index++;
        continue;
      }
      hosts.add(host);
      batch.push(remaining.splice(index, 1)[0]);
    }
    outcomes.push(...(await Promise.all(batch.map(readSource))));
    if (remaining.length)
      await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return discoveryResponseSchema.parse({
    fetchedAt: new Date().toISOString(),
    opportunities: outcomes.flatMap((outcome) => outcome.items),
    sources: outcomes.map((outcome) => outcome.source),
  });
}
export async function GET() {
  if (process.env.NODE_ENV !== "development")
    return new Response(null, { status: 404 });
  // Coalesce concurrent requests; cache successes and failures to avoid hammering providers.
  if (!cached || cached.until < Date.now())
    cached = { until: Date.now() + 300_000, result: collect() };
  return Response.json(await cached.result, {
    headers: { "Cache-Control": "no-store" },
  });
}
