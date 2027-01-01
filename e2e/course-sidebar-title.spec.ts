import type { Route } from "@playwright/test";
import { expect, mockSession, test } from "./fixtures";

const course = "/catalog/courses/819";
const current = "История архитектуры";

for (const [version, label, title, section, link] of [
  ["15", "Версия 2", "Архитектура античности", "journal", "Журнал курса"],
  ["draft", "Черновик", "Будущий курс", "bank", "Банк вопросов"],
] as const) {
  for (const direct of [true, false]) {
    test(`${label} → ${link} при задержке и ошибке имени, прямой вход ${direct}`, async ({
      page,
    }, info) => {
      await mockSession(page, 3, "versions-demo");
      await page.route("**/api/courses/819/draft", async (route) => {
        const response = await route.fetch();
        const draft = await response.json();
        draft.content.title = "Будущий курс";
        await route.fulfill({ response, json: draft });
      });
      await page.route("**/api/courses/819/journal/sessions**", (route) =>
        route.fulfill({
          json: { items: [], page: 1, total_pages: 0, total: 0 },
        }),
      );
      await page.route("**/api/courses/819/question-bank**", (route) =>
        route.fulfill({ json: [] }),
      );
      const sidebar = page.getByRole("complementary");
      const heading = sidebar.getByRole("heading");
      await page.goto(direct ? course + "?version=" + version : course);
      if (!direct) {
        await expect(heading).toHaveText(current);
        await sidebar
          .getByRole("combobox", { name: "Версия курса" })
          .press("ArrowDown");
        await page.getByRole("option", { name: new RegExp(label) }).click();
      }
      await expect(heading).toHaveText(title);
      const pending = Promise.withResolvers<Route>();
      await page.route("**/api/teacher/courses/819", pending.resolve);
      const toggle = sidebar.getByRole("button", { name: /Разделы курса,/ });
      if (await toggle.isVisible()) await toggle.click();
      await sidebar.getByRole("link", { name: link }).click();
      const request = await pending.promise;
      const expected = title;
      await expect(page).toHaveURL(
        "/catalog/" + section + "/819?version=" + version,
      );
      try {
        await expect(heading).toHaveText(expected, { timeout: 3000 });
        await expect(heading).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole("link", { name: /← К курсу/ })).toHaveCount(
          0,
        );
      } finally {
        await request.fulfill({ status: 503, json: { detail: "Нет ответа" } });
      }
      const response = await request.request().response();
      expect(response?.status()).toBe(503);
      await response?.finished();
      await expect(heading).toHaveText(expected);
      await expect(heading).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(page.viewportSize()!.width);
      if (process.env.SHELL_PROOF)
        await page.screenshot({
          path:
            process.env.SHELL_PROOF +
            "/" +
            section +
            (direct ? "-direct-" : "-") +
            info.project.name +
            ".png",
        });
    });
  }
}
