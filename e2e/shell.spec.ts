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
      if (width < 1160) {
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await toggle.press("Enter");
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
      }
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
      ).toBe(61);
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
  const nav = header.getByRole("navigation");
  const catalog = header.getByRole("link", { name: "Каталог курсов" });
  await toggle.click();
  await expect(nav).toBeVisible();
  // Two consecutive resizes can land in one frame and skip desktop navigation.
  await page.setViewportSize({ width: 1160, height: 640 });
  await expect(toggle).toBeHidden();
  await expect(catalog).toBeFocused();
  await page.setViewportSize({ width: 320, height: 480 });
  await expect(toggle).toBeFocused();
  await expect(nav).toBeHidden();
  await toggle.click();
  await catalog.click();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/profile\/documents$/);
  await expect(page.getByRole("complementary").first()).toBeVisible();
  await expect(nav).toBeHidden();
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
  await expect(
    header.getByRole("button", { name: "Повторить проверку сессии" }),
  ).toHaveAccessibleDescription("Сбой сессии");
  await header
    .getByRole("button", { name: "Повторить проверку сессии" })
    .press("Enter");
  await expect(header.getByRole("link", { name: "Мой профиль" })).toBeFocused();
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
    "В шапке нет ссылки на ленту для роли " + role,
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
      const nav = header.getByRole("navigation", { name: "Основное меню" });
      await expect(nav).toBeVisible();
      await expect(nav.getByRole("link", { name: "Объявления" })).toHaveCount(
        0,
      );
      await expect(nav.locator("[aria-current]")).toHaveCount(0);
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

test("Вход сохраняет данные, показывает ошибку и даёт крупные ссылки", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Почта").fill("anna@example.test");
  await page.locator("#password").fill("password");
  await page.locator("#password").press("Enter");
  const error = page
    .getByRole("alert")
    .filter({ hasText: "Проверьте почту и пароль." });
  await expect(error).toBeInViewport();
  await expect(page.getByLabel("Почта")).toHaveValue("anna@example.test");
  await expect(page.locator("#password")).toHaveValue("password");
  for (const name of ["Забыли пароль?", "Нет аккаунта?"]) {
    const rect = await page.getByRole("link", { name }).boundingBox();
    expect(rect!.height).toBeGreaterThanOrEqual(44);
  }
});

