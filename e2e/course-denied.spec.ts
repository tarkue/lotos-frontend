import type { Page, Response } from "@playwright/test";
import { expect, mockSession, test } from "./fixtures";

const course = "/catalog/courses/919";
const hiddenData =
  /Основы композиции|Работа с формой|Access denied|managementRole|No fixture/;
const exit = (page: Page) =>
  page.getByRole("link", { name: "В каталог курсов", exact: true });

async function checkError(page: Page, response: Response | null) {
  expect(response?.status()).toBe(404);
  expect(await response?.text()).not.toMatch(hiddenData);
  await expect(
    page.getByRole("heading", { name: "Страница не найдена", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(exit(page)).toBeVisible();
  await expect(exit(page)).toHaveAttribute("href", "/catalog/all");
  await expect(page.locator("body")).not.toContainText(hiddenData);
}

test.beforeEach(async ({ page }) => {
  await mockSession(page, 2, "documents-teacher");
});

test.describe("Без JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("Отказ, неизвестный курс и выход через обычную ссылку", async ({
    page,
  }) => {
    for (const path of [
      course,
      "/catalog/courses/99999999",
      "/catalog/courses/unknown",
    ]) {
      await checkError(page, await page.goto(path));
      await page.keyboard.press("Tab");
      await expect(exit(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/catalog\/all$/);
    }
  });
});

test("После запуска JS один выход, разрешённая карточка не содержит 404", async ({
  page,
}) => {
  const response = await page.goto(course);
  await expect(page.getByRole("banner")).toBeVisible();
  await checkError(page, response);
  await exit(page).click();
  await expect(page).toHaveURL(/\/catalog\/all$/);
  const allowed = await page.goto("/catalog/courses/42");
  expect(allowed?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "О курсе" })).toBeVisible();
  await expect(exit(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Добавить модуль" }),
  ).toBeVisible();
});

for (const keep of [true, false]) {
  test(
    keep
      ? "Tab до загрузки JS, Enter после"
      : "Ушедший со ссылки фокус не перехватывается",
    async ({ page }) => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/_next/static/**", async (route) => {
        if (route.request().resourceType() === "script") await gate;
        await route.continue();
      });
      const response = await page.goto(course, { waitUntil: "commit" });
      try {
        await checkError(page, response);
        await page.keyboard.press("Tab");
        await expect(exit(page)).toBeFocused();
        if (!keep) {
          await page.keyboard.press("Shift+Tab");
          await expect(exit(page)).not.toBeFocused();
        }
      } finally {
        release();
      }
      await expect(page.getByRole("banner")).toBeVisible();
      await checkError(page, response);
      if (keep) {
        await expect(exit(page)).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/catalog\/all$/);
      } else await expect(exit(page)).not.toBeFocused();
    },
  );
}
