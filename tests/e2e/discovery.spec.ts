import { expect, test } from "@playwright/test";

test("discovery filters original dates and imports an unverified lead without duplicates", async ({
  page,
}) => {
  const now = new Date();
  const entries = [24, 100, 240, 900, null].map((hours, index) => ({
    id: `fixture-${index}`,
    source: "reddit-forhire",
    title: `[Hiring] Website brief ${index}`,
    buyer: "Fictional buyer",
    url: `https://www.reddit.com/r/forhire/comments/fixture${index}/brief/`,
    summary: "Fictional Shopify website request for browser validation",
    publishedAt:
      hours === null
        ? null
        : new Date(now.getTime() - hours * 3600000).toISOString(),
    kind: "project request",
  }));
  await page.route("**/api/discovery", (route) =>
    route.fulfill({
      json: {
        fetchedAt: now.toISOString(),
        opportunities: entries,
        sources: [
          { id: "reddit-forhire", status: "ok", message: "Fixture feed" },
          {
            id: "reddit-designjobs",
            status: "unavailable",
            message: "Fixture unavailable",
          },
          { id: "remotive", status: "ok", message: "Fixture feed" },
        ],
      },
    }),
  );
  await page.goto("/dashboard-preview/discover");
  await expect(
    page.getByRole("heading", { name: "Find a fresh opportunity." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Find opportunities", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "1 matching opportunities",
  );
  await expect(
    page.getByRole("link", { name: "[Hiring] Website brief 0", exact: true }),
  ).toBeVisible();
  for (const [age, index] of [
    ["recent", 1],
    ["week", 2],
    ["month", 3],
    ["unknown", 4],
  ] as const) {
    await page
      .getByLabel("Filter by freshness", { exact: true })
      .selectOption(age);
    await expect(
      page.getByRole("link", {
        name: `[Hiring] Website brief ${index}`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toContainText(
      "1 matching opportunities",
    );
  }
  await page
    .getByLabel("Filter by freshness", { exact: true })
    .selectOption("fresh");
  await page.getByLabel("Search opportunities").fill("nonmatching");
  await expect(page.getByRole("status")).toContainText(
    "0 matching opportunities",
  );
  await page.getByLabel("Search opportunities").fill("");
  await page.getByRole("button", { name: "Add to my leads" }).click();
  await expect(
    page.getByText("Added to your working leads.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open saved lead" }).click();
  await page
    .getByLabel("Filter saved leads by freshness")
    .selectOption("fresh");
  await expect(
    page.getByText("Fictional buyer", { exact: true }).first(),
  ).toBeVisible();
  await page
    .getByLabel("Filter saved leads by freshness")
    .selectOption("month");
  await expect(page.getByText("Fictional buyer", { exact: true })).toHaveCount(
    0,
  );
  await page.goto("/dashboard-preview/discover");
  await page
    .getByRole("button", { name: "Find opportunities", exact: true })
    .click();
  await page.getByRole("button", { name: "Add to my leads" }).click();
  await expect(
    page.getByText("Already in your leads. No duplicate added.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("source failures show unavailable rather than invented opportunities", async ({
  page,
}) => {
  await page.route("**/api/discovery", (route) =>
    route.fulfill({
      json: {
        fetchedAt: new Date().toISOString(),
        opportunities: [],
        sources: [
          {
            id: "reddit-forhire",
            status: "unavailable",
            message: "Check provider or network access.",
          },
        ],
      },
    }),
  );
  await page.goto("/dashboard-preview/discover");
  await page
    .getByRole("button", { name: "Find opportunities", exact: true })
    .click();
  await expect(page.getByLabel("Source health")).toContainText("Unavailable");
  await expect(
    page.getByRole("button", { name: "Add to my leads" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "LinkedIn", exact: true }),
  ).toHaveAttribute("href", /linkedin.com/);
});

test("agency services and client intent can be filtered independently from jobs", async ({
  page,
}) => {
  const now = new Date().toISOString();
  const opportunities = [
    {
      id: "ai",
      source: "n8n-community",
      title: "Looking for an n8n automation agency",
      summary: "Paid workflow project",
      kind: "project request",
    },
    {
      id: "mobile",
      source: "reddit-smallbusiness",
      title: "Need a Flutter mobile app",
      summary: "Seeking an agency for Android and iOS",
      kind: "potential client",
    },
    {
      id: "saas",
      source: "hacker-news",
      title: "Looking for a SaaS MVP builder",
      summary: "Product development brief",
      kind: "potential client",
    },
    {
      id: "web",
      source: "reddit-webdev",
      title: "Hiring a web developer",
      summary: "Full-time employment",
      kind: "remote job",
    },
  ].map((item) => ({
    ...item,
    buyer: "Fictional buyer",
    publishedAt: now,
    url: `https://example.com/fixture/${item.id}`,
  }));
  await page.route("**/api/discovery", (route) =>
    route.fulfill({ json: { fetchedAt: now, opportunities, sources: [] } }),
  );
  await page.goto("/dashboard-preview/discover");
  await page
    .getByRole("button", { name: "Find opportunities", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "4 matching opportunities",
  );
  await page.getByLabel("Filter by opportunity type").selectOption("clients");
  await expect(page.getByRole("status")).toContainText(
    "3 matching opportunities",
  );
  await expect(
    page.getByRole("link", { name: "Hiring a web developer", exact: true }),
  ).toHaveCount(0);
  for (const [service, title] of [
    ["ai", "Looking for an n8n automation agency"],
    ["mobile", "Need a Flutter mobile app"],
    ["saas", "Looking for a SaaS MVP builder"],
  ]) {
    await page.getByLabel("Filter by Kodastra service").selectOption(service);
    await expect(page.getByRole("status")).toContainText(
      "1 matching opportunities",
    );
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
  }
  await page.getByLabel("Filter by Kodastra service").selectOption("web");
  await page
    .getByLabel("Filter by opportunity type")
    .selectOption("remote job");
  await expect(
    page.getByRole("link", { name: "Hiring a web developer", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Filter by opportunity type").selectOption("clients");
  await expect(page.getByRole("status")).toContainText(
    "0 matching opportunities",
  );
});

test("all work types are included by default and Upwork has an explicit setup state", async ({
  page,
}) => {
  const now = new Date().toISOString();
  const opportunities = [
    {
      id: "employee",
      source: "remotive",
      title: "Full-time software engineer",
      kind: "remote job",
      engagement: "employment",
    },
    {
      id: "contract",
      source: "linkedin-jobs",
      title: "Contract software developer",
      kind: "remote job",
      engagement: "contract",
    },
    {
      id: "project",
      source: "freelancer-projects",
      title: "SaaS MVP project",
      kind: "project request",
      engagement: "project",
    },
    {
      id: "unspecified",
      source: "linkedin-ai",
      title: "AI software engineer",
      kind: "remote job",
      engagement: "unknown",
    },
  ].map((item) => ({
    ...item,
    buyer: "Fictional company",
    summary: "Fictional listing for validation",
    publishedAt: now,
    url: `https://example.com/fixtures/${item.id}`,
  }));
  await page.route("**/api/discovery", (route) =>
    route.fulfill({
      json: {
        fetchedAt: now,
        opportunities,
        sources: [
          {
            id: "upwork",
            status: "setup_required",
            message: "Approved marketplace API access is required.",
          },
          {
            id: "linkedin-mobile",
            status: "rate_limited",
            message: "Requests paused until the provider permits a retry.",
          },
        ],
      },
    }),
  );
  await page.goto("/dashboard-preview/discover");
  await page
    .getByRole("button", { name: "Find opportunities", exact: true })
    .click();
  await expect(page.getByLabel("Filter by opportunity type")).toHaveValue(
    "all",
  );
  await expect(page.getByRole("status")).toContainText(
    "4 matching opportunities",
  );
  await expect(page.getByLabel("Source health")).toContainText(
    "Setup required",
  );
  await expect(page.getByLabel("Source health")).toContainText("Rate limited");
  for (const [value, title] of [
    ["employment", "Full-time software engineer"],
    ["contract", "Contract software developer"],
    ["project", "SaaS MVP project"],
    ["unknown", "AI software engineer"],
  ]) {
    await page.getByLabel("Filter by work type").selectOption(value);
    await expect(page.getByRole("status")).toContainText(
      "1 matching opportunities",
    );
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
