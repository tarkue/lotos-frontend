import { test, expect, mockSession } from "./fixtures";
import type { Page } from "@playwright/test";

const sections = [
  ["journal", "Журнал курса"],
  ["bank", "Банк вопросов"],
  ["versions", "Версии курса"],
] as const;
async function setup(page: Page, role: number, denied = false) {
  await mockSession(
    page,
    role,
    ["", "access_token-test", "documents-teacher", "documents-admin"][role],
  );
  await page.route("**/api/courses/42/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("theme")) return route.fallback();
    if (denied)
      return route.fulfill({ status: 403, json: { detail: "Нет доступа" } });
    const json = url.pathname.endsWith("/draft")
      ? {
          course_id: 42,
          revision: 1,
          content: {
            title: "Алгебра",
            description: "Учебный курс",
            modules: [],
          },
        }
      : url.pathname.includes("/journal/")
        ? { items: [], page: 1, total_pages: 0, total: 0 }
        : [];
    return route.fulfill({ json });
  });
}
for (const role of [2, 3]) {
  test(
    "Меню курса при прямом входе и переходах, роль " + role,
    async ({ page }, info) => {
      await setup(page, role);
      const nav = page.getByRole("navigation", { name: "Разделы курса" });
      for (const [path, label] of sections) {
        await page.goto("/catalog/" + path + "/42");
        await expect(nav).toHaveCount(1, { timeout: 5500 });
        await expect(nav.getByRole("link", { name: label })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(nav.locator("[aria-current]")).toHaveCount(1);
        await expect(page.getByRole("complementary")).toHaveCount(1);
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
          page.viewportSize()!.width,
        );
        if (process.env.COURSE_NAV_PROOF && role === 2)
          await page.screenshot({
            path:
              "evidence/round2/foundation/nav-" +
              path +
              "-" +
              info.project.name +
              ".png",
          });
      }
      for (const [path, label] of sections) {
        await nav.getByRole("link", { name: label }).press("Enter");
        await expect(page).toHaveURL(new RegExp("/catalog/" + path + "/42$"));
        await expect(nav.getByRole("link", { name: label })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(nav.locator("[aria-current]")).toHaveCount(1);
      }
      await nav.getByRole("link", { name: "О курсе" }).click();
      await expect(page).toHaveURL(/\/catalog\/courses\/42$/);
      await expect(nav.getByRole("link", { name: "О курсе" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(
        nav.getByRole("link", { name: "Банк вопросов" }),
      ).not.toHaveAttribute("aria-current", "page");
      await page.getByRole("link", { name: "Лотос" }).click();
      await expect(page).toHaveURL(/\/catalog\/all$/);
      await expect(page.getByRole("complementary")).toHaveCount(0);
    },
  );
}
for (const role of [1, 2]) {
  test("Нет меню курса при запрете, роль " + role, async ({ page }) => {
    await setup(page, role, true);
    for (const [path] of sections) {
      await page.goto("/catalog/" + path + "/42");
      await expect(
        page
          .getByRole("alert")
          .filter({ hasText: /доступ|прав|Войдите/i })
          .first(),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Разделы курса" }),
      ).toHaveCount(0);
    }
  });
}
