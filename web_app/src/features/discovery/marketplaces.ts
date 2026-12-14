import { load } from "cheerio";
import { z } from "zod";
import {
  opportunitySchema,
  classifyEngagement,
  opportunityServices,
  type DiscoveredOpportunity,
  type DiscoverySourceId,
} from "@outreach/core";

export function parseLinkedIn(
  source: DiscoverySourceId,
  input: unknown,
): DiscoveredOpportunity[] {
  if (typeof input !== "string")
    throw new Error("Expected LinkedIn listing HTML");
  const $ = load(input);
  const cards = $(".base-card, .base-search-card").toArray();
  if (
    !cards.length &&
    !/no matching jobs|no results|no jobs found/i.test($.text())
  )
    throw new Error("LinkedIn listings unavailable or markup changed");
  return cards.slice(0, 100).flatMap((card) => {
    const item = $(card);
    const title = item.find(".base-search-card__title").text().trim();
    const company = item.find(".base-search-card__subtitle").text().trim();
    const href = item.find("a.base-card__full-link").attr("href");
    if (!href || !title) return [];
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      return [];
    }
    if (
      url.protocol !== "https:" ||
      !["www.linkedin.com", "linkedin.com"].includes(url.hostname) ||
      url.username ||
      url.password
    )
      return [];
    const id = url.pathname.match(/-(\d+)\/?$/)?.[1];
    if (!id || !url.pathname.startsWith("/jobs/view/")) return [];
    const date = item.find("time").attr("datetime");
    const dateOnly = !!date && /^\d{4}-\d{2}-\d{2}$/.test(date);
    const parsed = date ? Date.parse(date) : NaN;
    const location = item.find(".job-search-card__location").text().trim();
    return [
      opportunitySchema.parse({
        id: `linkedin:${id}`,
        source,
        title: title.slice(0, 500),
        buyer: (company || "Company not provided").slice(0, 200),
        url: `https://www.linkedin.com/jobs/view/${id}/`,
        summary: `${location ? `Location: ${location}. ` : ""}Public remote-job search result. Open the original for requirements, work type and agency eligibility. ${dateOnly ? "Only the posting date is provided; exact time is unknown." : ""}`,
        publishedAt: Number.isFinite(parsed)
          ? new Date(parsed).toISOString()
          : null,
        datePrecision: dateOnly
          ? "date"
          : Number.isFinite(parsed)
            ? "timestamp"
            : "unknown",
        kind: "remote job",
        engagement: classifyEngagement(title),
      }),
    ];
  });
}
const freelancerSchema = z.object({
  status: z.literal("success"),
  result: z.object({
    projects: z
      .array(
        z.object({
          id: z.number().int().positive(),
          title: z.string().min(1).max(500),
          seo_url: z
            .string()
            .max(1500)
            .regex(/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/),
          status: z.string(),
          deleted: z.boolean().optional(),
          nonpublic: z.boolean().optional(),
          description: z.string().max(200000).optional(),
          preview_description: z.string().max(20000).optional(),
          time_submitted: z.number().finite().nonnegative(),
          type: z.enum(["fixed", "hourly"]),
          currency: z.object({ code: z.string().max(10) }).optional(),
          budget: z
            .object({
              minimum: z.number().nullable().optional(),
              maximum: z.number().nullable().optional(),
            })
            .optional(),
          jobs: z
            .array(z.object({ name: z.string().max(200) }))
            .max(100)
            .optional(),
        }),
      )
      .max(100),
  }),
});
export function parseFreelancer(
  source: DiscoverySourceId,
  input: unknown,
): DiscoveredOpportunity[] {
  return freelancerSchema
    .parse(input)
    .result.projects.filter(
      (item) => item.status === "active" && !item.deleted && !item.nonpublic,
    )
    .flatMap((item) => {
      const description = item.description ?? item.preview_description ?? "";
      const skills = (item.jobs ?? []).map((job) => job.name).join(", ");
      if (!opportunityServices(item.title, `${description} ${skills}`).length)
        return [];
      const budget =
        item.budget && item.currency
          ? `Published budget: ${item.budget.minimum ?? "unknown"}–${item.budget.maximum ?? "unknown"} ${item.currency.code}; ${item.type === "hourly" ? "hourly rate" : "project range"}. `
          : "Budget not provided. ";
      return [
        opportunitySchema.parse({
          id: `freelancer:${item.id}`,
          source,
          title: item.title,
          buyer: "Freelancer client (identity unverified)",
          url: `https://www.freelancer.com/projects/${item.seo_url}`,
          summary: `${budget}Skills: ${skills}. ${description}`.slice(0, 4000),
          publishedAt: new Date(item.time_submitted * 1000).toISOString(),
          kind: "project request",
          engagement: item.type === "hourly" ? "contract" : "project",
          datePrecision: "timestamp",
        }),
      ];
    });
}

