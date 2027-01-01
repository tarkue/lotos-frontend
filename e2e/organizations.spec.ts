import { chooseOption } from "./select";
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
  const create = page.getByRole("form", { name: "Новая организация" });
  await create.getByLabel("Домен без").fill("school.test");
  await create.getByRole("button").click();
  await expect(page.getByRole("heading", { name: /Лицей.*42/ })).toBeVisible();
  await expect(target).toHaveValue("42");
  await expect(create.getByLabel("Домен без")).toHaveValue("");
  await page.getByText("Добавить домен", { exact: true }).click();
  const domain = page.getByRole("form", { name: "Добавить домен" });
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
  await page.getByRole("radio", { name: "Преподаватель" }).press("Space");
  const request = page.waitForRequest("**/admin/tenants/42/members/57");
  await page.getByRole("button", { name: "Назначить роль", exact: true }).click();
  expect((await request).method()).toBe("PUT");
  expect((await request).postDataJSON()).toEqual({ role: "teacher" });
  await expect(page.getByText(/57 · Преподаватель/)).toBeFocused();
  await expect(page.getByLabel("ID пользователя")).toHaveValue("");
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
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
  await chooseOption(page.getByLabel("Состояние"), "Приостановить");
  await chooseOption(page.getByRole("combobox", { name: "Тариф" }), "Pro");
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
  await expect(page.getByText(/Подписка изменилась/)).toBeFocused();
  await page.getByRole("button", { name: "Обновить данные" }).click();
  await expect(page.getByText(/Подписка изменилась/)).toHaveCount(0);
  await page.getByText("Тариф и срок подписки").click();
  await expect(page.locator('input[name="plan"]')).toHaveValue(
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
  await expect(
    page.getByRole("button", { name: "Моя организация" }),
  ).toBeInViewport({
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
  await expect(input).toHaveAccessibleDescription(
    /Организация ID 404 не найдена/,
  );
  await page.getByRole("button", { name: "Изменить ID" }).click();
  await expect(input).toBeFocused();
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
    const trigger = page.getByRole("button", {
      name: "Добавить домен",
      exact: true,
    });
    const form = page.getByRole("form", { name: "Добавить домен" });
    await expect(trigger).toHaveAttribute("aria-disabled", "true");
    await expect(trigger).toBeDisabled();
    expect(
      await trigger.evaluate((button) => button.matches(":disabled")),
    ).toBe(true);
    await trigger.evaluate((button) => button.focus());
    await expect(trigger).not.toBeFocused();
    const role = page.getByRole("button", { name: "Назначить роль участнику" });
    const rolePanel = page.locator(
      `[id="${await role.getAttribute("aria-controls")}"]`,
    );
    await expect(rolePanel).toHaveAttribute("hidden", "");
    await rolePanel.dispatchEvent("beforematch");
    await expect(role).toHaveAttribute("aria-expanded", "false");
    // A disabled fieldset prevents keyboard focus. Target the handlers directly
    // and exercise activation separately, since synthetic Enter has no default action.
    for (const key of ["Enter", "Escape"]) {
      await trigger.dispatchEvent("keydown", { key });
      if (key === "Enter") await trigger.dispatchEvent("click");
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(form).toBeVisible();
      await expect(form.getByLabel("Домен без")).toHaveValue("campus.test");
    }
    await expect(
      page.getByRole("button", { name: "Обновить данные" }),
    ).toBeDisabled();
  } finally {
    finish();
  }
  await expect(page.getByText(/Недостаточно прав для этого/)).toBeFocused();
  await expect(page.getByText(/campus.test добавлен/)).toHaveCount(0);
  await expect(page.getByLabel("ID организации")).toBeEnabled();
});

test("ID принимается только целиком, без округления и экспоненты", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
  const input = page.getByLabel("ID организации");
  for (const invalid of ["1e2", "0", "-7", "2.1", "2147483648"]) {
    await input.fill(invalid);
    await input.press("Enter");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toBeFocused();
    await expect(
      page.getByRole("heading", { name: /Школа Лотос/ }),
    ).toBeVisible();
  }
  await input.fill("24");
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: /ID 24/ })).toBeVisible();
  await page.getByText("Назначить роль участнику").click();
  const user = page.getByLabel("ID пользователя");
  await user.fill("1e2");
  await page.getByRole("radio", { name: "Ученик" }).press("Space");
  await page.getByRole("button", { name: "Назначить роль", exact: true }).click();
  await expect(user).toHaveAttribute("aria-invalid", "true");
  await user.fill("404");
  await page.getByRole("button", { name: "Назначить роль", exact: true }).click();
  await expect(user).toHaveAccessibleDescription(/Пользователь не найден/);
  await expect(user).toHaveValue("404");
  await user.fill("57");
  await page.getByRole("button", { name: "Назначить роль", exact: true }).click();
  await expect(page.getByText(/57 · Ученик.*24/)).toBeVisible();
});

