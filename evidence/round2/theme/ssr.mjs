// Compare the original Next HTML with the rendered page, without saving cookies or HTML.
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    const baseURL = "http://127.0.0.1:" + port;
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 320, height: 640 },
    });
    for (const route of [
      "/api/theme-demo?role=foreign",
      "/catalog/courses/919/settings/about",
      "/no-such-page",
    ]) {
      const response = await page.goto(route);
      const source = await response.text();
      const body = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
      await expect(
        page.getByRole("heading", { name: "Страница не найдена" }),
      ).toBeVisible({ timeout: 15000 });
      const result = {
        port,
        route,
        status: response.status(),
        openingTag: source.match(/<html[^>]*>/i)?.[0],
        headingInMarkup: body.includes("Страница не найдена"),
        headingVisible: await page
          .getByRole("heading", { name: "Страница не найдена" })
          .isVisible(),
        backVisible: await page
          .getByRole("link", { name: "В каталог курсов" })
          .isVisible(),
        courseData: /Основы композиции|Работа с формой и цветом/.test(source),
      };
      console.log(JSON.stringify(result));
      expect(result.status).toBe(404);
      expect(result.courseData).toBe(false);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