// Read a JSON literal from a known assignment without evaluating page scripts.
export function embeddedJson(html: string, assignment: string): unknown {
  if (html.length > 2_000_000)
    throw new Error("Embedded source exceeds size limit");
  const $ = load(html);
  const script = $("script")
    .toArray()
    .map((el) => $(el).text())
    .find((text) => text.includes(assignment));
  if (!script) throw new Error("Source state unavailable or markup changed");
  const start = script.indexOf(
    "{",
    script.indexOf(assignment) + assignment.length,
  );
  if (start < 0) throw new Error("Missing source JSON");
  let depth = 0,
    quoted = false,
    escaped = false;
  for (let index = start; index < script.length; index++) {
    const char = script[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0)
      return JSON.parse(script.slice(start, index + 1));
  }
  throw new Error("Incomplete source JSON");
}
const pphProject = z.object({
  attributes: z.object({
    proj_id: z.number().int().positive(),
    title: z.string().min(1).max(500),
    proj_desc: z.string().max(200000),
    url: z.string().max(2000),
    open: z.boolean(),
    underModeration: z.boolean().optional(),
    project_type: z.enum(["fixed_price", "hourly"]),
    posted_dt: z.string().max(60),
    budget: z.number().finite().nonnegative(),
    currency: z.string().max(10),
  }),
});
const pphSchema = z.object({
  entities: z.object({
    projects: z.record(z.string().regex(/^\d+$/), pphProject),
  }),
  freelanceJobs: z.object({
    main: z.object({
      data: z
        .array(
          z.object({
            id: z.string().regex(/^\d+$/),
            type: z.literal("projects"),
          }),
        )
        .max(100),
    }),
  }),
});
export function parsePeoplePerHour(input: unknown): DiscoveredOpportunity[] {
  if (typeof input !== "string")
    throw new Error("Expected public listing HTML");
  const data = pphSchema.parse(
    embeddedJson(input, "window.PPHReact.initialState="),
  );
  return data.freelanceJobs.main.data.flatMap((ref) => {
    const item = data.entities.projects[ref.id]?.attributes;
    if (
      !item ||
      String(item.proj_id) !== ref.id ||
      !item.open ||
      item.underModeration ||
      !opportunityServices(item.title, item.proj_desc).length
    )
      return [];
    let url: URL;
    try {
      url = new URL(item.url, "https://www.peopleperhour.com");
    } catch {
      return [];
    }
    if (
      url.protocol !== "https:" ||
      !["www.peopleperhour.com", "peopleperhour.com"].includes(url.hostname) ||
      url.username ||
      url.password ||
      !url.pathname.startsWith("/freelance-jobs/") ||
      !url.pathname.endsWith(`-${item.proj_id}`)
    )
      return [];
    url.search = "";
    url.hash = "";
    // The listing state omits a timezone. Preserve its calendar date without
    // manufacturing an exact UTC posting time.
    const date = item.posted_dt.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    const parsed = date ? Date.parse(date) : NaN;
    return [
      opportunitySchema.parse({
        id: `peopleperhour:${item.proj_id}`,
        source: "peopleperhour",
        title: item.title,
        buyer: "PeoplePerHour client (identity unverified)",
        url: url.href,
        summary:
          `Published ${item.project_type === "hourly" ? "hourly rate" : "project budget"}: ${item.budget} ${item.currency}. Posting time zone is not supplied; date only. ${load(item.proj_desc).text()}`.slice(
            0,
            4000,
          ),
        publishedAt: Number.isFinite(parsed)
          ? new Date(parsed).toISOString()
          : null,
        datePrecision: Number.isFinite(parsed) ? "date" : "unknown",
        kind: "project request",
        engagement: item.project_type === "hourly" ? "contract" : "project",
      }),
    ];
  });
}
