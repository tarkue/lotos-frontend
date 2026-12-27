// Compare a cold visit and a reload with scripts disabled or held for 1.5 s.
import { chromium, expect } from "@playwright/test";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const foreign = "/api/theme-demo?role=foreign";
const privateData = /Основы композиции|Работа с формой и цветом|Access denied/;

async function verify(page) {
  const heading = page.getByRole("heading", { name: "Страница не найдена" });
  const back = page.getByRole("link", { name: "В каталог курсов" });
  await expect(page.locator("main")).toHaveCount(1);
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect(page.locator("body")).not.toContainText(privateData);
  const title = await heading.boundingBox();
  const link = await back.boundingBox();
  expect(title.y + title.height).toBeLessThanOrEqual(link.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  return [Math.round(title.y), Math.round(link.y)];
}

async function visit(browser, port, section, js) {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:" + port,
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
    javaScriptEnabled: js,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (req) => {
    if (/\/api\/courses\/919\/(theme|versions|draft)/.test(req.url()))
      errors.push(req.url());
  });
  const mode = js ? "delayed" : "disabled";
  const shot = (state) =>
    page.screenshot({
      path: path.join(
        import.meta.dirname,
        [port, section, mode, state].join("-") + ".png",
      ),
    });
  try {
    const url =
      section === "theme" ? foreign : "/catalog/courses/919/settings/about";
    if (section === "about")
      await page.request.get(foreign, { maxRedirects: 0 });
    for (const step of ["cold", "reload"]) {
      const gate = Promise.withResolvers();
      let held = 0;
      if (js) {
        await page.route("**/_next/static/**", async (route) => {
          if (route.request().resourceType() === "script") {
            held++;
            await gate.promise;
          }
          await route.continue();
        });
      }
      const row = { port, section, mode, step };
      try {
        const options = { waitUntil: "commit" };
        const response =
          step === "cold"
            ? await page.goto(url, options)
            : await page.reload(options);
        row.http = response.status();
        expect(row.http).toBe(404);
        expect(await response.text()).not.toMatch(privateData);
        row.initial = await verify(page);
        if (js) {
          await delay(1500);
          row.after1500 = await verify(page);
          expect(held).toBeGreaterThan(0);
        }
        if (step === "cold") await shot("initial");
      } finally {
        gate.resolve();
      }
      await page.waitForLoadState("load");
      if (js) {
        await page.unroute("**/_next/static/**");
        await expect(page.getByRole("banner")).toBeVisible({ timeout: 15000 });
        if (step === "cold") await shot("ready");
      }
      row.ready = await verify(page);
      expect(errors).toEqual([]);
      console.log(JSON.stringify(row));
    }
    await page.getByRole("link", { name: "В каталог курсов" }).tap();
    await expect(
      page.getByRole("heading", { name: "Каталог курсов" }),
    ).toBeVisible({ timeout: 15000 });
  } catch (e) {
    await shot("failed");
    console.error(port, section, mode, errors, e);
    process.exitCode = 1;
  } finally {
    await page.close();
  }
}
const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2))
    for (const section of ["theme", "about"])
      for (const js of [false, true]) await visit(browser, port, section, js);
} finally {
  await browser.close();
}
