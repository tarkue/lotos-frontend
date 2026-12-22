import { test, expect, mockSession } from "./fixtures";
const path = "/admin/organizations";
test("организация, домен и роль для выбранного ID", async ({ page }) => {
  await page.goto("/api/organizations-qa");
  await expect(
    page.getByText("Школа Лотос", { exact: false }).first(),
  ).toBeVisible();
  const target = page.getByLabel("ID организации");
  await target.fill("12");
  await target.press("Enter");
  await expect(page.getByRole("heading", { name: /ID 12/ })).toBeVisible();
  await page.getByText("Новая организация", { exact: true }).click();
  await page.getByLabel("Название организации").fill("Лицей");
  const create = page
    .locator("details")
    .filter({ hasText: "Новая организация" });
  await create.getByLabel("Домен без").fill("school.test");
  await create.getByRole("button").click();
  await expect(page.getByRole("heading", { name: /Лицей.*42/ })).toBeVisible();
  await expect(target).toHaveValue("42");
  await expect(create.getByLabel("Домен без")).toHaveValue("");
  await page.getByText("Добавить домен", { exact: true }).click();
  const domain = page.locator("details").filter({ hasText: "Добавить домен" });
  await domain.getByLabel("Домен без").fill("school..test");
  await domain.getByRole("button").click();
  await expect(page.getByText(/Проверьте домен/)).toBeVisible();
  await domain.getByLabel("Домен без").fill("taken.test");
  await domain.getByRole("button").click();
  await expect(page.getByText("Домен уже зарегистрирован.")).toBeVisible();
  await domain.getByLabel("Домен без").fill("campus.test");
  await domain.getByRole("button").click();
  await expect(page.getByText(/campus.test добавлен.*42/)).toBeVisible();
  await expect(domain.getByLabel("Домен без")).toHaveValue("");
  await page.getByText("Назначить роль участнику").click();
  await page.getByLabel("ID пользователя").fill("57");
  await page.getByRole("combobox", { name: "Роль" }).selectOption("teacher");
  const request = page.waitForRequest("**/admin/tenants/42/members/57");
  await page.getByRole("button", { name: "Назначить роль" }).click();
  expect((await request).method()).toBe("PUT");
  expect((await request).postDataJSON()).toEqual({ role: "teacher" });
  await expect(page.getByText(/57 · Преподаватель/)).toBeVisible();
  await expect(page.getByLabel("ID пользователя")).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "Роль" })).toHaveValue("");
  const draft = page.getByLabel("Название организации");
  await draft.fill("Черновик");
  await page.getByRole("button", { name: "Обновить данные" }).click();
  await expect(page.getByText("Добавить домен")).toBeVisible();
  await expect(draft).toHaveValue("Черновик");
  await page.getByRole("button", { name: "Моя организация" }).click();
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
  await expect(draft).toHaveValue("Черновик");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("подписка сохраняет ревизию и даты, конфликт требует обновления", async ({
  page,
}, info) => {
  await page.goto("/api/organizations-qa");
  const id = info.project.name === "mobile" ? 203 : 204;
  const open = async (n: number) => {
    await page.getByLabel("ID организации").fill(String(n));
    await page.getByRole("button", { name: "Открыть", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: new RegExp("ID " + n) }),
    ).toBeVisible();
    await page.getByText("Тариф и срок подписки").click();
  };
  await open(id);
  await page.getByLabel("Окончание").fill("2025-01-01T11:00");
  const save = page.getByRole("button", { name: "Сохранить подписку" });
  await save.click();
  await expect(page.getByText(/позже начала/)).toBeVisible();
  await page.getByLabel("Окончание").fill("");
  await page.getByLabel("Состояние").selectOption("suspended");
  await page.getByRole("combobox", { name: "Тариф" }).selectOption("Pro");
  const request = page.waitForRequest(
    (r) => r.url().endsWith("/subscription") && r.method() === "PUT",
  );
  await save.click();
  expect((await request).method()).toBe("PUT");
  expect((await request).postDataJSON()).toEqual({
    expected_revision: expect.any(Number),
    plan: "Pro",
    status: "suspended",
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: null,
  });
  await expect(page.getByText(/Лимит превышен/)).toBeVisible();
  const url = "/api/admin/tenants/" + id + "/subscription";
  const headers = { Authorization: "Bearer documents-admin" };
  const current = await (await page.request.get(url, { headers })).json();
  const external = await page.request.put(url, {
    headers,
    data: {
      expected_revision: current.revision,
      plan: "Plus",
      status: "active",
      starts_at: current.starts_at,
      ends_at: null,
    },
  });
  expect(external.ok()).toBeTruthy();
  const updated = await external.json();
  await save.click();
  await expect(page.getByText(/Подписка изменилась/)).toBeVisible();
  await page.getByRole("button", { name: "Обновить данные" }).click();
  await expect(page.getByText(/Подписка изменилась/)).toHaveCount(0);
  await page.getByText("Тариф и срок подписки").click();
  await expect(page.getByRole("combobox", { name: "Тариф" })).toHaveValue(
    "Plus",
  );
  const retry = page.waitForRequest(
    (r) => r.url().endsWith(url) && r.method() === "PUT",
  );
  await save.click();
  expect((await retry).postDataJSON().expected_revision).toBe(updated.revision);
  await expect(page.getByText("Подписка сохранена.")).toBeVisible();
});
for (const role of [1, 2])
  test("роль " + role + " видит только свою подписку", async ({ page }) => {
    await mockSession(page, role);
    const requests: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/admin/tenants")) requests.push(r.url());
    });
    await page.goto(path);
    await expect(
      page.getByText(/Недостаточно прав для просмотра/),
    ).toBeVisible();
    await page.goto("/profile");
    await expect(page.getByText(/Действующий тариф/)).toBeVisible();
    await expect(page.getByText("Тариф и срок подписки")).toHaveCount(0);
    expect(requests).toEqual([]);
  });
