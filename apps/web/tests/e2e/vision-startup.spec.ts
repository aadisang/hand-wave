import { expect, test, type Page } from "@playwright/test";

async function measureStartup(page: Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => performance.getEntriesByName("handwave:detectors-ready").length > 0,
  );
  return page.evaluate(() => ({
    readyMs: performance.getEntriesByName("handwave:detectors-ready")[0]
      .startTime,
    models: performance
      .getEntriesByType("resource")
      .filter(
        (entry): entry is PerformanceResourceTiming =>
          entry instanceof PerformanceResourceTiming &&
          entry.name.endsWith(".task.br"),
      )
      .map(({ name, transferSize, decodedBodySize, initiatorType }) => ({
        name,
        transferSize,
        decodedBodySize,
        initiatorType,
      })),
  }));
}

test("the home page preloads each model once and reuses it on return", async ({
  page,
}, testInfo) => {
  const cold = await measureStartup(page);
  await page.goto("/privacy");
  const warm = await measureStartup(page);
  await testInfo.attach("vision-startup", {
    body: JSON.stringify({ cold, warm }, null, 2),
    contentType: "application/json",
  });
  expect(cold.models).toHaveLength(2);
  for (const model of cold.models) {
    expect(new URL(model.name).origin).toBe(new URL(page.url()).origin);
    expect(model.initiatorType).toBe("link");
    expect(model.transferSize).toBeGreaterThan(0);
    expect(model.transferSize).toBeLessThan(model.decodedBodySize);
  }
  expect(warm.models.map((model) => model.transferSize)).toEqual([0, 0]);
});

test("a failed model download can be retried without restarting the camera", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setBlockedURLs", { urls: ["*.task.br"] });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Start camera", exact: true }).click();
  const preview = page.getByLabel("Camera preview");
  await expect(preview).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry", exact: true });
  await expect(retry).toBeVisible();
  await cdp.send("Network.setBlockedURLs", { urls: [] });
  await retry.click();
  await page.waitForFunction(
    () => performance.getEntriesByName("handwave:detectors-ready").length > 0,
  );
  await expect(preview).toBeVisible();
  await expect(page.getByText("Tracking failed to load.")).toHaveCount(0);
});
