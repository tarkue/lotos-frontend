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

test("ошибка сервера при ротации исключает повторное использование refresh", async ({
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
  ).toBeUndefined();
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

test("просроченный access в cookie восстанавливается до SSR", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await context.addCookies([
    {
      name: "access_token",
      value: "expired",
      url: `http://127.0.0.1:${process.env.PORT || 3411}`,
    },
  ]);
  await page.route("**/api/users/profile", (route) =>
    route.request().headers().authorization === "Bearer expired"
      ? route.fulfill({ status: 401, json: {} })
      : route.fallback(),
  );
  await page.route("**/api/auth/refresh", (route) =>
    route.fulfill({
      json: { access_token: "new-access", refresh_token: "new-refresh" },
    }),
  );
  await page.goto("/catalog/all");
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  expect(
    (await context.cookies()).find((c) => c.name === "refresh_token")?.value,
  ).toBe("new-refresh");
});

test("старый профиль не перезаписывает роль другой вкладки", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await page.route("**/api/users/profile", async (route) => {
    await context.addCookies([
      { name: "role", value: "2", url: page.url() },
      { name: "lotos_session", value: "next", url: page.url() },
    ]);
    await route.fallback();
  });
  await page.goto("/login");
  await expect(
    page.getByRole("banner").getByRole("link", { name: /Вход|Мой профиль/ }),
  ).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === "role")?.value).toBe(
    "2",
  );
});

test("без Web Locks одноразовый refresh не отправляется небезопасно", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await page.context().clearCookies({ name: "access_token" });
  let attempts = 0;
  await page.route("**/api/auth/refresh", (route) => {
    attempts++;
    return route.fulfill({ status: 401, json: {} });
  });
  await page.goto("/login");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Вход" }),
  ).toBeVisible();
  expect(attempts).toBe(0);
});

test("выход очищает обе вкладки до ответа сервера", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await page.goto("/profile");
  const logout = page.getByRole("button", { name: "Выйти из аккаунта" });
  await expect(logout).toBeVisible();
  const second = await context.newPage();
  await second.goto("/login");
  await expect(second.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/auth/logout", async (route) => {
    await wait;
    await route.fulfill({ json: { message: "Successfully logged out" } });
  });
  const sent = page.waitForRequest("**/api/auth/logout");
  await logout.click();
  await sent;
  try {
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      second.getByRole("banner").getByRole("link", { name: "Вход" }),
    ).toBeVisible();
    expect(
      (await context.cookies()).filter((c) =>
        ["access_token", "refresh_token", "role"].includes(c.name),
      ),
    ).toEqual([]);
  } finally {
    release();
  }
});

test("старая вкладка не отправляет PUT с чужим токеном до доставки события", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await page.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined }),
  );
  await page.goto("/profile");
  await expect(
    page.getByRole("link", { name: "Мой профиль", exact: true }).first(),
  ).toBeVisible();
  await page.locator("#patronymic").fill("Ивановна");
  const writes: string[] = [];
  await page.route("**/api/users/me", (route) => {
    writes.push(route.request().headers().authorization);
    return route.fulfill({ json: {} });
  });
  const second = await context.newPage();
  await second.route("**/api/auth/login", (route) =>
    route.fulfill({
      json: { access_token: "signed-in", refresh_token: "second-refresh" },
    }),
  );
  await second.goto("/login");
  await second.getByLabel("Почта").fill("second@example.test");
  await second.locator("#password").fill("password");
  await second.locator("#password").press("Enter");
  await expect(second).toHaveURL(/\/catalog\/all$/);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect
    .poll(() =>
      writes.length
        ? "sent"
        : page
            .locator("#first_name")
            .inputValue()
            .catch(() => ""),
    )
    .toBe("Борис");
  expect(writes).toEqual([]);
});

test("потерянный ответ ротации не приводит к повтору", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await context.clearCookies({ name: "access_token" });
  let attempts = 0;
  await page.route("**/api/auth/refresh", (route) => {
    attempts++;
    return route.abort("connectionreset");
  });
  await page.goto("/catalog/all");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Вход" }),
  ).toBeVisible();
  expect(attempts).toBe(1);
  expect(
    (await context.cookies()).some((c) => c.name === "refresh_token"),
  ).toBe(false);
});

test("выход во время ротации отзывает новый refresh", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await page.goto("/profile");
  const logout = page.getByRole("button", { name: "Выйти из аккаунта" });
  await expect(logout).toBeVisible();
  const other = await context.newPage();
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await other.route("**/api/users/profile", (route) =>
    route.request().headers().authorization === "Bearer access_token-test"
      ? route.fulfill({ status: 401, json: {} })
      : route.continue(),
  );
  await other.route("**/api/auth/refresh", async (route) => {
    await wait;
    await route.fulfill({
      json: { access_token: "new-access", refresh_token: "new-refresh" },
    });
  });
  const rotating = other.waitForRequest("**/api/auth/refresh");
  await other.goto("/login");
  await rotating;
  const sent = page.waitForRequest("**/api/auth/logout");
  await logout.click();
  release();
  expect((await sent).postDataJSON()).toEqual({ refresh_token: "new-refresh" });
  await expect(page).toHaveURL(/\/login$/);
});

test("роль без токенов открывает публичный каталог", async ({
  page,
  context,
}) => {
  await mockSession(page, 1);
  await context.clearCookies({ name: /^(access|refresh)_token$/ });
  await page.goto("/catalog/all");
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
});