test("управление из шапки, выбор организации и возврат через историю", async ({
  page,
}) => {
  await mockSession(page, 3, "documents-admin");
  await page.goto("/catalog/all");
  const header = page.getByRole("banner");
  const menu = header.getByLabel("Меню", { exact: true });
  if ((page.viewportSize()?.width ?? 0) < 1160) await menu.click();
  await header.getByRole("link", { name: "Управление" }).click();
  await expect(page).toHaveURL("/admin/teachers");
  const nav = page.getByRole("navigation", { name: "Управление", exact: true });
  const link = nav.getByRole("link", { name: "Организации" });
  await link.press("Enter");
  await expect(link).toHaveAttribute("aria-current", "page");
  const input = page.getByLabel("ID организации");
  await input.fill("24");
  await input.press("Enter");
  const heading = page.getByRole("heading", { name: /ID 24/ });
  await expect(heading).toBeVisible();
  await nav.getByRole("link", { name: "Запросы документов" }).click();
  await expect(page).toHaveURL("/admin/documents");
  await page.goBack();
  await expect(heading).toBeVisible();
  await expect(input).toHaveValue("24");
  await expect(link).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Моя организация" }).click();
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
});

test("ввод новой цели исключает запись в старую, отмена сохраняет домен", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const summary = page.getByRole("button", { name: "Добавить домен", exact: true });
  await summary.press("Enter");
  const form = page.getByRole("form", { name: "Добавить домен" });
  const domain = form.getByLabel("Домен без");
  await domain.fill("extra.example.test");
  await domain.press("Escape");
  await expect(summary).toBeFocused();
  await summary.press("Enter");
  await expect(domain).toHaveValue("extra.example.test");
  const input = page.getByLabel("ID организации");
  await input.fill("24");
  await expect(
    page.locator('form[aria-label="Добавить домен"] button[type=submit]'),
  ).toBeDisabled();
  await input.press("Enter");
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(domain).toHaveValue("extra.example.test");
  await expect(form.getByRole("button")).toBeEnabled();
  await input.fill("24");
  await input.press("Enter");
  await confirm.getByRole("button", { name: "Не сохранять" }).click();
  await expect(page.getByRole("heading", { name: /ID 24/ })).toBeVisible();
  await summary.click();
  await expect(domain).toHaveValue("");
});

