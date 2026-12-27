// Run against the local Next contract fixture. Each series starts without cookies or cache.
import { chromium, expect } from "@playwright/test";
import path from "node:path";
const port = Number(process.env.PORT || 3519);
const name = process.argv[2] || "dev";
const file = (suffix) =>
  path.join(import.meta.dirname, name + "-foreign-" + suffix);
const protectedPath = "/catalog/courses/919/settings/theme";
const input = "/api/theme-demo?role=foreign";
async function check(browser, width, run) {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:" + port,
    viewport: {
      width,
      height: width === 320 ? 640 : width === 390 ? 844 : 900,
    },
    isMobile: width < 768,
    hasTouch: width < 768,
  });
  await context.tracing.start({
    screenshots: true,
    snapshots: true,
    sources: true,
  });
  const page = await context.newPage();
  const reads = [];
  const failures = [];
  page.on("request", (req) => {
    if (/\/api\/courses\/919\/(theme|versions|draft)/.test(req.url()))
      reads.push(req.url());
  });
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("requestfailed", (req) => {
    if (req.resourceType() === "script")
      failures.push([req.url(), req.failure()?.errorText]);
  });
  const code = page.getByText("404", { exact: true });
  const title = page.getByRole("heading", { name: "Страница не найдена" });
  const back = page.getByRole("link", { name: "В каталог курсов" });
  const metrics = [];
  try {
    for (const step of ["cold", "reload", "back", "direct", "repeat"]) {
      const start = Date.now();
      const response =
        step === "back"
          ? await page.goBack()
          : step === "reload"
            ? await page.reload()
            : await page.goto(step === "direct" ? protectedPath : input);
      if (step !== "back") {
        expect(response.status()).toBe(404);
        const html = await response.text();
        expect(html).not.toMatch(
          /Основы композиции|Работа с формой и цветом|Access denied/,
        );
      }
      await expect(page).toHaveURL(new RegExp(protectedPath + "$"));
      await expect(title).toBeVisible({ timeout: 15000 });
      await expect(code).toBeVisible();
      await expect(back).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const geometry = await page.evaluate(() => [
        innerWidth,
        document.documentElement.scrollWidth,
        document.body.scrollWidth,
      ]);
      expect(geometry).toEqual([width, width, width]);
      const first = await code.boundingBox(),
        second = await title.boundingBox(),
        third = await back.boundingBox();
      expect(first.y + first.height).toBeLessThanOrEqual(second.y);
      expect(second.y + second.height).toBeLessThanOrEqual(third.y);
      await expect(page.locator("body")).not.toContainText(
        /Оформление курса|Основы композиции|Работа с формой и цветом|Access denied/,
      );
      await expect(
        page.getByRole("navigation", { name: "Разделы курса" }),
      ).toHaveCount(0);
      expect(reads).toEqual([]);
      metrics.push(step + "=" + (Date.now() - start) + "ms");
      if (step === "cold" && run === 1)
        await page.screenshot({ path: file(width + ".png") });
      if (step === "reload" || step === "repeat") {
        if (width === 1440) await back.press("Enter");
        else await back.tap();
        await expect(
          page.getByRole("heading", { name: "Каталог курсов" }),
        ).toBeVisible({ timeout: 15000 });
      }
    }
    expect(reads).toEqual([]);
    console.log(
      width,
      run,
      "OK",
      metrics.join(" "),
      "private=0",
      "errors=" + JSON.stringify(failures),
    );
    await context.tracing.stop(
      failures.length
        ? { path: file(width + "-" + run + "-network.zip") }
        : undefined,
    );
  } catch (e) {
    console.error(
      width,
      run,
      "FAIL",
      metrics,
      failures,
      await page
        .evaluate(() => [
          document.documentElement.id,
          document.body?.innerText.slice(0, 180),
        ])
        .catch(() => null),
      e.message,
    );
    await page
      .screenshot({ path: file(width + "-" + run + "-failure.png") })
      .catch(() => {});
    await context.tracing.stop({ path: file(width + "-" + run + ".zip") });
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (let run = 1; run <= 3; run++)
      for (const width of [320, 390, 1440]) await check(browser, width, run);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
