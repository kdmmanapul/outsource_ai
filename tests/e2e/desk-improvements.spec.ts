import { expect, test, type Page } from "@playwright/test";

async function importRequest(page: Page, name: RegExp) {
  await page.goto("/dashboard-preview/examples");
  await page
    .getByRole("region", { name: "Lead desk", exact: true })
    .getByRole("button", { name })
    .click();
  const importer = page.getByRole("region", { name: "Import researched lead" });
  await importer
    .getByRole("button", { name: "Add to my leads", exact: true })
    .click();
  await expect(importer.getByRole("status")).toContainText(
    "Added to your working leads",
  );
  await importer.getByRole("link", { name: "Open saved lead" }).click();
  await expect(
    page.getByRole("complementary", { name: "Client lead detail" }),
  ).toBeVisible();
}
function detail(page: Page) {
  return page.getByRole("complementary", { name: "Client lead detail" });
}

test("research import preserves uncertainty and recognizes duplicates including archived leads", async ({
  page,
}) => {
  await importRequest(page, /Black Is Gold Wellness/);
  await expect(
    detail(page).getByText("SOURCE CHECK NEEDED", { exact: true }),
  ).toBeVisible();
  await expect(
    detail(page).getByRole("combobox", { name: "Deal stage" }),
  ).toHaveValue("new");
  await expect(
    detail(page).getByText("Not stated", { exact: true }),
  ).toBeVisible();
  await expect(
    detail(page).getByText(/Carried from the earlier conversation/),
  ).toBeVisible();
  await detail(page)
    .getByRole("button", { name: "Archive", exact: true })
    .click();
  await page.goto("/dashboard-preview/examples");
  await page
    .getByRole("region", { name: "Lead desk", exact: true })
    .getByRole("button", { name: /Black Is Gold Wellness/ })
    .click();
  const importer = page.getByRole("region", { name: "Import researched lead" });
  await importer.getByRole("button", { name: "Add to my leads" }).click();
  await expect(importer.getByRole("status")).toContainText(
    "Already in your leads",
  );
  await importer.getByRole("link", { name: "Open saved lead" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Archived", exact: true }),
  ).toBeChecked();
  await expect(
    page
      .getByRole("region", { name: "Your leads" })
      .getByRole("button", { name: /Black Is Gold Wellness/ }),
  ).toHaveCount(1);
  await importRequest(page, /Jennifer Martinez/);
  await expect(
    detail(page).getByText("$2,000.00", { exact: true }),
  ).toBeVisible();
  await expect(
    detail(page).getByRole("combobox", { name: "Deal stage" }),
  ).toHaveValue("new");
  await importRequest(page, /Financial advisory platform/);
  await expect(
    detail(page).getByText("Not stated", { exact: true }),
  ).toBeVisible();
  await expect(detail(page).getByText(/Published budget:/)).toContainText(
    "USD per month; fixed project price is not confirmed",
  );
});

test("saved defaults populate new proposals without rewriting existing versions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await importRequest(page, /Jennifer Martinez/);
  await detail(page)
    .getByRole("button", { name: "Build proposal", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save proposal draft" })
    .click();
  await page.goto("/dashboard-preview/settings");
  const defaults = page.getByRole("region", {
    name: "Proposal defaults",
    exact: true,
  });
  await defaults
    .getByText("Customize proposal defaults", { exact: true })
    .click();
  await defaults
    .getByLabel("Scope & revision allowance", { exact: true })
    .fill("Five custom pages with one revision round and launch support.");
  await defaults
    .getByLabel("Project total · USD", { exact: true })
    .fill("2500");
  await defaults.getByLabel("Starting payment · %", { exact: true }).fill("40");
  await defaults
    .getByLabel("Delivery · calendar days", { exact: true })
    .fill("14");
  await defaults
    .getByLabel("Payment terms", { exact: true })
    .fill(
      "Remaining balance is due after approval of the final preview, before launch.",
    );
  await defaults
    .getByRole("button", { name: "Save proposal defaults", exact: true })
    .click();
  await expect(defaults.getByRole("status")).toContainText(
    "Existing proposals were not changed",
  );
  await page.reload();
  await defaults
    .getByText("Customize proposal defaults", { exact: true })
    .click();
  await expect(
    defaults.getByLabel("Project total · USD", { exact: true }),
  ).toHaveValue("2500.00");
  await page.goto("/dashboard-preview");
  await expect(
    detail(page).getByText("$2,000.00", { exact: true }).first(),
  ).toBeVisible();
  await detail(page).getByText("Read proposal", { exact: true }).click();
  await expect(detail(page).locator("pre")).toContainText(
    "Project total: $2,000.00",
  );
  await expect(detail(page).locator("pre")).not.toContainText(
    "approval of the final preview",
  );
  await importRequest(page, /Drinks brand/);
  await detail(page)
    .getByRole("button", { name: "Build proposal", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByLabel("Project total · USD", { exact: true }),
  ).toHaveValue("2500.00");
  await expect(
    dialog.getByLabel("Scope & revision allowance", { exact: true }),
  ).toHaveValue(
    "Five custom pages with one revision round and launch support.",
  );
  await expect(
    dialog.getByLabel("Starting payment · %", { exact: true }),
  ).toHaveValue("40");
  await dialog.getByRole("button", { name: "Save proposal draft" }).click();
  await detail(page).getByText("Read proposal", { exact: true }).click();
  await expect(detail(page).locator("pre")).toContainText(
    "Starting payment (40%): $1,000.00",
  );
  await expect(detail(page).locator("pre")).toContainText(
    "approval of the final preview",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard-preview/settings");
  await defaults
    .getByText("Customize proposal defaults", { exact: true })
    .click();
  await expect(
    defaults.getByLabel("Project total · USD", { exact: true }),
  ).toHaveValue("2500.00");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/proposal-defaults-mobile.png",
    fullPage: true,
  });
});

test("Today opens verification, composing, scheduling and proposal tasks without sending", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await importRequest(page, /Drinks brand/);
  await page.getByRole("button", { name: "Today", exact: true }).click();
  const queue = page.getByRole("region", { name: "Daily action queue" });
  await expect(
    queue.getByRole("heading", {
      name: "Check the original request",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/today-desktop.png",
    fullPage: true,
  });
  await queue
    .getByRole("button", { name: "Check request", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("link", { name: "Open original request" }),
  ).toHaveAttribute("href", /reddit.com/);
  await dialog.getByLabel("I reviewed the original source.").check();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await queue
    .getByRole("button", { name: "Compose message", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByRole("textbox", { name: "Message draft", exact: true })
    .fill(
      "Hi, could you share your launch scope and deadline? Kodastra test draft.",
    );
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await detail(page)
    .getByRole("button", { name: "Record sent message", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Channel and message / summary")
    .fill("Manual test reply; no real outreach.");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await queue
    .getByRole("button", { name: "Set next action", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Next action", { exact: true })
    .fill("Ask for the final scope");
  await dialog.getByLabel("Due date · Manila calendar").fill("2020-01-01");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(
    queue.getByRole("heading", { name: /Overdue next action/ }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/today-mobile.png",
    fullPage: true,
  });
  await queue
    .getByRole("button", { name: "Review next step", exact: true })
    .click();
  await detail(page)
    .getByRole("button", { name: "Record reply", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Buyer’s reply / summary")
    .fill("Please prepare a proposal.");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await queue
    .getByRole("button", { name: "Review proposal", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Build a proposal" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save proposal draft" })
    .click();
  await detail(page)
    .getByRole("combobox", { name: "Deal stage" })
    .selectOption("lost");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(
    queue.getByRole("heading", { name: "No pending actions in this view." }),
  ).toBeVisible();
  expect(posts).toEqual([]);
});