test("длинное название, период и формы помещаются на всех ширинах", async ({
  page,
}) => {
  await mockSession(page, 3, "documents-admin");
  await page.route("**/api/organization", (route) =>
    route.fulfill({
      json: {
        id: 1,
        name: "Лицей" + "А".repeat(154),
        plan: "Plus",
        features: { lecture_summaries: true, theme_versions: true },
      },
    }),
  );
  await page.goto(path);
  await expect(page.getByRole("heading", { name: /Лицей/ })).toBeVisible();
  for (const text of [
    "Тариф и срок подписки",
    "Добавить домен",
    "Назначить роль участнику",
    "Новая организация",
  ])
    await page.getByText(text, { exact: true }).click();
  for (const width of [320, 390, 768, 1024, 1159, 1160, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(
      page.getByRole("navigation", { name: "Управление", exact: true }),
    ).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    const overflow = await page
      .locator("main button, main input:not([type=hidden], [role=combobox]), main .text-field:has([role=combobox])")
      .evaluateAll((controls) =>
        controls
          .filter((node) => {
            const target =
              node instanceof HTMLInputElement
                ? node.type === "radio"
                  ? node.labels?.[1]
                  : node.parentElement
                : node;
            const rect = (target ?? node).getBoundingClientRect();
            return (
              rect.width &&
              (rect.left < 0 ||
                rect.right > innerWidth + 1 ||
                rect.height < 43 ||
                (node.scrollWidth > node.clientWidth + 1 &&
                  node.tagName === "BUTTON"))
            );
          })
          .map((node) => node.outerHTML.slice(0, 130)),
      );
    expect(overflow, String(width)).toEqual([]);
    const id = page.getByLabel("ID организации");
    const button = page.getByRole("button", { name: "Открыть", exact: true });
    expect(
      Math.abs(
        (await id.locator("..").boundingBox())!.y -
          (await button.boundingBox())!.y,
      ),
    ).toBeLessThan(5);
  }
});

test("просроченная подписка и переполненное хранилище не обещают функции старшего тарифа", async ({
  page,
}, info) => {
  await page.goto("/api/organizations-qa");
  const id = page.getByLabel("ID организации");
  const school = info.project.name === "mobile" ? 516 : 515;
  const path = "/admin/tenants/" + school + "/subscription";
  const initial = page.waitForResponse(
    (r) => r.url().endsWith(path) && r.request().method() === "GET",
  );
  await id.fill(String(school));
  await id.press("Enter");
  const { revision } = await (await initial).json();
  await expect(
    page.getByRole("heading", { name: new RegExp("ID " + school) }),
  ).toBeVisible();
  await page.getByText("Тариф и срок подписки").click();
  await page.getByLabel("Начало").fill("2021-06-01T13:00");
  await page.getByLabel("Окончание").fill("2021-06-02T13:00");
  await chooseOption(page.getByRole("combobox", { name: "Тариф" }), "Pro");
  const response = page.waitForResponse(
    (r) => r.url().endsWith(path) && r.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "Сохранить подписку" }).click();
  const saved = await response;
  expect(saved.status()).toBe(200);
  expect((await saved.json()).revision).toBe(revision + 1);
  await expect(page.getByText("Подписка сохранена.")).toBeVisible();
  await expect(page.getByText("Подписка истекла")).toBeVisible();
  await expect(page.getByText(/Действующий тариф Default/)).toBeVisible();
  await expect(page.getByText(/Подписка Pro/)).toBeVisible();
  await expect(page.getByText(/Лимит превышен/)).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
});

test("чужая подписка в ответе не открывает формы и можно вернуться к своей", async ({
  page,
}) => {
  await page.route("**/admin/tenants/71/subscription", (route) =>
    route.fulfill({ json: { tenant_id: 72 } }),
  );
  await page.goto("/api/organizations-qa");
  const input = page.getByLabel("ID организации");
  await input.fill("71");
  await input.press("Enter");
  await expect(
    page.getByText(/Не удалось проверить организацию/),
  ).toBeVisible();
  await expect(page.getByText("Добавить домен")).toHaveCount(0);
  await page.getByRole("button", { name: "Моя организация" }).click();
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
});

test("ошибка аккаунта не перехватывает фокус и подтверждение не переезжает в другую школу", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const input = page.getByLabel("ID организации");
  await input.fill("24");
  await input.press("Enter");
  const card = page.getByRole("region", { name: "Организация ID 24" });
  await expect(card).toBeFocused();
  await card.getByRole("button", { name: "К роли участника" }).click();
  const user = page.getByLabel("ID пользователя");
  await expect(user).toBeFocused();
  await user.fill("404");
  const role = page.getByRole("radio", { name: "Преподаватель" });
  const submit = page.getByRole("button", {
    name: "Назначить роль",
    exact: true,
  });
  await expect(submit).toBeDisabled();
  await role.press("Space");
  await submit.click();
  await expect(user).toHaveAccessibleDescription(/Пользователь не найден.*404/);
  await expect(user).toBeFocused();
  await expect(role).toBeChecked();
  await input.fill("25");
  await expect(input).toBeFocused();
  await page.getByRole("button", { name: "Отменить ввод" }).click();
  await expect(input).toBeFocused();
  await user.fill("57");
  await submit.click();
  await expect(page.getByText(/57 · Преподаватель.*24/)).toBeVisible();
  await input.fill("25");
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: /ID 25/ })).toBeVisible();
  await page.getByRole("button", { name: "К роли участника" }).click();
  await expect(user).toHaveValue("");
  await expect(role).not.toBeChecked();
  await expect(page.getByText(/57 · Преподаватель/)).toHaveCount(0);
});

test("неверное подтверждение роли не сбрасывает введённые данные", async ({
  page,
}) => {
  await page.route("**/api/admin/tenants/1/members/57", (route) =>
    route.fulfill({ json: { user_id: 57, tenant_id: 24, role: "teacher" } }),
  );
  await page.goto("/api/organizations-qa");
  await page.getByRole("button", { name: "К роли участника" }).click();
  const user = page.getByLabel("ID пользователя");
  await user.fill("57");
  await page.getByRole("radio", { name: "Преподаватель" }).press("Space");
  await page
    .getByRole("button", { name: "Назначить роль", exact: true })
    .click();
  await expect(
    page.getByText(/Не удалось подтвердить назначение/),
  ).toBeVisible();
  await expect(user).toHaveValue("57");
  await expect(page.getByText(/57 · Преподаватель/)).toHaveCount(0);
});

