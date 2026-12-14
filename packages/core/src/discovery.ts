import { z } from "zod";

export const freshnessFilters = [
  "all",
  "fresh",
  "recent",
  "week",
  "month",
  "unknown",
] as const;
export type Freshness = (typeof freshnessFilters)[number];
export const freshnessLabels: Record<Freshness, string> = {
  all: "Any age",
  fresh: "Fresh · 0–2 days",
  recent: "3–7 days",
  week: "Over a week · 8–30 days",
  month: "Over a month · 31+ days",
  unknown: "Unknown date",
};
// Complete elapsed 24-hour periods; fresh means less than 72 hours old.
export function opportunityAge(
  publishedAt: string | null | undefined,
  now: string,
): Exclude<Freshness, "all"> {
  const published = publishedAt ? Date.parse(publishedAt) : NaN;
  const current = Date.parse(now);
  if (
    !Number.isFinite(published) ||
    !Number.isFinite(current) ||
    published > current
  )
    return "unknown";
  const days = Math.floor((current - published) / 86_400_000);
  return days <= 2
    ? "fresh"
    : days <= 7
      ? "recent"
      : days <= 30
        ? "week"
        : "month";
}
export const discoverySourceIds = [
  "reddit-forhire",
  "reddit-designjobs",
  "reddit-freelance-forhire",
  "reddit-hireaprogrammer",
  "reddit-smallbusiness",
  "reddit-entrepreneur",
  "reddit-startups",
  "reddit-saas",
  "reddit-n8n",
  "reddit-automation",
  "reddit-nocode",
  "reddit-webdev",
  "reddit-shopify",
  "reddit-wordpress",
  "reddit-appideas",
  "n8n-community",
  "make-community",
  "bubble-community",
  "hacker-news",
  "remotive",
  "linkedin-jobs",
  "linkedin-ai",
  "linkedin-mobile",
  "freelancer-projects",
  "freelancer-automation",
  "hacker-news-jobs",
  "upwork",
  "peopleperhour",
] as const;
export type DiscoverySourceId = (typeof discoverySourceIds)[number];
export const opportunitySchema = z.object({
  id: z.string().max(300),
  source: z.enum(discoverySourceIds),
  title: z.string().min(1).max(500),
  buyer: z.string().max(200),
  url: z
    .url()
    .max(2000)
    .refine((value) => new URL(value).protocol === "https:"),
  summary: z.string().max(4000),
  publishedAt: z.iso.datetime().nullable(),
  kind: z.enum(["project request", "potential client", "remote job"]),
  engagement: z
    .enum(["employment", "contract", "project", "unknown"])
    .optional(),
  datePrecision: z.enum(["timestamp", "date", "unknown"]).optional(),
});
export type DiscoveredOpportunity = z.infer<typeof opportunitySchema>;
export const discoveryResponseSchema = z.object({
  fetchedAt: z.iso.datetime(),
  opportunities: z
    .array(opportunitySchema)
    .max(discoverySourceIds.length * 100),
  sources: z
    .array(
      z.object({
        id: z.enum(discoverySourceIds),
        status: z.enum(["ok", "unavailable", "setup_required", "rate_limited"]),
        message: z.string().max(300),
      }),
    )
    .max(discoverySourceIds.length),
});
export function filterOpportunities(
  items: DiscoveredOpportunity[],
  options: {
    now: string;
    age: Freshness;
    source: string;
    query: string;
    service?: string;
    kind?: string;
    engagement?: string;
  },
) {
  const seen = new Set<string>();
  return items
    .filter((item) => {
      const matches =
        (options.age === "all" ||
          opportunityAge(item.publishedAt, options.now) === options.age) &&
        (options.source === "all" || item.source === options.source) &&
        (!options.kind ||
          options.kind === "all" ||
          (options.kind === "clients"
            ? item.kind !== "remote job"
            : item.kind === options.kind)) &&
        (!options.engagement ||
          options.engagement === "all" ||
          opportunityEngagement(item) === options.engagement) &&
        (!options.service ||
          options.service === "all" ||
          opportunityServices(item.title, item.summary).includes(
            options.service as AgencyService,
          )) &&
        `${item.title} ${item.summary} ${item.buyer}`
          .toLowerCase()
          .includes(options.query.trim().toLowerCase());
      if (!matches) return false;
      const key = item.url.replace(/\/$/, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort(
      (a, b) =>
        (Date.parse(b.publishedAt ?? "") || 0) -
        (Date.parse(a.publishedAt ?? "") || 0),
    );
}

export const agencyServices = ["ai", "web", "mobile", "saas"] as const;
export type AgencyService = (typeof agencyServices)[number];
export const agencyServiceLabels: Record<AgencyService, string> = {
  ai: "AI & automation",
  web: "Web development",
  mobile: "Mobile development",
  saas: "SaaS development",
};
const servicePatterns: Record<AgencyService, RegExp> = {
  ai: /\b(ai|artificial intelligence|llm|chatbot|automati(?:on|ng|ze)|n8n|zapier|make\.com|workflow|agentic)\b/i,
  web: /\b(website|web(?:site)?s?|webflow|wordpress|shopify|ecommerce|e-commerce|landing page|frontend|front-end|backend|back-end|full-stack|fullstack|react|next\.js)\b/i,
  mobile:
    /\b(mobile|ios|android|flutter|react native|swift|kotlin|app developer)\b/i,
  saas: /\b(saas|mvp|software|dashboard|platform|api|subscription app|b2b app)\b/i,
};
export function opportunityServices(
  title: string,
  summary: string,
): AgencyService[] {
  const text = `${title} ${summary}`;
  return agencyServices.filter((service) =>
    servicePatterns[service].test(text),
  );
}
// Triage requires a request for a provider or paid implementation, not a
// generic product question. It still does not verify buyer identity or budget.
export function buyerSignal(
  title: string,
  summary: string,
): "project request" | "potential client" | null {
  const text = `${title} ${summary}`;
  if (!opportunityServices(title, summary).length) return null;
  if (
    /\b(?:not hiring|not looking to hire|no agencies|no freelancers|not seeking paid help)\b/i.test(
      text,
    )
  )
    return null;
  if (
    /\[for hire\]|\b(?:my services|our services|hire me|hire us|looking for clients|seeking clients|available for work)\b/i.test(
      text,
    )
  )
    return null;
  if (
    /\b(?:learning roadmap|study plan|job applications|seeking work|job search|looking for (?:a |my )?(?:job|employment)|unpaid|volunteers?|free (?:help|workflow|template|tool))\b/i.test(
      title,
    )
  )
    return null;
  if (
    /^(?:show hn:|introducing\b|i built\b|we built\b|launching\b)/i.test(title)
  )
    return null;
  // Bound the distance to a provider role, and do not cross sentence boundaries.
  const requestText = text.replace(/\[hiring\]|hiring\s*:/gi, " hiring ");
  const providerRequest =
    /\b(?:looking for|searching for|seeking|need|recommend|hiring|hire|commission)\s+(?:[a-z0-9+.#-]+\s+){0,8}(?:someone\s+to\s+(?:build|develop|implement|automate)|developers?|agenc(?:y|ies)|freelancers?|contractors?|consultants?|designers?|programmers?|engineers?|specialists?|experts?|implementation teams?)\b/i.test(
      requestText,
    );
  const paidImplementation =
    /\b(?:paid help|paid project|project budget|request for proposal|rfp|quote|quotes|scope of work)\b/i.test(
      text,
    ) &&
    /\b(?:build|develop|implement|integrate|integration|automation|automate|automating|website|mobile|mvp|saas)\b/i.test(
      text,
    );
  const scopedDeliverable =
    /\b(?:need|want|would like)\s+(?:(?:a|an|our|new)\s+){0,2}(?:website|mobile app|automation|workflow|chatbot|mvp|software)\b/i.test(
      text,
    ) &&
    /\b(?:project brief|budget|quote|quotes|proposal|paid|build (?:it|this) for)\b/i.test(
      text,
    );
  if (!providerRequest && !paidImplementation && !scopedDeliverable)
    return null;
  if (
    /\[hiring\]|\b(?:hiring|paid project|paid help|seeking (?:a |an )?(?:developer|agency|freelancer|expert))\b/i.test(
      text,
    )
  )
    return "project request";
  return "potential client";
}

export function classifyEngagement(
  text: string,
): "employment" | "contract" | "unknown" {
  if (
    /\b(?:contract(?:or|ing)?|freelance|fixed[ -]term|consultan(?:t|cy))\b/i.test(
      text,
    )
  )
    return "contract";
  if (
    /\b(?:full[ -]time|part[ -]time|employment|permanent|salary|salaried|internship)\b/i.test(
      text,
    )
  )
    return "employment";
  return "unknown";
}
export function opportunityEngagement(
  item: DiscoveredOpportunity,
): "employment" | "contract" | "project" | "unknown" {
  if (item.engagement) return item.engagement;
  const inferred = classifyEngagement(`${item.title} ${item.summary}`);
  return inferred !== "unknown"
    ? inferred
    : item.kind === "remote job"
      ? "unknown"
      : "project";
}
