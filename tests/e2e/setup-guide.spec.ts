import { expect, test } from "@playwright/test";

test("settings walkthrough explains the working flow and missing integrations without collecting secrets", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await page.goto("/dashboard-preview/settings");
  await page.getByRole("link", { name: "Open setup walkthrough" }).click();
  await expect(page).toHaveURL(/\/settings\/guide$/);
  await expect(
    page.getByRole("heading", {
      name: "From first search to a real conversation.",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("What to do next")).toContainText(
    "No email or AI API key is required for public discovery.",
  );
  await page.getByRole("link", { name: "Email setup", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "3. Set up your business email" }),
  ).toBeInViewport();
  await expect(page.locator("#email")).toContainText("not implemented");
  await expect(page.locator("#email")).toContainText("SPF, DKIM and DMARC");
  await page
    .getByText("What is needed before the app can send email?", { exact: true })
    .click();
  await expect(
    page.getByText(/Connecting a mailbox or adding an API key alone/),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "API keys & access", exact: true })
    .click();
  await expect(page.getByRole("table")).toContainText("Upwork");
  await expect(page.getByRole("table")).toContainText("no connected reader");
  await expect(page.locator("#workspace")).toContainText(
    "does not transfer or sync the local lead desk",
  );
  await expect(page.locator("input,textarea")).toHaveCount(0);
  expect(posts).toEqual([]);
  await page
    .getByRole("link", { name: "Return to Accounts & Settings" })
    .click();
  await expect(page).toHaveURL(/\/settings$/);
});

test("walkthrough fits a phone and its developer reference remains optional", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard-preview/settings/guide");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("link", { name: "Workspace & devices", exact: true })
    .click();
  await page
    .getByText("Developer configuration reference", { exact: true })
    .click();
  await expect(
    page.getByText("SUPABASE_PUBLISHABLE_KEY", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("#workspace")).toContainText(
    "never a service-role",
  );
  await page
    .getByRole("link", { name: "API keys & access", exact: true })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByText("Where do keys go when a connector is ready?", { exact: true })
    .click();
  await expect(
    page.getByText(
      /The current email, AI and Upwork connectors do not consume a key yet/,
    ),
  ).toBeVisible();
});