test("пустой ID не блокирует возврат к действиям своей организации", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const field = page.getByLabel("ID организации");
  await field.press("Enter");
  await expect(field).toHaveAccessibleDescription(/целый ID/);
  await field.press("Escape");
  await expect(field).not.toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByRole("button", { name: "К роли участника" }),
  ).toBeEnabled();
});

test("Escape скрывает создание с кнопки и из поля, не стирая название", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const toggle = page.getByRole("button", { name: "Новая организация" });
  const name = page.getByLabel("Название организации");
  await toggle.press("Enter");
  await expect(name).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  await toggle.press("Enter");
  await name.fill("Лицей");
  await name.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.press("Enter");
  await expect(name).toHaveValue("Лицей");
});

test("загрузка чужой подписки не оставляет действия предыдущей школы", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/admin/tenants/707/subscription", async (route) => {
    await pending;
    await route.continue();
  });
  await page.goto("/api/organizations-qa");
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
  const target = page.getByLabel("ID организации");
  await target.fill("707");
  await target.press("Enter");
  try {
    await expect(page.getByText("Загружаем подписку…")).toBeVisible();
    await expect(page.getByText("Добавить домен")).toHaveCount(0);
    await target.fill("708");
    await target.press("Enter");
    await expect(page.getByRole("heading", { name: /ID 708/ })).toBeVisible();
  } finally {
    release();
  }
  await page.getByRole("button", { name: "К роли участника" }).click();
  await expect(page.getByText(/Организация ID 708. Новая роль/)).toBeVisible();
});

test("отказ на своей школе допускает повтор доступа без перезагрузки", async ({
  page,
}) => {
  await page.route(
    "**/admin/tenants/1/subscription",
    (route) => route.fulfill({ status: 403, json: { detail: "Forbidden" } }),
    { times: 1 },
  );
  await page.goto("/api/organizations-qa");
  await expect(page.getByText(/Недостаточно прав для этого/)).toBeVisible();
  await expect(page.getByText("Добавить домен")).toHaveCount(0);
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
});

test("при конфликте можно получить актуальную подписку прямо из формы", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const target = page.getByLabel("ID организации");
  await target.fill("409");
  await target.press("Enter");
  await expect(page.getByRole("heading", { name: /ID 409/ })).toBeVisible();
  await page.getByRole("button", { name: "К роли участника" }).click();
  const user = page.getByLabel("ID пользователя");
  await user.fill("57");
  await page.getByText("Добавить домен").click();
  const domain = page
    .getByRole("form", { name: "Добавить домен" })
    .getByLabel("Домен без");
  await domain.fill("keep.test");
  const title = page.getByText("Тариф и срок подписки");
  await title.click();
  const plan = page.getByRole("combobox", { name: "Тариф" });
  await chooseOption(plan, "Pro");
  await page.getByRole("button", { name: "Сохранить подписку" }).click();
  await expect(page.getByText(/Подписка изменилась/)).toBeFocused();
  const reload = page.getByRole("button", { name: "Обновить подписку" });
  await reload.click();
  await page.getByRole("button", { name: "Отмена", exact: true }).click();
  await expect(page.locator('input[name="plan"]')).toHaveValue("Pro");
  await expect(reload).toBeFocused();
  await reload.click();
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(
    page.getByRole("region", { name: "Организация ID 409" }),
  ).toBeFocused();
  await title.click();
  await expect(page.locator('input[name="plan"]')).toHaveValue("Plus");
  await expect(domain).toHaveValue("keep.test");
  await expect(user).toHaveValue("57");
});

test("при увеличении текста действия админки остаются доступны", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  await page.getByRole("button", { name: "К роли участника" }).click();
  await page.getByText("Тариф и срок подписки").click();
  await page.getByRole("button", { name: "Новая организация" }).click();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const viewportWidth = page.viewportSize()!.width;
  const issues = await page.locator("main").evaluate((main, width) => {
    return [
      ...main.querySelectorAll(
        "button, input:not([type=radio], [type=hidden], [role=combobox]), .text-field:has([role=combobox]), label, h1, h2",
      ),
    ]
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        return (
          rect.width > 0 &&
          (rect.right > width + 1 ||
            rect.left < 0 ||
            (node.matches("button, label") &&
              node.scrollWidth > node.clientWidth + 1 &&
              node.clientWidth > 0))
        );
      })
      .map((node) => node.textContent?.trim() || node.getAttribute("name"));
  }, viewportWidth);
  expect(issues).toEqual([]);
});

