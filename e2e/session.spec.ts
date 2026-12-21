import { test, expect, mockSession } from "./fixtures";

for (const status of [401, 403]) {
  test(`профиль ${status} — ротация только при 401`, async ({ page }) => {
    await mockSession(page, 2);
    let rotations = 0;
    await page.route("**/api/auth/refresh", (route) => {
      rotations++;
      return route.fulfill({
        json: { access_token: "new-access", refresh_token: "new-refresh" },
      });
    });
    await page.route("**/api/users/profile", (route) =>
      route.request().headers().authorization === "Bearer new-access"
        ? route.fallback()
        : route.fulfill({ status, json: {} }),
    );
    await page.goto("/login");
    await expect(
      page.getByRole("banner").getByRole("link", {
        name: status === 401 ? "Мой профиль" : /Вход|Войти/,
      }),
    ).toBeVisible();
    expect(rotations).toBe(status === 401 ? 1 : 0);
    expect(
      (await page.context().cookies()).find((c) => c.name === "refresh_token")
        ?.value,
    ).toBe(status === 401 ? "new-refresh" : "refresh_token-test");
  });
}

test("две вкладки с истёкшим access используют одну ротацию", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await context.clearCookies({ name: "access_token" });
  let rotations = 0;
  await context.route("**/api/auth/refresh", (route) => {
    rotations++;
    return route.fulfill({
      json: { access_token: "new-access", refresh_token: "new-refresh" },
    });
  });
  await context.route("**/api/users/profile", (route) =>
    route.fulfill({
      json: {
        id: 1,
        email: "anna@example.test",
        role_id: 1,
        first_name: "Анна",
        last_name: "Лотова",
        created_at: "2026-01-01T00:00:00Z",
      },
    }),
  );
  const pages = [page, await context.newPage()];
  await Promise.all(
    pages.map(async (tab) => {
      await tab.goto("/login");
      await expect(
        tab.getByRole("link", { name: "Мой профиль" }),
      ).toBeVisible();
    }),
  );
  expect(rotations).toBe(1);
});

test("отклонённый refresh завершает сессию", async ({ page }) => {
  await mockSession(page, 1);
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.route("**/api/auth/refresh", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.goto("/login");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Вход" }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).filter((c) =>
      ["role", "access_token", "refresh_token"].includes(c.name),
    ),
  ).toEqual([]);
});

test("закрытая страница с refresh без access восстанавливается до SSR", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.context().clearCookies({ name: "access_token" });
  await page.route("**/api/auth/refresh", (route) =>
    route.fulfill({
      json: { access_token: "new-access", refresh_token: "new-refresh" },
    }),
  );
  await page.goto("/catalog/all");
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  await expect(page).toHaveURL(/\/catalog\/all$/);
});

test("посторонняя cookie не ломает проверку профиля", async ({ page }) => {
  await mockSession(page, 2);
  await page.context().addCookies([
    {
      name: "unrelated",
      value: "100%",
      url: `http://127.0.0.1:${process.env.PORT || 3411}`,
    },
  ]);
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
});

test("ошибка сервера при ротации сохраняет refresh для повтора", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.route("**/api/auth/refresh", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/login");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Вход" }),
  ).toBeVisible();
  expect(
    (await page.context().cookies()).find((c) => c.name === "refresh_token")
      ?.value,
  ).toBe("refresh_token-test");
});

test("запоздалый 401 не повторяет запрос от лица другой сессии", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  let attempts = 0;
  await page.route("**/api/users/profile", async (route) => {
    attempts++;
    if (attempts > 1) return route.fallback();
    await context.addCookies(
      ["access_token", "refresh_token", "lotos_session"].map((name) => ({
        name,
        value: "second-login",
        url: page.url(),
      })),
    );
    await route.fulfill({ status: 401, json: {} });
  });
  await page.goto("/login");
  await expect(
    page.getByRole("banner").getByRole("link", { name: /Вход|Мой профиль/ }),
  ).toBeVisible();
  expect(attempts).toBe(1);
  expect(
    (await context.cookies()).find((c) => c.name === "refresh_token")?.value,
  ).toBe("second-login");
});
