import { z } from "zod";
import {
  opportunitySchema,
  type DiscoveredOpportunity,
  type DiscoverySourceId,
} from "@outreach/core";
import { opportunityServices, classifyEngagement } from "@outreach/core";
import {
  parseLinkedIn,
  parseFreelancer,
  parsePeoplePerHour,
} from "./marketplaces";
import { buyerSignal } from "@outreach/core";
import { forumOrigins } from "./catalog";
export { sourceNames, sourceUrls } from "./catalog";
const redditSchema = z.object({
  data: z.object({
    children: z
      .array(
        z.object({
          data: z.object({
            id: z.string().max(100),
            title: z.string().max(500),
            author: z.string().max(200),
            permalink: z
              .string()
              .max(1500)
              .regex(/^\/r\/[A-Za-z0-9_]+\/comments\/[A-Za-z0-9_]+\//),
            selftext: z.string().max(100000).optional(),
            created_utc: z.number().finite().nonnegative(),
            stickied: z.boolean().optional(),
          }),
        }),
      )
      .max(100),
  }),
});
const remotiveSchema = z.object({
  jobs: z
    .array(
      z.object({
        id: z.number().int(),
        title: z.string().max(500),
        company_name: z.string().max(200),
        url: z.url().max(2000),
        publication_date: z.string().max(50),
        description: z.string().max(200000),
        job_type: z.string().max(50).optional(),
      }),
    )
    .max(100),
});
export function parseProvider(
  source: DiscoverySourceId,
  input: unknown,
): DiscoveredOpportunity[] {
  if (source === "peopleperhour") return parsePeoplePerHour(input);
  if (source.startsWith("linkedin-")) return parseLinkedIn(source, input);
  if (source.startsWith("freelancer-")) return parseFreelancer(source, input);
  if (source === "hacker-news-jobs") return parseHiringNews(input);
  if (source === "upwork") throw new Error("Upwork API setup required");
  if (source.startsWith("reddit-"))
    return redditSchema
      .parse(input)
      .data.children.map((item) => item.data)
      .filter(
        (item) =>
          !item.stickied &&
          listingIntent(item.title, item.selftext ?? "") !== null,
      )
      .map((item) =>
        opportunitySchema.parse({
          id: `${source}:${item.id}`,
          source,
          title: item.title,
          buyer: item.author,
          url: new URL(item.permalink, "https://www.reddit.com").href,
          summary: (item.selftext ?? "").slice(0, 4000),
          publishedAt: new Date(item.created_utc * 1000).toISOString(),
          kind: listingIntent(item.title, item.selftext ?? ""),
        }),
      );
  if (source === "hacker-news") return parseHackerNews(input);
  if (source in forumOrigins)
    return parseForum(source as keyof typeof forumOrigins, input);
  return remotiveSchema
    .parse(input)
    .jobs.filter((item) => {
      const url = new URL(item.url);
      return (
        url.protocol === "https:" &&
        url.hostname === "remotive.com" &&
        !url.username &&
        !url.password
      );
    })
    .map((item) => {
      const value = /(?:Z|[+-]\d\d:\d\d)$/.test(item.publication_date)
        ? item.publication_date
        : `${item.publication_date}Z`;
      const parsed = Date.parse(value);
      return opportunitySchema.parse({
        id: `remotive:${item.id}`,
        source,
        title: item.title,
        buyer: item.company_name,
        url: item.url,
        summary: item.description
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .slice(0, 4000),
        publishedAt: Number.isFinite(parsed)
          ? new Date(parsed).toISOString()
          : null,
        kind: "remote job",
        engagement: /^(?:contract|freelance)$/i.test(item.job_type ?? "")
          ? "contract"
          : /^(?:full_time|part_time|internship)$/i.test(item.job_type ?? "")
            ? "employment"
            : classifyEngagement(`${item.title} ${item.description}`),
      });
    });
}

function listingIntent(
  title: string,
  summary: string,
): "remote job" | "project request" | "potential client" | null {
  // Employment advertisements remain visible even when agencies cannot apply.
  // General discussions and self-advertisements still use the stricter buyer rules.
  if (
    employment(title, summary) &&
    opportunityServices(title, summary).length &&
    /^(?:\[hiring\]|hiring\b|job opening\b|vacancy\b)|\bis hiring\b/i.test(
      title,
    )
  )
    return "remote job";
  return buyerSignal(title, summary);
}
function employment(title: string, summary: string) {
  return /\b(?:full[ -]time|employment|salary|salaried|permanent position)\b/i.test(
    `${title} ${summary}`,
  );
}
const plainText = (value: string) =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 4000);
const originalDate = (value: string) =>
  Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const forumSchema = z.object({
  topics: z
    .array(
      z.object({
        id: z.number().int().positive(),
        title: z.string().max(500),
        slug: z
          .string()
          .regex(/^[a-zA-Z0-9_-]+$/)
          .max(300),
        created_at: z.string().max(50),
      }),
    )
    .max(100),
  posts: z
    .array(
      z.object({
        topic_id: z.number().int(),
        post_number: z.number().int().optional(),
        blurb: z.string().max(20000).optional(),
        username: z.string().max(200).optional(),
      }),
    )
    .max(100)
    .optional(),
});
function parseForum(source: keyof typeof forumOrigins, input: unknown) {
  const data = forumSchema.parse(input);
  return data.topics.flatMap((topic) => {
    const post = data.posts?.find(
      (item) => item.topic_id === topic.id && item.post_number === 1,
    );
    const summary = plainText(post?.blurb ?? "");
    const kind = listingIntent(topic.title, summary);
    if (!kind) return [];
    // Topic date is original creation, never last reply or search retrieval time.
    return [
      opportunitySchema.parse({
        id: `${source}:${topic.id}`,
        source,
        title: topic.title,
        buyer: post?.username ?? "Original poster not provided",
        url: `${forumOrigins[source]}/t/${topic.slug}/${topic.id}`,
        summary,
        publishedAt: originalDate(topic.created_at),
        kind: employment(topic.title, summary) ? "remote job" : kind,
      }),
    ];
  });
}
const hnSchema = z.object({
  hits: z
    .array(
      z.object({
        objectID: z.string().regex(/^\d+$/),
        title: z.string().max(500),
        author: z.string().max(200),
        story_text: z.string().max(200000).nullable().optional(),
        created_at: z.string().max(50),
      }),
    )
    .max(100),
});
function parseHackerNews(input: unknown) {
  return hnSchema.parse(input).hits.flatMap((item) => {
    const summary = plainText(item.story_text ?? "");
    const kind = listingIntent(item.title, summary);
    // Large monthly megathreads are discussions, not a single buyer's project.
    if (
      !kind ||
      /who is hiring|who wants to be hired|freelancer.*seeking freelancer|seeking work.*seeking freelancer/i.test(
        item.title,
      )
    )
      return [];
    return [
      opportunitySchema.parse({
        id: `hacker-news:${item.objectID}`,
        source: "hacker-news",
        title: item.title,
        buyer: item.author,
        url: `https://news.ycombinator.com/item?id=${item.objectID}`,
        summary,
        publishedAt: originalDate(item.created_at),
        kind: employment(item.title, summary) ? "remote job" : kind,
      }),
    ];
  });
}

function parseHiringNews(input: unknown): DiscoveredOpportunity[] {
  return hnSchema.parse(input).hits.map((item) =>
    opportunitySchema.parse({
      id: `hacker-news:${item.objectID}`,
      source: "hacker-news-jobs",
      title: item.title,
      buyer: item.author,
      url: `https://news.ycombinator.com/item?id=${item.objectID}`,
      summary: plainText(
        item.story_text ??
          "Hiring listing. Open the original for requirements and agency eligibility.",
      ),
      publishedAt: originalDate(item.created_at),
      kind: "remote job",
      engagement: classifyEngagement(`${item.title} ${item.story_text ?? ""}`),
    }),
  );
}