test("название созданной школы возвращается вместе с ID только у её администратора", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  await page.getByRole("button", { name: "Новая организация" }).click();
  const create = page.getByRole("form", { name: "Новая организация" });
  await create.getByLabel("Название организации").fill("Лицей на Урале");
  await create.getByLabel("Домен без").fill("ural.example.test");
  await create.getByRole("button", { name: "Создать организацию" }).click();
  const school = page.getByRole("heading", { name: /Лицей на Урале.*42/ });
  await expect(school).toBeVisible();
  await page.getByRole("link", { name: "Запросы документов" }).click();
  await expect(page).toHaveURL("/admin/documents");
  await page.goBack();
  await expect(school).toBeVisible();
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({
      json: {
        id: 27,
        first_name: "Ирина",
        last_name: "Соколова",
        role_id: 3,
        email: "admin27@example.test",
        created_at: "2026-01-01T00:00:00Z",
      },
    }),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
  await expect(page.getByLabel("ID организации")).toHaveValue("");
  await expect(school).toHaveCount(0);
  const input = page.getByLabel("ID организации");
  await input.fill("42");
  await input.press("Enter");
  await expect(
    page.getByRole("heading", { name: /Организация.*42/ }),
  ).toBeVisible();
  await expect(page.getByText("Последние действия в этой вкладке")).toHaveCount(
    0,
  );
  await expect(
    page.getByText("ural.example.test", { exact: true }),
  ).toHaveCount(0);
});

test("после возврата из документов черновики привязаны к школе и очищаются после записи или отказа", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const input = page.getByLabel("ID организации");
  await input.fill("620");
  await input.press("Enter");
  const back = async () => {
    await page.getByRole("link", { name: "Запросы документов" }).click();
    await expect(page).toHaveURL("/admin/documents");
    await page.goBack();
    await expect(page.getByRole("heading", { name: /ID 620/ })).toBeVisible();
  };
  await expect(page.getByRole("heading", { name: /ID 620/ })).toBeVisible();
  await page.getByRole("button", { name: "Новая организация" }).click();
  const name = page.getByLabel("Название организации");
  await name.fill("Черновик лицея");
  await page.getByRole("button", { name: "К роли участника" }).click();
  const user = page.getByLabel("ID пользователя");
  const role = page.getByRole("radio", { name: "Преподаватель" });
  await user.fill("57");
  await role.press("Space");
  await page.getByText("Добавить домен").click();
  const domain = page
    .getByRole("form", { name: "Добавить домен" })
    .getByLabel("Домен без");
  await domain.fill("draft.test");
  await page.getByText("Тариф и срок подписки").click();
  const plan = page.getByRole("combobox", { name: "Тариф" });
  await chooseOption(plan, "Pro");
  await back();
  await expect(name).toHaveValue("Черновик лицея");
  await expect(domain).toHaveValue("draft.test");
  await expect(user).toHaveValue("57");
  await expect(role).toBeChecked();
  await expect(page.locator('input[name="plan"]')).toHaveValue("Pro");
  await page.getByRole("button", { name: "Привязать домен" }).click();
  await expect(page.getByText(/draft.test добавлен/)).toBeVisible();
  await expect(domain).toHaveValue("");
  await back();
  await page.getByText("Добавить домен").click();
  await expect(domain).toHaveValue("");
  await page.getByRole("button", { name: "Обновить данные" }).click();
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(page.getByText("Добавить домен")).toBeVisible();
  await back();
  await page.getByRole("button", { name: "К роли участника" }).click();
  await expect(user).toHaveValue("");
  await expect(role).not.toBeChecked();
  await expect(name).toHaveValue("Черновик лицея");
});
for (const early of [false, true])
  test(
    "запоздалое создание и возврат " + (early ? "до" : "после") + " ответа",
    async ({ page }) => {
      let finish!: () => void;
      const pending = new Promise<void>((resolve) => {
        finish = resolve;
      });
      await page.route("**/api/admin/tenants", async (route) => {
        await pending;
        await route.fulfill({
          status: 201,
          json: { id: 42, name: "Пять звёзд", plan: "Default" },
        });
      });
      await page.goto("/api/organizations-qa");
      await page.getByRole("button", { name: "Новая организация" }).click();
      const form = page.getByRole("form", { name: "Новая организация" });
      await form.getByLabel("Название организации").fill("Пять звёзд");
      await form.getByLabel("Домен без").fill("stars.test");
      const saved = page.waitForResponse("**/api/admin/tenants");
      await form.getByRole("button").click();
      await expect(page.getByLabel("ID организации")).toBeDisabled();
      await page.getByRole("link", { name: "Запросы документов" }).click();
      await expect(page).toHaveURL("/admin/documents");
      const before = await page.evaluate(() => history.state);
      if (early) {
        await page.goBack();
        await expect(form.getByRole("button")).toBeDisabled();
        await expect(form.getByLabel("Название организации")).toHaveValue(
          "Пять звёзд",
        );
      }
      finish();
      await (await saved).finished();
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      if (!early) {
        expect(await page.evaluate(() => history.state)).toEqual(before);
        await page.goBack();
      }
      await expect(
        page.getByText(/Создана организация Пять звёзд.*42/),
      ).toBeVisible();
      const toggle = page.getByRole("button", { name: "Новая организация" });
      if ((await toggle.getAttribute("aria-expanded")) === "false")
        await toggle.click();
      await expect(form.getByLabel("Название организации")).toHaveValue("");
      await expect(form.getByLabel("Домен без")).toHaveValue("");
      await expect(form.getByRole("button")).toBeEnabled();
      await expect(
        page.getByRole("heading", { name: /Школа Лотос/ }),
      ).toBeVisible();
    },
  );
