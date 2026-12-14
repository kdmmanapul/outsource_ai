import { expect, test } from "@playwright/test";

test("lead desk keeps budget uncertainty visible while filtering and drafting", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 1080 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/dashboard-preview/examples");
  await expect(
    page.getByRole("heading", { name: "Find the right next client." }),
  ).toBeVisible();
  await expect(
    page.getByText("Sample workflow.", { exact: true }),
  ).toBeVisible();
  const desk = page.getByRole("region", { name: "Lead desk", exact: true });
  const detail = page.getByRole("complementary", {
    name: "Selected lead details",
  });
  await expect(
    detail.getByText("Our $2,000 target is not the buyer’s budget"),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/dashboard-desktop.png",
    fullPage: true,
  });
  await desk
    .getByRole("button", { name: "Stated budget", exact: true })
    .click();
  await expect(desk.getByText("2 results", { exact: true })).toBeVisible();
  await expect(
    desk.getByRole("button", { name: /Jennifer Martinez/ }),
  ).toBeVisible();
  await expect(desk.getByRole("button", { name: /Drinks brand/ })).toHaveCount(
    0,
  );
  await desk.getByRole("button", { name: "All leads", exact: true }).click();
  await page.getByRole("textbox", { name: "Search leads" }).fill("wellness");
  await desk.getByRole("button", { name: /Black Is Gold/ }).click();
  await expect(
    detail.getByText("Original source needs checking", { exact: true }),
  ).toBeVisible();
  await expect(
    detail.getByRole("link", { name: "Read original request" }),
  ).toHaveAttribute(
    "href",
    "https://www.facebook.com/groups/1777068175904209/posts/4725588124385518/",
  );
  await page.getByRole("textbox", { name: "Search leads" }).fill("drinks");
  await desk.getByRole("button", { name: /Drinks brand/ }).click();
  await detail.getByRole("button", { name: "Review proposal draft" }).click();
  await page
    .getByRole("textbox", { name: "Proposal draft · edit before copying" })
    .fill("Preview draft only.");
  await page.getByRole("button", { name: "Copy draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Copied", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Preview draft only.",
  );
  await page.reload();
  await detail.getByRole("button", { name: "Review proposal draft" }).click();
  await expect(
    page.getByRole("textbox", { name: "Proposal draft · edit before copying" }),
  ).not.toHaveValue("Preview draft only.");
  expect(errors).toEqual([]);
});

test("lead desk fits a mobile screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard-preview/examples");
  await expect(
    page.getByRole("heading", { name: "Find the right next client." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/dashboard-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: /Mike Gibbs/ }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Selected lead details" })
      .getByRole("heading", { name: "Mike Gibbs" }),
  ).toBeInViewport();
});

test("theme switches with the keyboard, persists on reload and fits both mobile palettes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dashboard-preview/examples");
  const toggle = page.getByRole("switch", { name: "Dark mode" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("[data-theme]")).toHaveAttribute(
    "data-theme",
    "dark",
  );
  await page.screenshot({
    path: "test-results/dashboard-dark.png",
    fullPage: true,
  });
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("[data-theme]")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await page.screenshot({
    path: "test-results/dashboard-light.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/dashboard-mobile-light.png",
    fullPage: true,
  });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/dashboard-mobile-dark.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: /Mike Gibbs/ }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Selected lead details" })
      .getByRole("heading", { name: "Mike Gibbs" }),
  ).toBeInViewport();
});
