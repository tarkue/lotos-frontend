import { expect, mockSession, test } from "./fixtures";

for (const role of [1, 2, 3]) {
  test("Навигация и ширина шапки для роли " + role, async ({ page }) => {
    await mockSession(
      page,
      role,
      ["", "access_token-test", "documents-teacher", "documents-admin"][role],
    );
    await page.goto("/catalog/all");
    const header = page.getByRole("banner");
    await expect(
      header.getByRole("link", { name: "Мой профиль" }),
    ).toBeVisible();
    const toggle = header.getByLabel("Меню", { exact: true });
    for (const width of [320, 390, 768, 984, 985, 1024, 1159, 1160, 1440]) {
      await page.setViewportSize({ width, height: 640 });
      await expect(toggle).toBeVisible({ visible: width < 1160 });
      if (width < 1160) await toggle.press("Enter");
      const nav = header.getByRole("navigation", { name: "Основное меню" });
      await expect(
        nav.getByRole("link", { name: "Каталог курсов" }),
      ).toHaveAttribute("aria-current", "page", { timeout: 2500 });
      await expect(nav.getByRole("link", { name: "Управление" })).toHaveCount(
        role === 3 ? 1 : 0,
      );
      const my = nav.getByRole("link", { name: "Мои курсы" });
      await expect(my).toHaveAttribute(
        "href",
        role === 1 ? "/catalog/my" : "/catalog/created",
      );
      expect(
        await header.evaluate((h) => h.getBoundingClientRect().height),
      ).toBe(73);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      for (const link of await nav.getByRole("link").all()) {
        const rect = await link.boundingBox();
        expect(rect!.x).toBeGreaterThanOrEqual(0);
        expect(rect!.x + rect!.width).toBeLessThanOrEqual(width);
        expect(rect!.height).toBeGreaterThanOrEqual(44);
      }
      if (width < 1160) {
        await my.press("Escape");
        await expect(toggle).toBeFocused();
        await expect(nav).toBeHidden();
      }
    }
  });
}

test("Переход из меню, возврат и смена ширины", async ({ page }) => {
  await mockSession(page, 3, "documents-admin");
  await page.goto("/profile/documents");
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "Мой профиль" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(page.getByRole("complementary").first()).toBeVisible();
  await page.setViewportSize({ width: 320, height: 480 });
  const toggle = header.getByLabel("Меню", { exact: true });
  await toggle.click();
  await page.setViewportSize({ width: 1160, height: 640 });
  await page.setViewportSize({ width: 320, height: 480 });
  await expect(header.getByRole("navigation")).toBeHidden();
  await toggle.click();
  await header.getByRole("link", { name: "Каталог курсов" }).click();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("complementary").first()).toBeVisible();
  await expect(header.getByRole("navigation")).toBeHidden();
});