test("более новая ревизия в ответе требует сверки и сохраняет выбор", async ({
  page,
}) => {
  await page.route("**/admin/tenants/1/subscription", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    const data = route.request().postDataJSON();
    await route.fulfill({
      json: {
        ...data,
        plan: "Plus",
        tenant_id: 1,
        revision: data.expected_revision + 2,
      },
    });
  });
  await page.goto("/api/organizations-qa");
  await page.getByText("Тариф и срок подписки").click();
  const plan = page.getByRole("combobox", { name: "Тариф" });
  await chooseOption(plan, "Pro");
  const save = page.getByRole("button", { name: "Сохранить подписку" });
  await save.click();
  await expect(page.getByText(/подписку изменили ещё раз/i)).toBeFocused();
  await expect(page.locator('input[name="plan"]')).toHaveValue("Pro");
  await expect(save).toBeDisabled();
  await expect(page.getByText("Подписка сохранена.")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Обновить подписку" }),
  ).toBeVisible();
});

test("черновик тарифа не затирает изменение другого администратора после возврата", async ({
  page,
}) => {
  const url = "**/admin/tenants/631/subscription";
  let revision = 7;
  await page.route(url, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), revision },
    });
  });
  await page.goto("/api/organizations-qa");
  const input = page.getByLabel("ID организации");
  await input.fill("631");
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: /ID 631/ })).toBeVisible();
  await page.getByText("Тариф и срок подписки").click();
  const plan = page.getByRole("combobox", { name: "Тариф" });
  await chooseOption(plan, "Pro");
  revision++;
  for (const choice of ["Pro", "Default"]) {
    await page.getByRole("link", { name: "Запросы документов" }).click();
    await expect(page).toHaveURL("/admin/documents");
    await page.goBack();
    await expect(page.locator('input[name="plan"]')).toHaveValue(choice);
    await expect(
      page.getByText(/Подписка изменилась с момента ввода/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Сохранить подписку" }),
    ).toBeDisabled();
    await chooseOption(plan, "Default");
  }
});

