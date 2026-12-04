import { expect, test, type Page } from "@playwright/test";

import { pageUrl } from "../base.ts";

async function example(page: Page, name: string) {
  await page.locator(`[data-island="${name}"]`).scrollIntoViewIfNeeded();
  const frame = page.locator(`[data-showcase="${name}"]`);
  await expect(frame.locator(".stage")).toBeVisible();
  await frame.locator(".stage").scrollIntoViewIfNeeded();
  return frame;
}

// Every example shares one frame loop, so an error in one stops the rest.
test("the showcase examples work one after another", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(pageUrl("showcase"));

  const panel = await example(page, "resizing-panel");
  await panel.getByRole("button", { name: "View recovery phrase" }).click();
  await panel.getByRole("button", { name: "Back" }).click();
  await expect(panel.locator(".panel-view")).toHaveCount(1);

  const deck = await example(page, "card-stack");
  const top = deck.locator(".deck-card").first();
  const box = (await top.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 220, box.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect(top).toHaveCSS("z-index", "-3");

  const grid = await example(page, "filter-grid");
  await grid.getByRole("button", { name: "Sea" }).click();
  await expect(grid.locator(".gallery-grid > li")).toHaveCount(3);
  await grid.getByRole("button", { name: "All" }).click();
  await expect(grid.locator(".gallery-grid > li")).toHaveCount(9);

  const hold = await example(page, "hold-to-delete");
  await hold.locator(".hold").hover();
  await page.mouse.down();
  await expect(hold.getByText("Deleted", { exact: true })).toBeVisible();
  await page.mouse.up();
  await hold.getByRole("button", { name: "Reset" }).click();
  await expect(
    hold.locator(".stage").getByText("Hold to delete"),
  ).toBeVisible();

  expect(errors).toEqual([]);
});
