import { chooseOption } from "./select";
import { test, expect, mockSession } from "./fixtures";
import type { Page, Route } from "@playwright/test";

const sections = [
  ["journal", "Журнал курса"],
  ["bank", "Банк вопросов"],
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
    const json = url.pathname.includes("/journal/")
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
      const compact = page.viewportSize()!.width < 985;
      const trigger = page.getByRole("button", { name: /Разделы курса,/ });
      async function reveal() {
        if (!compact) return;
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
        await trigger.press("Enter");
        await expect(trigger).toHaveAttribute("aria-expanded", "true");
      }
      for (const [path, label] of sections) {
        await page.goto("/catalog/" + path + "/42");
        if (compact) await expect(trigger).toHaveText(label);
        await reveal();
        await expect(nav).toHaveCount(1);
        await expect(nav.getByRole("link", { name: label })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(nav.locator("[aria-current]")).toHaveCount(1);
        await expect(page.getByRole("complementary")).toHaveCount(1);
        expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
          page.viewportSize()!.width,
        );
        if (compact) {
          await nav.getByRole("link").first().press("Escape");
          await expect(trigger).toBeFocused();
          await expect(nav).toBeHidden();
        }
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
        await reveal();
        await nav.getByRole("link", { name: label }).press("Enter");
        await expect(page).toHaveURL(new RegExp("/catalog/" + path + "/42$"));
        if (compact) {
          await expect(trigger).toHaveText(label);
          await expect(trigger).toHaveAttribute("aria-expanded", "false");
          continue;
        }
        await expect(nav.getByRole("link", { name: label })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(nav.locator("[aria-current]")).toHaveCount(1);
      }
      await reveal();
      await nav.getByRole("link", { name: "О курсе" }).click();
      await expect(page).toHaveURL(/\/catalog\/courses\/42$/);
      await reveal();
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
      await expect(page.getByRole("complementary")).toHaveCount(0);
      await expect(
        page.getByRole("navigation", { name: "Разделы курса" }),
      ).toHaveCount(0);
    }
  });
}

test("Панель остаётся на месте при фильтрации до отзыва доступа", async ({
  page,
}) => {
  await setup(page, 2);
  await page.goto("/catalog/bank/42");
  const menu = page.getByRole("complementary");
  await expect(menu).toBeVisible();
  const filters = page.getByRole("button", { name: "Фильтры" });
  if (await filters.isVisible()) await filters.click();
  await chooseOption(page.getByLabel("Сложность"), "Сложный");
  const pending = Promise.withResolvers<Route>();
  await page.route("**/question-bank?*difficulty=hard*", pending.resolve);
  await page.getByRole("button", { name: "Применить" }).click();
  const request = await pending.promise;
  await expect(page.getByText("Загрузка…", { exact: true })).toBeVisible();
  const visible = await menu.isVisible();
  await request.fulfill({ status: 403, json: { detail: "Нет доступа" } });
  expect(visible).toBe(true);
  await expect(
    page.getByRole("alert").filter({ hasText: "Нет доступа к банку" }),
  ).toBeVisible();
  await expect(menu).toHaveCount(0);
});

test("Доступность действий банка и меню на границе md", async ({
  page,
}, info) => {
  await mockSession(page, 2);
  const mobile = info.project.name === "mobile";
  await page.goto("/catalog/bank/811");
  const trigger = page.getByRole("button", {
    name: "Разделы курса, Банк вопросов",
  });
  const nav = page.getByRole("navigation", { name: "Разделы курса" });
  for (const width of mobile ? [320, 390, 984] : [985, 1160, 1440]) {
    await page.setViewportSize({ width, height: mobile ? 640 : 900 });
    const question = page.getByText("Какой океан самый большой?", {
      exact: true,
    });
    await expect(question).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Новый вопрос" }),
    ).toBeInViewport({ ratio: 1 });
    if (!mobile || width >= 390)
      await expect(question).toBeInViewport({ ratio: 1 });
    if (mobile) {
      await expect(nav).toBeHidden();
      await trigger.tap();
      await expect(nav.locator("[aria-current]")).toHaveText("Банк вопросов");
      await nav.getByRole("link", { name: "Банк вопросов" }).tap();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(trigger).toBeFocused();
    } else {
      await expect(trigger).toBeHidden();
      await expect(nav).toBeVisible();
    }
    if (process.env.COURSE_NAV_PROOF)
      await page.screenshot({
        path: "evidence/round2/foundation/compact-bank" + width + ".png",
      });
  }
});