test("поздний PUT не заменяет уже открытую более свежую подписку", async ({
  page,
}) => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let submitted = false;
  await page.route("**/admin/tenants/643/subscription", async (route) => {
    const isWrite = route.request().method() === "PUT";
    const response = await page.request.get(
      "/api/admin/tenants/643/subscription",
      { headers: { Authorization: "Bearer documents-admin" } },
    );
    const source = await response.json();
    if (isWrite) {
      submitted = true;
      await pending;
      await route.fulfill({
        json: { ...source, revision: 2, plan: "Pro", effective_plan: "Pro" },
      });
    } else
      await route.fulfill({
        json: submitted
          ? {
              ...source,
              revision: 3,
              plan: "Default",
              effective_plan: "Default",
            }
          : source,
      });
  });
  await page.goto("/api/organizations-qa");
  const input = page.getByLabel("ID организации");
  await input.fill("643");
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: /ID 643/ })).toBeVisible();
  await page.getByText("Тариф и срок подписки").click();
  await chooseOption(page.getByRole("combobox", { name: "Тариф" }), "Pro");
  await page.getByRole("button", { name: "Сохранить подписку" }).click();
  await expect.poll(() => submitted).toBe(true);
  const latest = page.getByText(/Действующий тариф Default/);
  try {
    await page.getByRole("link", { name: "Запросы документов" }).click();
    await expect(page).toHaveURL("/admin/documents");
    await page.goBack();
    await expect(latest).toBeVisible();
    await expect(input).toBeDisabled();
  } finally {
    finish();
  }
  await expect(input).toBeEnabled();
  await expect(page.getByText(/Сверьте действующий тариф/)).toBeVisible();
  await expect(latest).toBeVisible();
  await expect(page.getByText("Подписка сохранена.")).toHaveCount(0);
});
test("фикстура отличает анонимную сессию от недостаточных прав", async ({
  request,
}) => {
  const admin = "/api/admin/tenants/1/subscription";
  const own = "/api/organization/subscription";
  for (const url of [own, admin]) {
    expect((await request.get(url)).status()).toBe(401);
    expect(
      (
        await request.get(url, { headers: { Authorization: "Bearer unknown" } })
      ).status(),
    ).toBe(401);
  }
  const headers = { Authorization: "Bearer access_token-test" };
  expect((await request.get(admin, { headers })).status()).toBe(403);
  expect((await request.get(own, { headers })).status()).toBe(200);
});

test("возврат через меню и историю сохраняет выбор, имя и последние действия только в нужной школе", async ({
  page,
}) => {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/admin/tenants") && request.method() !== "GET")
      writes.push(request.method());
  });
  await page.goto("/api/organizations-qa");
  await page.getByRole("button", { name: "Новая организация" }).click();
  const create = page.getByRole("form", { name: "Новая организация" });
  await create.getByLabel("Название организации").fill("Лицей Урал");
  await create.getByLabel("Домен без").fill("ural.example.test");
  await create.getByRole("button").click();
  const heading = page.getByRole("heading", { name: /Лицей Урал.*42/ });
  await expect(heading).toBeVisible();
  await page.getByText("Добавить домен").click();
  const domain = page.getByRole("form", { name: "Добавить домен" });
  await domain.getByLabel("Домен без").fill("Campus-Ural.test");
  await domain.getByRole("button").click();
  await expect(domain.getByText(/campus-ural.test добавлен/)).toBeVisible();
  await page.getByRole("button", { name: "К роли участника" }).click();
  await page.getByLabel("ID пользователя").fill("57");
  await page.getByRole("radio", { name: "Преподаватель" }).press("Space");
  await page
    .getByRole("button", { name: "Назначить роль", exact: true })
    .click();
  await expect(page.getByText(/57 · Преподаватель.*42/)).toBeVisible();
  const actions = page.getByRole("region", {
    name: "Последние действия в этой вкладке",
  });
  const verify = async () => {
    await expect(heading).toBeVisible();
    await expect(page.getByLabel("ID организации")).toHaveValue("42");
    await expect(
      actions.getByText("ural.example.test", { exact: true }),
    ).toBeVisible();
    await expect(
      actions.getByText("campus-ural.test", { exact: true }),
    ).toBeVisible();
    await expect(actions.getByText(/Преподаватель.*57/)).toBeVisible();
    expect(writes).toEqual(["POST", "POST", "PUT"]);
  };
  const nav = page.getByRole("navigation", { name: "Управление", exact: true });
  for (const back of [true, false]) {
    await nav.getByRole("link", { name: "Преподаватели" }).click();
    await expect(page).toHaveURL("/admin/teachers");
    if (back) await page.goBack();
    else await nav.getByRole("link", { name: "Организации" }).click();
    await verify();
    if (process.env.ORG_EVIDENCE && !back) {
      await actions.scrollIntoViewIfNeeded();
      await page.screenshot({
        path:
          "evidence/round2/organizations/return-menu-" +
          page.viewportSize()!.width +
          ".png",
      });
    }
  }
  await page.getByText("Добавить домен").click();
  await domain.getByLabel("Домен без").fill("taken.test");
  await domain.getByRole("button").click();
  await expect(domain.getByText("Домен уже зарегистрирован.")).toBeVisible();
  await expect(
    actions.getByText("campus-ural.test", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Моя организация" }).click();
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(
    page.getByRole("heading", { name: /Школа Лотос/ }),
  ).toBeVisible();
  await expect(actions).toHaveCount(0);
  const id = page.getByLabel("ID организации");
  await id.fill("42");
  await id.press("Enter");
  await expect(heading).toBeVisible();
  await expect(
    actions.getByText("campus-ural.test", { exact: true }),
  ).toBeVisible();
  expect(writes).toEqual(["POST", "POST", "PUT", "POST"]);
});

