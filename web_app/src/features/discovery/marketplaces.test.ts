import { expect, it } from "vitest";
import { parseLinkedIn, parseFreelancer } from "./marketplaces";
const card = (href: string) =>
  `<div class="base-card"><a class="base-card__full-link" href="${href}"></a><h3 class="base-search-card__title">Contract AI &amp; web developer</h3><h4 class="base-search-card__subtitle">Fictional company</h4><span class="job-search-card__location">Remote</span><time datetime="2026-12-14"></time></div>`;
it("LinkedIn parses public job cards and preserves date precision and canonical IDs", () => {
  const items = parseLinkedIn(
    "linkedin-jobs",
    card(
      "https://www.linkedin.com/jobs/view/contract-developer-123456?trackingId=fixture",
    ),
  );
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    title: "Contract AI & web developer",
    url: "https://www.linkedin.com/jobs/view/123456/",
    engagement: "contract",
    datePrecision: "date",
    publishedAt: "2026-12-14T00:00:00.000Z",
    kind: "remote job",
  });
  expect(
    parseLinkedIn(
      "linkedin-jobs",
      card("https://evil.test/jobs/view/developer-123456"),
    ),
  ).toEqual([]);
});
it("LinkedIn rejects sign-in/challenge markup and never invents a posting date", () => {
  expect(() =>
    parseLinkedIn("linkedin-jobs", "<html>Sign in to continue</html>"),
  ).toThrow();
  expect(
    parseLinkedIn(
      "linkedin-jobs",
      card("https://www.linkedin.com/jobs/view/developer-123456").replace(
        'datetime="2026-12-14"',
        'datetime="bad"',
      ),
    )[0].publishedAt,
  ).toBeNull();
  expect(parseLinkedIn("linkedin-jobs", "No matching jobs found")).toEqual([]);
});
const project = {
  id: 1,
  title: "SaaS website developer",
  seo_url: "website-design/fictional-project",
  status: "active",
  description: "Implement our customer dashboard",
  time_submitted: 1797206400,
  type: "fixed",
  currency: { code: "USD" },
  budget: { minimum: 1000, maximum: 2000 },
  jobs: [{ name: "React" }],
};
it("Freelancer parses open public projects and separates hourly contracts", () => {
  const items = parseFreelancer("freelancer-projects", {
    status: "success",
    result: {
      projects: [
        project,
        { ...project, id: 2, type: "hourly" },
        { ...project, id: 3, status: "closed" },
        { ...project, id: 4, deleted: true },
        { ...project, id: 5, nonpublic: true },
      ],
    },
  });
  expect(items).toHaveLength(2);
  expect(items[0].engagement).toBe("project");
  expect(items[1].engagement).toBe("contract");
  expect(items[0].summary).toContain("1000–2000 USD");
  expect(items[0].url).toBe(
    "https://www.freelancer.com/projects/website-design/fictional-project",
  );
});
it("Freelancer rejects malformed or escaping source paths", () => {
  expect(() =>
    parseFreelancer("freelancer-projects", {
      status: "success",
      result: { projects: [{ ...project, seo_url: "../private" }] },
    }),
  ).toThrow();
  expect(() =>
    parseFreelancer("freelancer-projects", { status: "error" }),
  ).toThrow();
});

it("PeoplePerHour reads public main-list JSON without executing page scripts", async () => {
  const { parsePeoplePerHour, embeddedJson } = await import("./marketplaces");
  const attrs = {
    proj_id: 42,
    title: "Build a SaaS website",
    proj_desc: "<p>Implement our dashboard</p>",
    url: "https://www.peopleperhour.com/freelance-jobs/technology-programming/website-development/fiction-42",
    open: true,
    project_type: "hourly",
    posted_dt: "2026-12-14 10:20:30",
    budget: 40,
    currency: "GBP",
  };
  const state = {
    entities: {
      projects: {
        "42": { attributes: attrs },
        "43": { attributes: { ...attrs, proj_id: 43, open: false } },
      },
    },
    freelanceJobs: {
      main: {
        data: [
          { id: "42", type: "projects" },
          { id: "43", type: "projects" },
        ],
      },
    },
  };
  const html = `<script>window.PPHReact.initialState=${JSON.stringify(state)};throw new Error("must not execute");</script>`;
  const items = parsePeoplePerHour(html);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    engagement: "contract",
    datePrecision: "date",
    publishedAt: "2026-12-14T00:00:00.000Z",
  });
  expect(
    embeddedJson(
      '<script>window.x={"text":"brace } and quote \\\""};alert(1)</script>',
      "window.x=",
    ),
  ).toMatchObject({ text: 'brace } and quote "' });
  expect(() =>
    embeddedJson("<script>window.x={broken}</script>", "window.x="),
  ).toThrow();
  expect(() => parsePeoplePerHour("Sign in to continue")).toThrow();
});
