import { expect, test } from "@playwright/test";

import { pageUrl } from "../base.ts";

test("the benchmark runs both libraries and reports numbers for each", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(pageUrl("compare"));
  const bench = page.locator("[data-demo=bench]");
  await bench.locator("#bench-count").selectOption("100");
  await bench.getByRole("button", { name: "Run" }).click();

  const rows = bench.locator("tr[data-library]");
  await expect(rows).toHaveCount(2, { timeout: 20_000 });
  for (const row of await rows.all()) {
    for (const metric of ["mount", "fps", "p95", "longest", "unmount"]) {
      await expect(row.locator(`[data-metric=${metric}]`)).toHaveText(
        /^\d+(\.\d+)?/,
        { timeout: 20_000 },
      );
    }
  }
  // The stage is emptied after each run, so the elements do not stay.
  await expect(bench.locator(".bench-dot")).toHaveCount(0);
});
