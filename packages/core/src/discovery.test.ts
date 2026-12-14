import { describe, expect, it } from "vitest";
import {
  buyerSignal as buyerSignalForTest,
  filterOpportunities,
  opportunityAge,
  type DiscoveredOpportunity,
} from "./discovery.ts";
const now = "2026-12-15T12:00:00Z";
const ago = (hours: number) =>
  new Date(Date.parse(now) - hours * 3600000).toISOString();
describe("original posting age", () => {
  it("uses complete elapsed days with exact non-overlapping boundaries", () => {
    for (const [hours, expected] of [
      [0, "fresh"],
      [71.999, "fresh"],
      [72, "recent"],
      [191.999, "recent"],
      [192, "week"],
      [743.999, "week"],
      [744, "month"],
    ] as const)
      expect(opportunityAge(ago(hours), now)).toBe(expected);
    for (const value of [null, undefined, "bad", ago(-1)])
      expect(opportunityAge(value, now)).toBe("unknown");
  });
  it("combines filters, deduplicates sources and orders original dates newest first", () => {
    const base: DiscoveredOpportunity = {
      id: "one",
      source: "reddit-forhire",
      title: "Hiring website designer",
      buyer: "buyer",
      summary: "Shopify website redesign",
      url: "https://www.reddit.com/r/forhire/comments/abc/brief/",
      publishedAt: ago(24),
      kind: "project request",
    };
    const items = [
      { ...base, id: "old", url: base.url + "old", publishedAt: ago(100) },
      base,
      { ...base, id: "duplicate" },
      { ...base, id: "unknown", url: base.url + "unknown", publishedAt: null },
    ];
    expect(
      filterOpportunities(items, {
        now,
        age: "fresh",
        source: "reddit-forhire",
        query: "SHOPIFY",
      }).map((item) => item.id),
    ).toEqual(["one"]);
    expect(
      filterOpportunities(items, {
        now,
        age: "all",
        source: "all",
        query: "",
      }).map((item) => item.id),
    ).toEqual(["one", "old", "unknown"]);
    expect(
      filterOpportunities(items, {
        now,
        age: "fresh",
        source: "remotive",
        query: "",
      }),
    ).toEqual([]);
  });
});

describe("agency relevance and buyer intent", () => {
  it("covers all Kodastra services and excludes sales pitches and advice", async () => {
    const { buyerSignal, opportunityServices } = await import("./discovery.ts");
    expect(
      opportunityServices(
        "Hiring n8n expert to build our SaaS MVP",
        "Need iOS and a new website",
      ),
    ).toEqual(["ai", "web", "mobile", "saas"]);
    expect(buyerSignal("Need a website", "Our shop has a project brief")).toBe(
      "potential client",
    );
    expect(
      buyerSignal(
        "Looking for Flutter developer",
        "Paid project to build a mobile app",
      ),
    ).toBe("project request");
    expect(buyerSignal("Seeking an agency", "Need a SaaS MVP")).toBe(
      "project request",
    );
    for (const [title, body] of [
      ["[For Hire] developer", "Looking for a SaaS client"],
      ["We are an agency", "Looking for someone to hire us for automation"],
      ["Need advice", "How do I learn React?"],
      ["Hiring chef", "Our restaurant needs staff"],
      ["Not looking to hire", "Need a website, doing it myself"],
      ["No agencies", "Hiring a mobile developer"],
    ])
      expect(buyerSignal(title, body)).toBeNull();
  });
  it("filters service and client signals separately from employment", () => {
    const base: DiscoveredOpportunity = {
      id: "client",
      source: "reddit-saas",
      title: "Need an agency to build our SaaS MVP",
      buyer: "Founder",
      summary: "Paid product build",
      url: "https://www.reddit.com/r/SaaS/comments/abc/brief/",
      publishedAt: ago(24),
      kind: "project request",
    };
    const items = [
      base,
      {
        ...base,
        id: "job",
        url: base.url + "job",
        kind: "remote job" as const,
      },
    ];
    expect(
      filterOpportunities(items, {
        now,
        age: "all",
        source: "all",
        query: "",
        service: "saas",
        kind: "clients",
      }).map((item) => item.id),
    ).toEqual(["client"]);
    expect(
      filterOpportunities(items, {
        now,
        age: "all",
        source: "all",
        query: "",
        service: "mobile",
        kind: "all",
      }),
    ).toEqual([]);
    expect(
      filterOpportunities(items, {
        now,
        age: "all",
        source: "all",
        query: "",
        kind: "remote job",
      }).map((item) => item.id),
    ).toEqual(["job"]);
  });
});

