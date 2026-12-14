import { expect, it } from "vitest";
import { parseProvider } from "./providers";
const post = {
  id: "abc",
  title: "[Hiring] Shopify designer",
  author: "buyer",
  permalink: "/r/forhire/comments/abc/brief/",
  created_utc: 1797336000,
  selftext: "Need a website",
};
it("keeps buyer requests and source dates, excludes offers and pinned posts", () => {
  const result = parseProvider("reddit-forhire", {
    data: {
      children: [
        post,
        { ...post, title: "[For Hire] designer" },
        { ...post, stickied: true },
      ].map((data) => ({ data })),
    },
  });
  expect(result).toHaveLength(1);
  expect(result[0].publishedAt).toBe(
    new Date(post.created_utc * 1000).toISOString(),
  );
  expect(result[0].url).toBe(
    "https://www.reddit.com/r/forhire/comments/abc/brief/",
  );
});
it("rejects malformed listings and unsafe Reddit links", () => {
  expect(() =>
    parseProvider("reddit-forhire", {
      data: {
        children: [{ data: { ...post, permalink: "//localhost/private" } }],
      },
    }),
  ).toThrow();
  expect(() => parseProvider("remotive", { jobs: [{}] })).toThrow();
});
it("keeps employment separate and never turns an unknown date into now", () => {
  const job = {
    id: 1,
    title: "Web developer",
    company_name: "Company",
    url: "https://remotive.com/remote-jobs/software-dev/job-1",
    publication_date: "bad",
    description: "<p>Build websites</p>",
  };
  const result = parseProvider("remotive", {
    jobs: [job, { ...job, id: 2, url: "https://evil.test/job" }],
  });
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({
    publishedAt: null,
    kind: "remote job",
    summary: " Build websites ",
  });
});

it("finds client signals in business communities without a hiring tag", () => {
  const result = parseProvider("reddit-smallbusiness", {
    data: {
      children: [
        {
          data: {
            ...post,
            title: "Looking for an agency to automate invoices",
            selftext: "Need an n8n workflow",
            permalink: "/r/smallbusiness/comments/abc/brief/",
          },
        },
      ],
    },
  });
  expect(result[0]).toMatchObject({
    source: "reddit-smallbusiness",
    kind: "potential client",
  });
  const employment = parseProvider("reddit-forhire", {
    data: {
      children: [
        {
          data: {
            ...post,
            title: "[Hiring] Full-time React developer",
            selftext: "Salaried employment",
          },
        },
      ],
    },
  });
  expect(employment[0].kind).toBe("remote job");
});
it("forum results preserve creation date and avoid attributing replies to buyers", () => {
  const result = parseProvider("n8n-community", {
    topics: [
      {
        id: 10,
        title: "Looking for an automation expert",
        slug: "automation-expert",
        created_at: "2026-12-01T00:00:00Z",
      },
    ],
    posts: [
      { topic_id: 10, post_number: 2, username: "seller", blurb: "Hire us!" },
    ],
  });
  expect(result[0]).toMatchObject({
    publishedAt: "2026-12-01T00:00:00.000Z",
    buyer: "Original poster not provided",
    summary: "",
    kind: "potential client",
    url: "https://community.n8n.io/t/automation-expert/10",
  });
  expect(() =>
    parseProvider("bubble-community", {
      topics: [
        {
          id: 10,
          title: "Need a SaaS MVP",
          slug: "//evil.test",
          created_at: "2026-12-01",
        },
      ],
    }),
  ).toThrow();
});
it("Ask HN finds individual client requests and excludes monthly hiring megathreads", () => {
  const hit = {
    objectID: "123",
    title: "Ask HN: Looking for someone to build an MVP",
    author: "founder",
    story_text: "We need a SaaS product built",
    created_at: "2026-12-14T00:00:00Z",
  };
  const result = parseProvider("hacker-news", {
    hits: [
      hit,
      {
        ...hit,
        objectID: "124",
        title: "Ask HN: Who is hiring?",
        story_text: "Hiring software developers",
      },
    ],
  });
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({
    kind: "potential client",
    source: "hacker-news",
    url: "https://news.ycombinator.com/item?id=123",
  });
});
it("every declared source has an explicit HTTPS endpoint and label", async () => {
  const { sourceUrls, sourceNames } = await import("./catalog");
  const { discoverySourceIds } = await import("@outreach/core");
  expect(discoverySourceIds).toHaveLength(28);
  for (const source of discoverySourceIds) {
    expect(new URL(sourceUrls[source]).protocol).toBe("https:");
    expect(sourceNames[source]).toBeTruthy();
  }
});

it("hiring feed includes employment without requiring a buyer request phrase", () => {
  const items = parseProvider("hacker-news-jobs", {
    hits: [
      {
        objectID: "123",
        title: "Acme is hiring a full-time software developer",
        author: "employer",
        created_at: "2026-12-14T00:00:00Z",
        story_text: null,
      },
    ],
  });
  expect(items[0]).toMatchObject({
    kind: "remote job",
    engagement: "employment",
    source: "hacker-news-jobs",
  });
});
it("Remotive honors explicit contract metadata", () => {
  const items = parseProvider("remotive", {
    jobs: [
      {
        id: 1,
        title: "Software engineer",
        company_name: "Employer",
        url: "https://remotive.com/remote-jobs/software-dev/fiction",
        publication_date: "2026-12-14T00:00:00",
        description: "Implement features",
        job_type: "contract",
      },
    ],
  });
  expect(items[0]).toMatchObject({
    kind: "remote job",
    engagement: "contract",
  });
});

it("keeps employment advertisements even when they explicitly exclude agencies", () => {
  const items = parseProvider("reddit-forhire", {
    data: {
      children: [
        {
          data: {
            id: "employment",
            title: "[Hiring] Full-time software developer",
            author: "employer",
            permalink: "/r/forhire/comments/employment/role/",
            created_utc: 1797206400,
            selftext: "Permanent salaried role. No agencies.",
          },
        },
      ],
    },
  });
  expect(items[0].kind).toBe("remote job");
});