test("Документы отмечены в навигации профиля при переходе и возврате", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  const nav = page.getByRole("navigation", { name: "Личный кабинет" });
  await expect(nav.getByRole("link", { name: "Документы" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const originalNav = await nav.elementHandle();
  await nav.getByRole("link", { name: "Редактировать данные" }).press("Enter");
  await expect(page).toHaveURL(/\/profile$/);
  expect(await originalNav!.evaluate((nav) => nav.isConnected)).toBe(true);
  await page.goBack();
  await expect(nav.getByRole("link", { name: "Документы" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("Управление открывает преподавателей, Назад возвращает в каталог", async ({
  page,
}) => {
  await mockSession(page, 3, "documents-admin");
  await page.goto("/catalog/all");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  const toggle = banner.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await banner.getByRole("link", { name: "Управление" }).click();
  await expect(page).toHaveURL(/\/admin\/teachers$/);
  const nav = page.getByRole("navigation", { name: "Управление" });
  await expect(
    nav.getByRole("link", { name: "Преподаватели" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("main").getByText("Тут пока ничего нет"),
  ).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
});

test("Документы → каталог → Мои курсы администратора после отказа студенту", async ({
  page,
  browser,
}) => {
  const student = await browser.newPage({
    baseURL: "http://127.0.0.1:" + (process.env.PORT || 3411),
  });
  try {
    await mockSession(student, 1);
    await student.goto("/catalog/created");
    await expect(
      student.getByText("Раздел доступен преподавателям и администраторам."),
    ).toBeVisible();
  } finally {
    await student.close();
  }
  await page.goto("/api/documents-qa");
  const header = page.getByRole("banner");
  await header.getByRole("link", { name: "Лотос" }).click();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  const toggle = header.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await expect(header.getByRole("link", { name: "Управление" })).toBeVisible();
  await header.getByRole("link", { name: "Мои курсы" }).click();
  await expect(
    page.getByRole("link", { name: "Создать черновик" }),
  ).toBeVisible();
});

test("При смене режима меню фокус остаётся на навигации", async ({ page }) => {
  await mockSession(page, 3, "documents-admin");
  await page.setViewportSize({ width: 1159, height: 720 });
  await page.goto("/catalog/all");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  const toggle = header.getByLabel("Меню", { exact: true });
  await toggle.press("Enter");
  const link = header.getByRole("link", { name: "Мои курсы" });
  await link.focus();
  await page.setViewportSize({ width: 1160, height: 720 });
  await expect(link).toBeFocused({ timeout: 2500 });
  await page.setViewportSize({ width: 1159, height: 720 });
  await expect(toggle).toBeFocused({ timeout: 2500 });
  await expect(header.getByRole("navigation")).toBeHidden();
});

test("Прямой вход студента в управление преподавателями показывает отказ", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.goto("/admin/teachers");
  await expect(
    page.getByText("Управление доступно только администраторам."),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Управление" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "В каталог курсов" }).click();
  await expect(page).toHaveURL(/\/catalog\/all$/);
});

test("Студент открывает вторую страницу курсов и возвращается на первую", async ({
  page,
}) => {
  await mockSession(page, 1, "student-pages");
  await page.goto("/catalog/my");
  await page
    .getByRole("button", { name: "Страница 2" })
    .press("Enter", { timeout: 10000 });
  await expect(page).toHaveURL(/\/catalog\/my\?p=2$/);
  await expect(
    page.getByText("Семинар 21", { exact: true }).first(),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByText("Семинар 1", { exact: true }).first(),
  ).toBeVisible();
});

test("Возврат в пустой каталог и сброс безрезультатного поиска", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  const toggle = banner.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await banner.getByRole("link", { name: "Мои курсы" }).click();
  await expect(
    page.getByRole("link", { name: "Создать черновик" }),
  ).toBeVisible();
  await banner.getByRole("link", { name: "Лотос" }).click();
  await expect(page.getByText("В каталоге пока нет курсов.")).toBeVisible({
    timeout: 4000,
  });
  const search = page.getByRole("searchbox");
  await search.fill("zzzzzzzz");
  await expect(
    page.getByText("По вашему запросу ничего не найдено."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Сбросить поиск" }).press("Enter");
  await expect(search).toHaveValue("");
  await expect(page).toHaveURL(/\/catalog\/all$/);
  await expect(page.getByText("В каталоге пока нет курсов.")).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("zzzzzzzz");
  await expect(
    page.getByRole("link", { name: "Сбросить поиск" }),
  ).toBeVisible();
});

test("Прогресс различает одноимённые курсы и отмечает текущий адрес", async ({
  page,
  hasTouch,
}) => {
  await mockSession(page, 2, "progress-sidebar");
  await page.goto("/progress/42");
  const sidebar = page.getByRole("complementary");
  const select = sidebar.getByRole("combobox", { name: "Курс" });
  if (hasTouch) {
    await expect(select).toBeVisible();
    await sidebar.locator(".text-field").tap();
    const option = sidebar.getByRole("option", { name: /№43$/ });
    await expect(option).toBeInViewport();
    await option.tap();
  } else await sidebar.locator('a[href="/progress/43"]').click();
  await expect(page).toHaveURL(/\/progress\/43$/);
  if (hasTouch) await expect(sidebar.locator(".text-field")).toContainText("№43");
  else
    await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute(
      "href",
      "/progress/43",
    );
  await page.goBack();
  await expect(page).toHaveURL(/\/progress\/42$/);
  if (hasTouch) await expect(sidebar.locator(".text-field")).toContainText("№42");
  else
    await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute(
      "href",
      "/progress/42",
    );
});