describe("request precision after the live dry run", () => {
  it.each([
    [
      "Ask HN: Alternatives to cost-surging hosting",
      "Looking for a web hosting provider with reasonable costs",
    ],
    [
      "Ask HN: Enterprise Software for Tracking ESOPs?",
      "Looking for software to track employee stock options",
    ],
    [
      "Ask HN: How do you choose what to work on",
      "Looking for SaaS ideas to build myself",
    ],
    [
      "Nearly 1k job applications and zero interviews",
      "Looking for web developer roles",
    ],
    [
      "Free n8n workflow: B2B hiring intent scores",
      "Hiring software teams can use this workflow",
    ],
    [
      "Complete Beginner to n8n – Looking for a Practical Learning Roadmap",
      "Need a learning path for automation",
    ],
    [
      "AI automation platform launch",
      "We are looking for B2B SaaS founders to test our product",
    ],
    [
      "Looking for peers to test an Android mobile app",
      "I want feedback, not a development agency",
    ],
    ["Need help with n8n", "How do I configure this webhook?"],
    ["Need a website", "What software should I learn to make it myself?"],
  ])("rejects discussion or seller intent: %s", (title, body) => {
    expect(buyerSignalForTest(title, body)).toBeNull();
  });
  it.each([
    [
      "Looking for a mobile developer",
      "We need someone to implement our Android app",
    ],
    [
      "Ask HN: Looking for an agency to build a SaaS MVP",
      "Seeking an implementation team",
    ],
    [
      "Hiring a long-term Make + AI voice developer",
      "Two packages to quote for our agency",
    ],
    ["Looking for a freelance React developer", "A business website project"],
    ["Need paid help automating invoices", "Please quote for n8n integration"],
    [
      "Recommend an experienced Shopify specialist",
      "We want to hire someone to build this",
    ],
  ])("retains provider or paid implementation requests: %s", (title, body) => {
    expect(buyerSignalForTest(title, body)).not.toBeNull();
  });
});

it("retains agencies hiring subcontractors while rejecting agencies selling services", () => {
  expect(
    buyerSignalForTest(
      "We are an agency looking for a freelance developer",
      "Need a SaaS MVP built for a client",
    ),
  ).not.toBeNull();
  expect(
    buyerSignalForTest(
      "AI development agency",
      "Looking for clients to hire us for SaaS and automation",
    ),
  ).toBeNull();
});

it("filters employment, contract and project work without hiding unspecified job types", async () => {
  const { opportunityEngagement } = await import("./discovery.ts");
  const base: DiscoveredOpportunity = {
    id: "one",
    source: "linkedin-jobs",
    title: "Software developer",
    buyer: "Employer",
    summary: "Public job listing",
    url: "https://www.linkedin.com/jobs/view/123/",
    publishedAt: now,
    kind: "remote job",
  };
  const items = [
    base,
    {
      ...base,
      id: "two",
      url: base.url + "2",
      engagement: "employment" as const,
    },
    {
      ...base,
      id: "three",
      url: base.url + "3",
      engagement: "contract" as const,
    },
    {
      ...base,
      id: "four",
      url: base.url + "4",
      kind: "project request" as const,
    },
  ];
  expect(opportunityEngagement(base)).toBe("unknown");
  for (const [engagement, id] of [
    ["unknown", "one"],
    ["employment", "two"],
    ["contract", "three"],
    ["project", "four"],
  ])
    expect(
      filterOpportunities(items, {
        now,
        age: "all",
        source: "all",
        query: "",
        engagement,
      }).map((item) => item.id),
    ).toEqual([id]);
  expect(
    opportunityEngagement({
      ...base,
      kind: "project request",
      summary: "Freelance contract to build an app",
    }),
  ).toBe("contract");
});
it("deduplicates after source filtering so repeated cross-search listings remain selectable", () => {
  const base: DiscoveredOpportunity = {
    id: "same",
    source: "linkedin-jobs",
    title: "AI software developer",
    buyer: "Employer",
    summary: "Job",
    url: "https://www.linkedin.com/jobs/view/123/",
    publishedAt: now,
    kind: "remote job",
  };
  const items = [base, { ...base, source: "linkedin-ai" as const }];
  expect(
    filterOpportunities(items, { now, age: "all", source: "all", query: "" }),
  ).toHaveLength(1);
  expect(
    filterOpportunities(items, {
      now,
      age: "all",
      source: "linkedin-ai",
      query: "",
    })[0].source,
  ).toBe("linkedin-ai");
});