for (const [token, status] of [
  ["bank-demo", 401],
  ["access_token-test", 403],
  ["documents-teacher", 200],
] as const) {
  test(
    "Прогресс — прямой вход и переход из банка, ответ " + status,
    async ({ page }, info) => {
      await mockSession(page, 2, token);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      for (const direct of [true, false]) {
        if (direct) await page.goto("/progress");
        else {
          await page.goto("/catalog/bank/811");
          const header = page.getByRole("banner");
          const menu = header.getByLabel("Меню", { exact: true });
          if (await menu.isVisible()) await menu.click();
          await header.getByRole("link", { name: "Прогресс" }).click();
        }
        if (status === 401) {
          await expect(page).toHaveURL(/\/login\?reason=session$/);
          await expect(
            page.getByText(/Не удалось подтвердить сессию/),
          ).toBeVisible();
          const header = page.getByRole("banner");
          await expect(
            header.locator(
              'a[href="/profile"], a[href="/progress"], a[href="/catalog/created"]',
            ),
          ).toHaveCount(0);
          await expect(
            header.locator('a[href="/catalog/all"]').first(),
          ).toBeVisible();
          await expect(
            page.getByRole("heading", { name: "Вход в личный кабинет" }),
          ).toBeVisible();
        } else {
          await expect(page).toHaveURL(/\/progress$/);
          await expect(
            page.getByText(
              status === 403
                ? "Нет доступа к прогрессу учеников."
                : "Пока нет курсов для просмотра прогресса.",
            ),
          ).toBeVisible();
        }
        await expect(page.getByRole("table")).toHaveCount(0);
        await expect(page.getByRole("complementary")).toHaveCount(0);
        if (process.env.COURSE_NAV_PROOF && !direct)
          await page.screenshot({
            path:
              "evidence/round2/foundation/progress-" +
              status +
              "-" +
              info.project.name +
              ".png",
          });
      }
      expect(errors).toEqual([]);
    },
  );
}

test("Переход из курса в журнал сохраняет панель и ссылки во время загрузки", async ({
  page,
}, info) => {
  await setup(page, 2);
  const pending = Promise.withResolvers<Route>();
  await page.route("**/api/courses/42/journal/sessions**", pending.resolve);
  await page.goto("/catalog/courses/42");
  const sidebar = page.getByRole("complementary");
  const toggle = sidebar.getByRole("button", { name: /Разделы курса,/ });
  const journal = sidebar.locator('a[href="/catalog/journal/42"]');
  await expect(journal).toHaveCount(1);
  await expect(sidebar.locator('a[href*="/versions/"]')).toHaveCount(0);
  await expect(
    sidebar.getByRole("combobox", { name: "Версия курса" }),
  ).toBeVisible();
  if (await toggle.isVisible()) await toggle.click();
  const original = await journal.elementHandle();
  await journal.click();
  const request = await pending.promise;
  try {
    await expect(page).toHaveURL(/journal\/42$/);
    await expect(sidebar).toBeVisible();
    expect(await original!.evaluate((link) => link.isConnected)).toBe(true);
    await expect(journal).toHaveAttribute("aria-current", "page");
  } finally {
    await request.fulfill({
      json: { items: [], page: 1, total_pages: 0, total: 0 },
    });
  }
  await expect(page.getByText(/Занятий пока нет/)).toBeVisible();
  expect(await original!.evaluate((link) => link.isConnected)).toBe(true);
  if (process.env.SHELL_PROOF) {
    if (await toggle.isVisible()) await toggle.click();
    await page.screenshot({
      path: process.env.SHELL_PROOF + "/journal-" + info.project.name + ".png",
    });
  }
});
