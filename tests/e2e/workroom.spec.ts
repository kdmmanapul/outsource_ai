import { test, expect } from "@playwright/test";
import { project } from "../../web_app/src/features/workroom/office-map";
test("empty development workroom shows real capability boundaries and accessible desk navigation", async ({
  page,
}) => {
  await page.goto("/workroom-preview");
  await expect(
    page.getByRole("heading", { name: "Virtual office", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Empty development preview.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Prospect desk/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Explore office", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", { name: "Zoom in", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Connect workspace", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Isometric virtual office" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Explore office", exact: true })
    .click();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(page.getByLabel("Office zoom")).toHaveText("125%");
  await page.getByRole("button", { name: "Reset office view" }).click();
  await expect(page.getByLabel("Office zoom")).toHaveText("100%");
  const destination = await page
    .getByRole("group", { name: "Isometric virtual office" })
    .evaluate(
      (svg, point) => {
        const matrix = (svg as SVGSVGElement).getScreenCTM();
        if (!matrix) throw new Error("SVG is not rendered");
        const p = new DOMPoint(point.x, point.y).matrixTransform(matrix);
        return { x: p.x, y: p.y };
      },
      project({ x: 7, y: 4.5 }),
    );
  await page.mouse.click(destination.x, destination.y);
  await expect(page.locator("[data-office-visitor]")).toHaveAttribute(
    "data-grid-x",
    "7.00",
    { timeout: 10000 },
  );
  await expect(page.locator("[data-office-visitor]")).toHaveAttribute(
    "data-grid-y",
    "4.50",
  );
  const scene = page.getByRole("group", { name: "Isometric virtual office" });
  const before = await scene.locator(":scope > g").getAttribute("transform");
  const box = await scene.boundingBox();
  if (!box) throw new Error("Office is not visible");
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 50, { steps: 5 });
  await page.mouse.up();
  await expect(scene.locator(":scope > g")).not.toHaveAttribute(
    "transform",
    before!,
  );
  await page.getByRole("button", { name: "Reset office view" }).click();
  await page.getByRole("button", { name: /Research desk/ }).click();
  await page
    .getByRole("button", { name: "Explore office", exact: true })
    .click();
  await page.getByText("Task history", { exact: true }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Selected station" })
      .getByRole("heading", { name: "Research desk" }),
  ).toBeVisible();
  await expect(
    page.getByText("No pending or running jobs in this snapshot"),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/workroom-desktop.png",
    fullPage: true,
  });
});
test("workroom fits a narrow viewport and keeps station selection usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workroom-preview");
  await page.getByRole("button", { name: /Review desk/ }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Selected station" })
      .getByRole("heading", { name: "Review desk" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(
    await page
      .locator(".virtual-office-stage")
      .evaluate(
        (el) =>
          el.getBoundingClientRect().width <=
          el.parentElement!.getBoundingClientRect().width,
      ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/workroom-mobile.png",
    fullPage: true,
  });
});
