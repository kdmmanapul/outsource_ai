import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function addLead(page: Page) {
  await page.getByRole("button", { name: "Add lead", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Add a lead" });
  await form.getByLabel("Buyer name").fill("Demo Buyer — test fixture");
  await form.getByLabel("Business / project").fill("Demo Studio");
  await form
    .getByLabel("Original request URL")
    .fill("https://example.com/website-request");
  await form
    .getByLabel("What does the buyer need?")
    .fill(
      "A five-page website for an upcoming service launch. Test fixture, not a real client.",
    );
  await form.getByLabel("Stated budget · USD").fill("2000");
  await form.getByLabel("I reviewed the original source.").check();
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(
    page
      .getByRole("complementary", { name: "Client lead detail" })
      .getByRole("heading", { name: "Demo Buyer — test fixture" }),
  ).toBeVisible();
}

test("local lead to proposal to deposit workflow persists without sending", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1050 });
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await page.goto("/dashboard-preview");
  await expect(
    page.getByRole("heading", { name: "Start with one real request." }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/client-desk-empty.png",
    fullPage: true,
  });
  await addLead(page);
  await page.reload();
  const detail = page.getByRole("complementary", {
    name: "Client lead detail",
  });
  await expect(
    detail.getByRole("heading", { name: "Demo Buyer — test fixture" }),
  ).toBeVisible();
  await expect(detail.getByText("Contact route: Not recorded")).toBeVisible();
  await detail
    .getByRole("button", { name: "Compose message", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Message draft", { exact: true })
    .fill(
      "Hi Demo Buyer, could you share the website scope and launch deadline? Kodastra test draft.",
    );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await page.reload();
  await detail.getByText("Saved outreach draft", { exact: true }).click();
  await detail
    .getByRole("button", { name: "Copy message draft", exact: true })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "Kodastra test draft.",
  );
  await page.getByRole("button", { name: "Add lead", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Buyer name").fill("Another name");
  await dialog.getByLabel("Business / project").fill("Another business");
  await dialog
    .getByLabel("Original request URL")
    .fill("https://example.com/website-request?utm_source=facebook");
  await dialog
    .getByLabel("What does the buyer need?")
    .fill("The same public request with another tracking URL.");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "already in your workspace",
  );
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await detail.getByRole("button", { name: "Set date", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Next action", { exact: true })
    .fill("Ask about the launch date");
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  );
  await dialog.getByLabel("Due date · Manila calendar").fill(today);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Follow-ups", exact: true }).click();
  await expect(page).toHaveURL(/tab=followups/);
  await expect(
    page
      .getByRole("region", { name: "Your leads" })
      .getByText("Due today", { exact: true }),
  ).toBeVisible();
  await detail
    .getByRole("button", { name: "Record reply", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Buyer’s reply / summary")
    .fill("Please send your proposal.");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Nothing in this view yet." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lead desk", exact: true }).click();
  await detail
    .getByRole("button", { name: "Build proposal", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save proposal draft" })
    .click();
  await expect(
    detail.getByText("$1,000.00", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    detail.getByRole("button", { name: "Record receipt" }),
  ).toBeDisabled();
  await detail
    .getByRole("button", { name: "Copy proposal", exact: true })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "Starting payment (50%): $1,000.00",
  );
  const downloadPromise = page.waitForEvent("download");
  await detail
    .getByRole("button", { name: "Download text", exact: true })
    .click();
  expect((await downloadPromise).suggestedFilename()).toBe(
    "kodastra-proposal-v1.txt",
  );
  await detail
    .getByRole("button", { name: "Mark sent manually", exact: true })
    .click();
  await detail
    .getByRole("button", { name: "Record acceptance", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Signed-contract reference").fill("SIGNED-DEMO-1");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await detail
    .getByRole("button", { name: "Record receipt", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount received · USD").fill("1000");
  await dialog
    .getByLabel("Unique receipt / transfer reference")
    .fill("DEMO-BANK-1");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Your pipeline summary" })
      .getByText("$1,000.00", { exact: true }),
  ).toBeVisible();
  await detail
    .getByRole("combobox", { name: "Deal stage" })
    .selectOption("won");
  await page.reload();
  await expect(
    detail.getByRole("combobox", { name: "Deal stage" }),
  ).toHaveValue("won");
  await expect(
    page
      .getByRole("region", { name: "Your pipeline summary" })
      .getByText("$1,000.00", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/client-desk-desktop.png",
    fullPage: true,
  });
  await detail.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "Client lead detail" }),
  ).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Archived", exact: true }).check();
  await detail.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("checkbox", { name: "Archived", exact: true }).uncheck();
  await expect(
    detail.getByRole("heading", { name: "Demo Buyer — test fixture" }),
  ).toBeVisible();
  const backupDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const backupFile = await backupDownload;
  const backupPath = await backupFile.path();
  if (!backupPath) throw new Error("Expected a downloaded local backup.");
  await page.getByLabel("Import backup file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: await readFile(backupPath),
  });
  await page
    .getByRole("dialog", { name: "Merge workspace backup" })
    .getByRole("button", { name: "Merge backup", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Your leads" })
      .getByRole("button", { name: /Demo Buyer/ }),
  ).toHaveCount(1);
  expect(posts).toEqual([]);
});

test("stale editors cannot overwrite another tab and filters survive reload", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dashboard-preview");
  await expect(
    page.getByRole("heading", { name: "Start with one real request." }),
  ).toBeVisible();
  await addLead(page);
  const other = await context.newPage();
  await other.goto("/dashboard-preview");
  await expect(
    other.getByRole("heading", { name: "Demo Buyer — test fixture" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit lead", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Business / project")
    .fill("A stale edit");
  await other.getByRole("button", { name: "Add note", exact: true }).click();
  await other
    .getByRole("dialog")
    .getByLabel("Note", { exact: true })
    .fill("New note from the second tab.");
  await other
    .getByRole("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Another tab changed",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(
    page.getByText("New note from the second tab.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search your leads" })
    .fill("Demo Buyer");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Search your leads" }),
  ).toHaveValue("Demo Buyer");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Edit lead", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({
    path: "test-results/client-desk-mobile-form.png",
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("corrupt backups are rejected without replacing existing records", async ({
  page,
}) => {
  await page.goto("/dashboard-preview");
  await expect(
    page.getByRole("heading", { name: "Start with one real request." }),
  ).toBeVisible();
  await addLead(page);
  await page.getByLabel("Import backup file").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      '{"version":1,"leads":[{"sourceUrl":"javascript:alert(1)"}]}',
    ),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "Check the form" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Demo Buyer — test fixture" }),
  ).toBeVisible();
});

test("unreadable local records are preserved and do not turn into an empty workspace", async ({
  page,
}) => {
  await page.goto("/dashboard-preview");
  await expect(
    page.getByRole("heading", { name: "Start with one real request." }),
  ).toBeVisible();
  await addLead(page);
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("kodastra-client-desk-v1", 1);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction("documents", "readwrite");
        transaction
          .objectStore("documents")
          .put(
            { revision: 12, data: { broken: "preserve-this-fixture" } },
            "workspace",
          );
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onerror = () => reject(new Error("Fixture write failed"));
      };
      request.onerror = () => reject(new Error("Fixture open failed"));
    });
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Workspace storage unavailable" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add lead", exact: true }),
  ).toBeDisabled();
  const recovery = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download recovery backup" }).click();
  const path = await (await recovery).path();
  if (!path) throw new Error("Expected a raw recovery export");
  expect(await readFile(path, "utf8")).toContain("preserve-this-fixture");
});