test("отказ API убирает действия предыдущей организации", async ({ page }) => {
  await page.goto("/api/organizations-qa");
  await expect(page.getByText("Добавить домен")).toBeVisible();
  await page.getByLabel("ID организации").fill("403");
  await page.getByRole("button", { name: "Открыть", exact: true }).click();
  await expect(page.getByText(/Недостаточно прав для этого/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить" })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByText("Добавить домен")).toHaveCount(0);
});

test("повтор загрузки после 503 и смена цели с клавиатуры", async ({
  page,
}) => {
  let unavailable = true;
  await page.route("**/admin/tenants/1/subscription", (route) =>
    unavailable
      ? route.fulfill({ status: 503, json: { detail: "Unavailable" } })
      : route.continue(),
  );
  await page.goto("/api/organizations-qa");
  await expect(page.getByText(/Сервис временно недоступен/)).toBeVisible();
  unavailable = false;
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText("Добавить домен")).toBeVisible();
  const input = page.getByLabel("ID организации");
  await input.fill("404");
  await input.press("Tab");
  await expect(
    page.getByRole("button", { name: "Открыть", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Организация не найдена.")).toBeVisible();
  await page.getByRole("button", { name: "Моя организация" }).click();
  await expect(page.getByText("Добавить домен")).toBeVisible();
  await expect(input).toHaveValue("");
});

test("пока идёт запись, цель заблокирована, отказ сервера не даёт подтверждения", async ({
  page,
}) => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/admin/tenants/1/domains", async (route) => {
    await pending;
    await route.fulfill({ status: 403, json: { detail: "Forbidden" } });
  });
  await page.goto("/api/organizations-qa");
  await page.getByText("Добавить домен").click();
  await page
    .getByLabel("Домен без")
    .filter({ visible: true })
    .fill("campus.test");
  await page.getByRole("button", { name: "Привязать домен" }).click();
  try {
    await expect(page.getByLabel("ID организации")).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Обновить данные" }),
    ).toBeDisabled();
  } finally {
    finish();
  }
  await expect(page.getByText(/Недостаточно прав для этого/)).toBeVisible();
  await expect(page.getByText(/campus.test добавлен/)).toHaveCount(0);
  await expect(page.getByLabel("ID организации")).toBeEnabled();
});
