import { expect, test } from "./fixtures";
import type { Page, Response } from "@playwright/test";

const foreign = "/api/theme-demo?role=foreign";
const about = "/catalog/courses/919/settings/about";
const missing = "/missing-settings-test";
const denied = /Основы композиции|Работа с формой и цветом|Access denied/;

async function check404(page: Page, response: Response | null) {
  expect(response?.status()).toBe(404);
  expect(await response?.text()).not.toMatch(denied);
  await expect(page.locator("body")).not.toContainText(denied);
  await expect(
    page.getByRole("heading", { name: "Страница не найдена" }),
  ).toBeVisible();
  const link = page.getByRole("link", { name: "В каталог курсов" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/catalog/all");
  await expect(page.locator("main")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
}

test.describe("Серверная страница без JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("Отказ в доступе, повторная загрузка и обычная 404", async ({
    page,
  }) => {
    for (const path of [foreign, about, missing]) {
      await check404(page, await page.goto(path));
      await check404(page, await page.reload());
      await page.getByRole("link", { name: "В каталог курсов" }).click();
      await expect(page).toHaveURL(/\/catalog\/all$/);
      await expect(
        page.getByRole("heading", { name: "Каталог курсов" }),
      ).toBeVisible();
    }
  });
});

test("До загрузки скриптов и после неё остаётся один выход в каталог", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of [foreign, about]) {
    await beforeScripts(page, path, async (response) => {
      await check404(page, response);
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: "В каталог курсов" }),
      ).toBeFocused();
    });
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: "Страница не найдена" }),
    ).toHaveCount(1);
    const link = page.getByRole("link", { name: "В каталог курсов" });
    await expect(link).toHaveCount(1);
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/catalog\/all$/);
  }
  expect(errors).toEqual([]);
});

test("При запуске клиента ссылка не получает фокус сама", async ({ page }) => {
  const exitIsActive = () =>
    page
      .getByRole("link", { name: "В каталог курсов" })
      .evaluate((link) => document.activeElement === link);
  await beforeScripts(page, foreign, async (response) => {
    await check404(page, response);
    await page.keyboard.press("Tab");
    expect(await exitIsActive()).toBe(true);
    await page.keyboard.press("Shift+Tab");
    expect(await exitIsActive()).toBe(false);
  });
  await expect(page.getByRole("banner")).toBeVisible();
  expect(await exitIsActive()).toBe(false);
});

async function beforeScripts(
  page: Page,
  path: string,
  check: (response: Response | null) => Promise<void>,
) {
  const gate = Promise.withResolvers<void>();
  await page.route("**/_next/static/**", async (route) => {
    if (route.request().resourceType() === "script") await gate.promise;
    await route.continue();
  });
  try {
    const response = await page.goto(path, { waitUntil: "commit" });
    await check(response);
  } finally {
    gate.resolve();
  }
  await page.waitForLoadState("load");
  await page.unroute("**/_next/static/**");
}

test("У преподавателя настройки видны до запуска скриптов и после него", async ({
  page,
}) => {
  for (const [path, title] of [
    ["/api/theme-demo", "Оформление курса"],
    [about, "Настройки"],
  ]) {
    const heading = page.getByRole("heading", { name: title, exact: true });
    const fallback = page.getByRole("heading", { name: "Страница не найдена" });
    await beforeScripts(page, path, async (response) => {
      expect(response?.status()).toBe(200);
      await expect(heading).toBeVisible();
      await expect(fallback).toHaveCount(0);
    });
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(fallback).toHaveCount(0);
  }
});