test("Преподаватель открывает свои курсы и возвращается в каталог", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/all");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  const toggle = header.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await header.getByRole("link", { name: "Мои курсы" }).click();
  await expect(page).toHaveURL(/\/catalog\/created$/);
  await expect(
    page.getByRole("link", { name: "Создать черновик" }),
  ).toBeVisible();
  if (await toggle.isVisible()) await toggle.click();
  await expect(header.getByRole("link", { name: "Мои курсы" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goBack();
  await expect(page).toHaveURL(/\/catalog\/all$/);
  await expect(header.getByRole("navigation")).toBeVisible({
    visible: !(await toggle.isVisible()),
  });
});

test("Сбой профиля при открытии страницы можно повторить", async ({ page }) => {
  await mockSession(page, 2, "documents-teacher");
  await page.route(
    "**/api/users/profile",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await page.goto("/catalog/all");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Мой профиль" })).toHaveCount(
    0,
  );
  await header
    .getByRole("button", { name: "Повторить проверку сессии" })
    .click();
  await expect(header.getByRole("link", { name: "Мой профиль" })).toBeVisible();
});

test("Прогресс преподавателя без курсов не запрашивает несуществующий курс", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/progress");
  await expect(
    page.getByRole("heading", { name: "Общий прогресс" }),
  ).toBeVisible();
  await expect(
    page.getByText("Пока нет курсов для просмотра прогресса."),
  ).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Мои курсы" }).click();
  await expect(page).toHaveURL(/\/catalog\/created$/);
});

test("При выходе клавиатурного фокуса меню закрывается", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/login");
  const header = page.getByRole("banner");
  const toggle = header.getByLabel("Меню", { exact: true });
  await expect(header.getByRole("link", { name: "Вход" })).toBeVisible();
  await toggle.press("Space");
  await page.keyboard.press("Tab");
  await expect(
    header.getByRole("link", { name: "Каталог курсов" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(header.getByRole("link", { name: "Вход" })).toBeFocused();
  await expect(header.getByRole("navigation")).toBeHidden();
});

test("Студент открывает пустую страницу своих курсов и возвращается по логотипу", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.goto("/catalog/all");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  const toggle = header.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await header.getByRole("link", { name: "Мои курсы" }).click();
  await expect(page).toHaveURL(/\/catalog\/my$/);
  await expect(page.getByText("Здесь пока ничего нет")).toBeVisible();
  await header.getByRole("link", { name: "Лотос" }).click();
  await expect(page).toHaveURL(/\/catalog\/all$/);
});

test("Короткое окно позволяет добраться до последнего пункта", async ({
  page,
}) => {
  await mockSession(page, 3, "documents-admin");
  await page.setViewportSize({ width: 390, height: 270 });
  await page.goto("/catalog/all");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  await header.getByLabel("Меню", { exact: true }).click();
  const last = header.getByRole("link", { name: "Управление" });
  await last.focus();
  await expect(last).toBeInViewport({ ratio: 1 });
  await last.press("Escape");
  await expect(header.getByLabel("Меню", { exact: true })).toBeFocused();
});

test("Пустой список преподавателя отличается от неудачного поиска", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/created");
  await expect(page.getByRole("heading", { name: "Мои курсы" })).toBeVisible();
  await expect(page.getByText("У вас пока нет курсов.")).toBeVisible();
  await page.goto("/catalog/created?q=abc");
  await expect(
    page.getByText("По вашему запросу ничего не найдено."),
  ).toBeVisible();
});

test("Студент не видит создание при прямом переходе в раздел преподавателя", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.goto("/catalog/created");
  await expect(
    page
      .getByRole("main")
      .getByText("Раздел доступен преподавателям и администраторам."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Создать черновик" }),
  ).toHaveCount(0);
});

for (const role of [1, 2, 3]) {
  test(
    "Лента отмечена в шапке для роли " + role,
    async ({ page }, testInfo) => {
      await mockSession(page, role);
      await page.route("**/api/posts/**", (r) =>
        r.fulfill({ json: { posts: [], total: 0, total_pages: 0 } }),
      );
      await page.route(
        /\/api\/(teacher\/courses|students\/(my-)?courses)\?/,
        (r) => r.fulfill({ json: { courses: [], total: 0, total_pages: 0 } }),
      );
      await page.goto("/feed");
      const header = page.getByRole("banner");
      await expect(
        header.getByRole("link", { name: "Мой профиль" }),
      ).toBeVisible();
      const toggle = header.getByLabel("Меню", { exact: true });
      if (await toggle.isVisible()) {
        const rect = await toggle.boundingBox();
        expect(rect!.width).toBeGreaterThanOrEqual(44);
        expect(rect!.height).toBeGreaterThanOrEqual(44);
        await toggle.tap();
      }
      const current = header.getByRole("link", { name: "Объявления" });
      await expect(current).toHaveAttribute("aria-current", "page");
      expect((await current.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(
        header.getByRole("navigation").locator("[aria-current]"),
      ).toHaveCount(1);
      if (process.env.SHELL_EVIDENCE)
        await page.screenshot({
          path:
            "evidence/round2/foundation/feed-" +
            role +
            "-" +
            testInfo.project.name +
            ".png",
        });
    },
  );
}
