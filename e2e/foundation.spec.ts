import { test, expect, organization } from "./fixtures";

test("неизвестный домен, повтор и отказ во входе", async ({ page }) => {
  await page.route("**/api/organization", (route) =>
    route.fulfill({ json: organization }),
  );
  await page.route(
    "**/api/organization",
    (route) =>
      route.fulfill({
        status: 404,
        json: { detail: "Unknown organization domain" },
      }),
    { times: 1 },
  );
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.goto("/login");
  await expect(
    page.getByRole("alert").filter({ hasText: "адрес" }),
  ).toBeVisible();
  await expect(page.getByLabel("Почта")).toHaveCount(0);
  await page.getByRole("button", { name: "Повторить" }).press("Enter");
  await expect(
    page.getByText(organization.name, { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Почта")).toBeFocused();
  await page.getByLabel("Почта").fill("anna@example.test");
  await page.locator("#password").fill("password");
  await page.locator("#password").press("Enter");
  await expect(page.getByText("Проверьте почту и пароль.")).toBeVisible();
});

test("вход открывает каталог с ролью из профиля", async ({ page }) => {
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({
      json: { access_token: "signed-in", refresh_token: "rotating" },
    }),
  );
  await page.route("**/api/users/profile", (route) => {
    expect(route.request().headers().authorization).toBe("Bearer signed-in");
    return route.fulfill({
      json: {
        id: 1,
        email: "anna@example.test",
        role_id: 2,
        first_name: "Анна",
        last_name: "Лотова",
        created_at: "2026-01-01T00:00:00Z",
      },
    });
  });
  await page.goto("/login");
  await page.getByLabel("Почта").fill("anna@example.test");
  await page.locator("#password").fill("password");
  await page.locator("#password").press("Enter");
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  expect(
    (await page.context().cookies()).find((c) => c.name === "role")?.value,
  ).toBe("2");
});

test("сеть и длинное имя организации", async ({ page }) => {
  await page.route("**/api/organization", (route) =>
    route.fulfill({
      json: { ...organization, name: "Щ".repeat(160) },
    }),
  );
  await page.route("**/api/organization", (route) => route.abort(), {
    times: 1,
  });
  await page.goto("/login");
  await expect(page.getByText(/Проверьте подключение/)).toBeVisible();
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByLabel("Почта")).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("фокус, связи ошибок и навигация шапки", async ({ page }) => {
  await page.goto("/login");
  const email = page.locator("#email");
  await email.fill("bad");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(
    "Неправильно написана электронная почта",
  );
  await expect(email.locator("..")).toHaveCSS(
    "outline-color",
    "rgb(29, 78, 216)",
  );
  await expect(page.locator("header a button")).toHaveCount(0);
  await email.press("Tab");
  await expect(page.locator("#password")).toBeFocused();
  await page.locator("#password").press("Tab");
  const forgot = page.getByRole("link", { name: "Забыли пароль?" });
  await expect(forgot).toBeFocused();
  await expect(forgot).toHaveCSS("outline-color", "rgb(29, 78, 216)");
  await expect(forgot).toHaveCSS("outline-width", "2px");
});

test("отказ профиля после входа не открывает каталог", async ({ page }) => {
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({
      json: { access_token: "signed-in", refresh_token: "rotating" },
    }),
  );
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({
      status: 403,
      json: { detail: "Organization membership required" },
    }),
  );
  await page.goto("/login");
  await page.getByLabel("Почта").fill("anna@example.test");
  await page.locator("#password").fill("password");
  await page.locator("#password").press("Enter");
  await expect(
    page.getByText("Недостаточно прав для этого действия."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await page.locator("#email").fill("b@example.test");
  await expect(
    page.getByText("Недостаточно прав для этого действия."),
  ).toHaveCount(0);
});

test("SSR передаёт домен организации только доверенному API", async ({
  request,
}) => {
  const response = await request.get("/catalog/all", {
    headers: {
      Host: "campus.example.test",
      "X-Forwarded-Host": "unrelated.example.test",
    },
  });
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("Осенний семестр");
});
