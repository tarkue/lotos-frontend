import { test, expect, mockSession } from "./fixtures";
import { dashboard, overQuotaDashboard } from "./dashboards.mjs";

test("ученик видит долги, меняет курс и шаг, открывает таблицу с клавиатуры", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.goto("/dashboards");
  await expect(page.getByText("Нужна доработка")).toBeVisible();
  await expect(page.getByText("Попытки исчерпаны")).toBeVisible();
  await expect(page.getByText("Практикум")).toBeVisible();
  const course = page.getByRole("combobox", { name: "Курс" });
  for (const control of await page.getByRole("combobox").all()) {
    expect(
      await control.evaluate((el) => {
        const style = getComputedStyle(el);
        return style.color !== style.backgroundColor;
      }),
    ).toBe(true);
  }
  await course.focus();
  await expect(course).not.toHaveCSS("box-shadow", "none");
  await course.selectOption("42");
  await expect(course).toHaveValue("42");
  await expect(page.getByText("Курсы · 1")).toBeVisible();
  await expect(course.locator("option")).toHaveCount(3);
  const step = page.getByLabel("Шаг периода");
  await step.focus();
  const response = page.waitForResponse(
    (r) => r.url().includes("course_id=42") && r.url().includes("bucket=week"),
  );
  await step.selectOption("week");
  await response;
  await expect(step).toBeFocused();
  await page.getByText("Данные по периодам").press("Enter");
  await expect(page.getByRole("table")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
for (const status of [403, 404])
  test(
    "преподаватель видит итог очереди и сбрасывает фильтр после " + status,
    async ({ page }) => {
      await mockSession(page, 2, "documents-teacher");
      await page.route("**/api/dashboards/teacher*", (route) =>
        route.request().url().includes("course_id")
          ? route.fulfill({
              status,
              json: status === 404 ? { detail: "Курс не найден" } : {},
            })
          : route.fulfill({
              json: { ...dashboard("teacher"), pending_count: 53 },
            }),
      );
      await page.goto("/dashboards");
      await expect(page.getByText("Показано 1 из 53")).toBeVisible();
      await page.getByRole("combobox", { name: "Курс" }).selectOption("41");
      await expect(
        page.getByText(status === 404 ? /Курс не найден/ : /Недостаточно прав/),
      ).toBeVisible();
      await expect(page.getByText("Ирина Орлова")).toHaveCount(0);
      await page.getByText("Сбросить фильтры").click();
      await expect(page.getByText("Показано 1 из 53")).toBeVisible();
    },
  );
test("организация без фильтров, повтор после сбоя", async ({ page }) => {
  await mockSession(page, 3, "documents-admin");
  await page.route(
    "**/api/dashboards/organization",
    (r) => r.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await page.goto("/dashboards");
  await page.getByRole("button", { name: "Повторить" }).press("Enter");
  await expect(page.getByText("Использование ИИ")).toBeVisible();
  await expect(page.getByText("Зарезервировано")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(0);
});
test("гость не запрашивает отчёт", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/dashboards/")) requests.push(r.url());
  });
  await page.goto("/dashboards");
  await expect(
    page.getByText("Войдите, чтобы посмотреть аналитику"),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("пустая аналитика не подменяет пропуски нулями", async ({ page }) => {
  await page.goto("/api/dashboard-qa?role=1&state=empty");
  await expect(page.getByText("Нет данных за период")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Долги · 0" })).toBeVisible();
  await expect(page.locator("dd").first()).toHaveText("—");
  await expect(
    page.getByRole("combobox", { name: "Курс" }).locator("option"),
  ).toHaveCount(1);
});

test("организация видит превышение квоты и только свой отчёт", async ({
  page,
}) => {
  await mockSession(page, 3, "documents-admin");
  const requests: string[] = [];
  await page.route("**/api/dashboards/**", (route) => {
    requests.push(new URL(route.request().url()).pathname);
    return route.fulfill({
      json: { ...overQuotaDashboard(), subscription_status: "expired" },
    });
  });
  await page.goto("/dashboards");
  await expect(
    page.getByRole("alert").filter({ hasText: "Лимит хранилища превышен" }),
  ).toBeVisible();
  await expect(page.getByText(/Срок подписки истёк/)).toBeVisible();
  await expect(page.getByText("1,1 МБ")).toBeVisible();
  expect(requests).toEqual(["/api/dashboards/organization"]);
});

test("Tab выделяет прокручиваемые диапазоны и пропускает короткие списки", async ({
  page,
}) => {
  await page.goto("/api/dashboard-qa?role=2");
  const grades = page.getByRole("list", { name: "Диапазоны оценок" });
  await expect(grades).toBeVisible();
  await page.getByRole("combobox", { name: "Курс" }).focus();
  await page.keyboard.press("Tab");
  await expect(grades).toBeFocused();
  await expect(grades).not.toHaveCSS("box-shadow", "none");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Шаг периода")).toBeFocused();
});

test("после повторной ошибки фокус остаётся на кнопке", async ({ page }) => {
  await page.goto("/api/dashboard-qa?role=3&state=error");
  const retry = page.getByRole("button", { name: "Повторить" });
  await expect(retry).toBeVisible();
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/dashboards/organization") && r.status() === 503,
  );
  await retry.press("Enter");
  await response;
  await expect(page.getByText(/Сервис временно недоступен/)).toBeVisible();
  await expect(retry).toBeFocused();
  await expect(retry).not.toHaveCSS("box-shadow", "none");
});

for (const width of [1024, 1160])
  test(
    "администратор открывает аналитику при ширине " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await mockSession(page, 3, "documents-admin");
      await page.goto("/catalog/all");
      const profile = page.getByRole("link", { name: "Мой профиль" });
      await expect(profile).toBeVisible();
      expect(
        await profile.evaluate((el) => el.getBoundingClientRect().right),
      ).toBeLessThanOrEqual(width);
      if (width === 1024)
        await page.locator('summary[aria-label="Меню"]').press("Enter");
      await page.getByRole("link", { name: "Аналитика" }).click();
      await expect(page.getByText("Использование ИИ")).toBeVisible();
    },
  );

test("список сроков обозначает ограниченную выдачу", async ({ page }) => {
  await mockSession(page, 1);
  const data = dashboard("student");
  if (!("deadlines" in data)) throw Error("Expected student");
  const deadlines = Array.from({ length: 20 }, (_, i) => ({
    ...data.deadlines[0],
    entity_id: i + 1,
    title: "Работа " + (i + 1),
  }));
  await page.route("**/api/dashboards/student", (route) =>
    route.fulfill({ json: { ...data, deadlines } }),
  );
  await page.goto("/dashboards");
  await expect(
    page.getByRole("heading", { name: "Ближайшие сроки · показано 20" }),
  ).toBeVisible();
});
