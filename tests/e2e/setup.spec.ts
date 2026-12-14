import { test, expect } from "@playwright/test";
test("unconfigured deployment explains the blocker without showing invented data", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Connect your private workspace" }),
  ).toBeVisible();
  await expect(
    page.getByText("Outbound email is disabled. No provider is configured."),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Application error");
});
