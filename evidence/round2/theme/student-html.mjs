import { chromium, expect } from "@playwright/test";
import path from "node:path";

const [prefix, ...ports] = process.argv.slice(2);
const browser = await chromium.launch();
const title = "Основы композиции";
const description = "Работа с формой и цветом";
let hidden = 0;
try {
  for (const port of ports) {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({
        baseURL: "http://127.0.0.1:" + port,
        javaScriptEnabled: false,
        viewport: { width, height: width > 390 ? 900 : 640 },
      });
      for (const route of ["theme", "about"]) {
        const entry = await page.goto("/api/theme-demo?role=student");
        const denied =
          route === "theme"
            ? entry
            : await page.goto("/catalog/courses/919/settings/about");
        expect(denied.status()).toBe(404);
        expect(await denied.text()).not.toMatch(
          /Основы композиции|Работа с формой и цветом/,
        );
        const exit = page.getByRole("link", { name: "В каталог курсов" });
        await expect(exit).toHaveCount(1);
        const follow = async (link) => {
          const request = page.waitForResponse(
            (r) =>
              r.request().isNavigationRequest() &&
              r.request().frame() === page.mainFrame(),
          );
          await link.press("Enter");
          const response = await request;
          expect(response.status()).toBe(200);
          await response.finished();
          await page.waitForLoadState("load");
        };
        await follow(exit);
        await expect(page).toHaveURL(/\/catalog\/all(\?.*)?$/);
        await follow(page.getByRole("link", { name: /Основы композиции/ }));
        await expect(page).toHaveURL(/\/catalog\/courses\/919$/);
        const main = page.getByRole("main");
        const heading = await main
          .getByRole("heading", { name: title, exact: true })
          .isVisible();
        const body = await main
          .getByText(description, { exact: true })
          .isVisible();
        const scroll = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        const settings = await page
          .getByRole("link", { name: "Настройки курса" })
          .count();
        console.log(
          port,
          width,
          route,
          404,
          200,
          200,
          JSON.stringify({ heading, body, scroll, settings }),
        );
        if (!heading || !body || scroll || settings) hidden++;
        if (route === "theme" && width !== 390)
          await page.screenshot({
            path: path.join(
              import.meta.dirname,
              [prefix, port, width].join("-") + ".png",
            ),
          });
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
expect(hidden, "Недоступные карточки").toBe(0);
