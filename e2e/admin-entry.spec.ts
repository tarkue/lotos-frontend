import { expect, mockSession, test } from "./fixtures";

test("Прямой вход в управление открывает преподавателей", async ({ page }) => {
  await mockSession(page, 3, "documents-admin");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/teachers$/);
  await expect(
    page
      .getByRole("navigation", { name: "Управление" })
      .getByRole("link", { name: "Преподаватели" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("main").getByText("Тут пока ничего нет"),
  ).toBeVisible();
});

test.describe("Сервер проверяет доступ в управление до гидратации", () => {
  test.use({ javaScriptEnabled: false });

  test("Роль администратора из профиля достаточна без cookie роли", async ({
    page,
    context,
  }) => {
    await mockSession(page, 3, "documents-admin");
    await context.clearCookies({ name: "role" });
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/teachers$/);
    await expect(
      page.getByRole("main").getByText("Тут пока ничего нет"),
    ).toBeVisible();
  });

  for (const [role, token] of [
    [1, "access_token-test"],
    [2, "documents-teacher"],
  ] as const) {
    test(`Роль ${role} с неверной cookie администратора возвращается в каталог`, async ({
      page,
      context,
      baseURL,
    }) => {
      await mockSession(page, role, token);
      await context.addCookies([{ name: "role", value: "3", url: baseURL! }]);
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/catalog\/all$/);
      await expect(
        page.getByRole("heading", { name: "Каталог курсов" }),
      ).toBeVisible();
      await expect(
        page.getByText("Преподаватели", { exact: true }),
      ).toHaveCount(0);
    });
  }
});

for (const expired of [false, true]) {
  test(`Вход в управление без сессии — ${expired ? "истёкший токен" : "гость"}`, async ({
    page,
    context,
    baseURL,
  }) => {
    if (expired) {
      await context.addCookies([
        { name: "role", value: "3", url: baseURL! },
        { name: "access_token", value: "expired", url: baseURL! },
      ]);
    }
    await page.goto("/admin");
    await expect(page).toHaveURL(
      expired ? /\/login\?reason=session$/ : /\/login$/,
    );
    await expect(page.getByLabel("Почта")).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Управление" }),
    ).toHaveCount(0);
  });
}
