import { expect, test } from "@playwright/test";

test("local rehearsal keeps dispatch disabled and saves only preview preferences", async ({
  page,
}) => {
  const mutations: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") mutations.push(request.url());
  });
  await page.goto("/dashboard-preview/automation");
  await expect(
    page.getByRole("heading", { name: "A little less manual." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Enable live sending" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Run local rehearsal" }).click();
  await expect(
    page.getByRole("heading", { name: "Blocked · 0 emails sent" }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: /Use a fictional/ }).check();
  await page.getByRole("spinbutton", { name: "First follow-up gap" }).fill("4");
  await page.getByRole("button", { name: "Run local rehearsal" }).click();
  await expect(
    page.getByRole("heading", { name: "3 simulated steps · 0 emails sent" }),
  ).toBeVisible();
  await expect(
    page.getByText("Day 8 · simulated", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save local plan" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Plan saved in this browser." }),
  ).toContainText("does not schedule jobs");
  await page.reload();
  await expect(
    page.getByRole("spinbutton", { name: "First follow-up gap" }),
  ).toHaveValue("4");
  await expect(
    page.getByRole("heading", { name: /simulated steps/ }),
  ).toHaveCount(0);
  await page.getByRole("combobox", { name: "Channel" }).selectOption("reddit");
  await page.getByRole("button", { name: "Run local rehearsal" }).click();
  await expect(
    page.getByRole("heading", { name: "Manual channel · 0 emails sent" }),
  ).toBeVisible();
  expect(mutations).toEqual([]);
});

test("account setup is explicit and does not collect credentials", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto("/dashboard-preview/settings");
  await expect(
    page.getByRole("heading", { name: "Your accounts. One place." }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "No sending service selected yet. Email automation remains disabled.",
    ),
  ).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: /API key|password/i }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Open Reddit login" }),
  ).toHaveAttribute("href", "https://www.reddit.com/login/");
  await page.getByText("Set up a sending account", { exact: true }).click();
  await expect(
    page.getByText(
      "Choose an existing business mailbox or an outreach-email provider.",
    ),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/accounts-settings-desktop.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Review the automation plan" }).click();
  await expect(
    page.getByRole("heading", { name: "A little less manual." }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/automation-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/automation-mobile.png",
    fullPage: true,
  });
  await page
    .getByRole("navigation", { name: "Preview navigation" })
    .getByRole("link", { name: "Accounts & settings" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your accounts. One place." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("switch", { name: "Dark mode" }).click();
  await page.screenshot({
    path: "test-results/accounts-settings-mobile-light.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "Review the automation plan" }).click();
  await expect(page.getByRole("switch", { name: "Dark mode" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
});

test("invalid preview plan cookie cannot introduce sending controls", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "outreach-preview-plan",
      value: encodeURIComponent(
        JSON.stringify({ channel: "email", dailyLimit: 9999, live: true }),
      ),
      url: "http://localhost:3000/dashboard-preview",
    },
  ]);
  await page.goto("/dashboard-preview/automation");
  await expect(
    page.getByRole("spinbutton", { name: "Daily email limit" }),
  ).toHaveValue("10");
  await expect(
    page.getByRole("button", { name: "Enable live sending" }),
  ).toBeDisabled();
});