test("очищенный черновик создания не раскрывает форму при возврате через меню", async ({
  page,
}) => {
  await page.goto("/api/organizations-qa");
  const nav = page.getByRole("navigation", { name: "Управление", exact: true });
  const toggle = page.getByRole("button", { name: "Новая организация" });
  const name = page.getByLabel("Название организации");
  const domain = page
    .getByRole("form", { name: "Новая организация" })
    .getByLabel("Домен без");
  const returnViaMenu = async () => {
    await nav.getByRole("link", { name: "Преподаватели" }).click();
    await expect(page).toHaveURL("/admin/teachers");
    await nav.getByRole("link", { name: "Организации" }).click();
    await expect(
      page.getByRole("heading", { name: /Школа Лотос/ }),
    ).toBeVisible();
  };
  await toggle.click();
  await name.fill("Черновик");
  await domain.fill("draft.example.test");
  await name.clear();
  await name.press("Escape");
  await returnViaMenu();
  await expect(domain).toHaveValue("draft.example.test");
  await domain.clear();
  await domain.press("Escape");
  await expect(toggle).toBeFocused();
  await returnViaMenu();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(name).toBeHidden();
  if (process.env.ORG_EVIDENCE)
    await page.screenshot({
      path:
        "evidence/round2/organizations/cleared-draft-" +
        page.viewportSize()!.width +
        ".png",
    });
});

for (const clickHeading of [false, true]) {
  test(
    "поздний 404 не возвращает к ID после " +
      (clickHeading ? "клика по заголовку" : "ухода в навигацию"),
    async ({ page }) => {
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const endpoint = "**/api/admin/tenants/1/members/404";
      await page.route(
        endpoint,
        async (route) => {
          await pending;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto("/api/organizations-qa");
      await page.getByRole("button", { name: "К роли участника" }).click();
      const user = page.getByLabel("ID пользователя");
      await user.fill("404");
      const role = page.getByRole("radio", { name: "Преподаватель" });
      await role.press("Space");
      const submit = page.getByRole("button", {
        name: "Назначить роль",
        exact: true,
      });
      const link = page
        .getByRole("navigation", { name: "Управление", exact: true })
        .getByRole("link", { name: "Преподаватели" });
      const destination = clickHeading ? page.locator("body") : link;
      await submit.click();
      try {
        await expect(user).toBeDisabled();
        await link.focus();
        await expect(link).toBeFocused();
        if (clickHeading) {
          await page
            .getByRole("heading", { name: "Управление", exact: true })
            .click();
          await expect(destination).toBeFocused();
        }
      } finally {
        release();
      }
      await expect(user).toHaveAccessibleDescription(
        /Пользователь не найден.*404/,
      );
      await expect(user).toBeEnabled();
      await expect(destination).toBeFocused();
      await expect(role).toBeChecked();

      const retry = page.waitForResponse(endpoint);
      await submit.click();
      const response = await retry;
      expect(response.request().method()).toBe("PUT");
      expect(response.status()).toBe(404);
      await expect(user).toHaveAccessibleDescription(
        /Пользователь не найден.*404/,
      );
      await expect(user).toBeFocused();
    },
  );
}

test("Escape сначала закрывает список тарифа, затем раздел с черновиком", async ({ page }) => {
  await page.goto("/api/organizations-qa");
  const toggle = page.getByRole("button", { name: "Тариф и срок подписки" });
  await toggle.press("Enter");
  const field = page.getByRole("combobox", { name: "Тариф" });
  await chooseOption(field, "Pro");
  await field.press("ArrowDown");
  await expect(field).toHaveAttribute("aria-expanded", "true");
  await field.press("Escape");
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("aria-expanded", "false");
  await field.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.press("Space");
  await expect(page.locator('input[name="plan"]')).toHaveValue("Pro");
});
