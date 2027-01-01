import type { Page } from "@playwright/test";
import { test, expect, mockSession } from "./fixtures";
import {
  dashboard,
  overQuotaDashboard,
  inactiveTimeline,
} from "../fixtures/dashboards.mjs";

const periodsToggle = (page: Page) =>
  page.getByRole("button", { name: "Данные по периодам", exact: true });

test("ученик видит долги, меняет курс и шаг, открывает таблицу с клавиатуры", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.goto("/dashboards");
  await expect(page.getByText("Нужна доработка")).toHaveCount(2);
  await expect(page.getByText("Попытки исчерпаны")).toHaveCount(2);
  await expect(page.getByText("Практикум")).toBeVisible();
  const course = page.getByRole("combobox", { name: "Курс" });
  await course.focus();
  await course.press("ArrowDown");
  await expect(page.getByRole("option")).toHaveCount(3);
  await course.press("Escape");
  await expect(course).toBeFocused();
  await course.fill("Алгебра");
  await course.press("Enter");
  await expect(page).toHaveURL(/course_id=42/);
  await expect(page.getByText("Курсы · 1")).toBeVisible();
  await course.press("ArrowDown");
  await expect(page.getByRole("option")).toHaveCount(3);
  await course.press("Escape");
  const step = page.getByLabel("Шаг периода");
  await step.focus();
  const response = page.waitForResponse(
    (r) => r.url().includes("course_id=42") && r.url().includes("bucket=week"),
  );
  await step.press("ArrowDown");
  await step.press("ArrowDown");
  await step.press("Enter");
  await response;
  await expect(step).toBeFocused();
  await periodsToggle(page).press("Enter");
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
      await page.getByRole("combobox", { name: "Курс" }).click();
      await page.getByRole("option", { name: /Основы/ }).click();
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
  await expect(page.getByText(/Итого за всё время/)).toBeVisible();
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
  await page.getByRole("combobox", { name: "Курс" }).click();
  await expect(page.getByRole("option")).toHaveCount(1);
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

test("преподаватель переходит к очереди и открывает курс", async ({ page }) => {
  await page.goto("/api/dashboard-qa?role=2");
  await page.getByRole("link", { name: /На проверке:/ }).press("Enter");
  const queue = page.locator("#dashboard-tasks");
  await expect(queue).toBeFocused();
  expect((await queue.boundingBox())!.y).toBeGreaterThanOrEqual(73);
  await expect(
    page.getByRole("list", { name: "Диапазоны оценок" }).getByRole("listitem"),
  ).toHaveCount(10);
  await expect(queue.getByRole("link")).toHaveAttribute(
    "href",
    "/catalog/courses/41",
  );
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

for (const width of [320, 390, 768, 1024, 1159, 1160, 1440])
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
      if (width < 1160)
        await page.locator('summary[aria-label="Меню"]').press("Enter");
      await page.getByRole("link", { name: "Аналитика" }).click();
      await expect(page.getByText("Использование ИИ")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.goBack();
      await expect(page).toHaveURL(/catalog\/all/);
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

for (const role of [1, 2])
  test(
    "фильтры и фокус после возврата из курса, роль " + role,
    async ({ page }) => {
      await page.goto("/api/dashboard-qa?role=" + role);
      await page.getByRole("combobox", { name: "Курс" }).click();
      await page.getByRole("option", { name: /Алгебра/ }).click();
      await expect(page.getByText("Курсы · 1")).toBeVisible();
      const link = page.locator("#dashboard-tasks").getByRole("link").first();
      await link.press("Enter");
      await page.waitForURL("**/catalog/courses/42");
      await expect(
        page.getByText("Учебный курс", { exact: true }),
      ).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/course_id=42/);
      await expect(link).toBeFocused();
      await expect(page.getByRole("table")).toHaveCount(0);
    },
  );
test("длинный курс, пропуски оценок и локальная прокрутка", async ({
  page,
}) => {
  await mockSession(page, 1);
  const data = dashboard("student");
  if (!("timeline" in data)) throw Error("Expected academic");
  await page.route("**/api/dashboards/student*", (route) =>
    route.fulfill({
      json: {
        ...data,
        courses: data.courses.map((c) => ({
          ...c,
          title: "Курс" + "Я".repeat(180),
        })),
        timeline: data.timeline.map((p) => ({ ...p, average_grade: null })),
      },
    }),
  );
  await page.goto("/dashboards");
  await expect(page.getByText("Нет оценок", { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Курс" }).click();
  await expect(page.getByRole("option")).toHaveCount(3);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.keyboard.press("Escape");
  await periodsToggle(page).press("Enter");
  const region = page.getByRole("region", { name: "Показатели по периодам" });
  expect(await region.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  );
  await expect(region.getByRole("row").nth(1)).toContainText("—");
});

test("возврат из ближайших сроков не переносит фокус в долги", async ({
  page,
}) => {
  await mockSession(page, 1);
  const data = dashboard("student");
  if (!("deadlines" in data)) throw Error("Expected student");
  data.deadlines[0].entity_id = data.debts[0].entity_id;
  await page.route("**/api/dashboards/student", (r) =>
    r.fulfill({ json: data }),
  );
  await page.goto("/dashboards");
  const link = page
    .getByRole("list", { name: "Ближайшие сроки" })
    .getByRole("link");
  await link.press("Enter");
  await expect(page.getByText("Учебный курс", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(link).toBeFocused();
  await expect(page.getByRole("table")).toHaveCount(0);
});
test("нулевая активность группы и прокрутка длинного списка с клавиатуры", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  const data = dashboard("teacher");
  if (!("groups" in data)) throw Error("Expected teacher");
  data.timeline = inactiveTimeline(data.timeline);
  data.groups = Array.from({ length: 20 }, (_, i) => ({
    ...data.groups[0],
    group_name: "Группа " + i,
  }));
  await page.route("**/api/dashboards/teacher", (r) =>
    r.fulfill({ json: data }),
  );
  await page.goto("/dashboards");
  await expect(page.getByText(/Активные ученики · максимум 0/)).toBeVisible();
  const groups = page.getByRole("list", { name: "Группы", exact: true });
  await page
    .getByRole("list", { name: "Просрочено" })
    .getByRole("link")
    .focus();
  await page.keyboard.press("Tab");
  await expect(groups).toBeFocused();
  await page.keyboard.press("End");
  await expect
    .poll(() => groups.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await periodsToggle(page).press("Enter");
  await expect(
    page.getByRole("row").nth(1).getByRole("cell").first(),
  ).toHaveText("0");
});

test("ученик без активности видит даты и отрицательный ответ в таблице", async ({
  page,
}) => {
  await mockSession(page, 1);
  const data = dashboard("student");
  if (!("debts" in data)) throw Error("Expected student");
  await page.route("**/api/dashboards/student", (r) =>
    r.fulfill({ json: { ...data, timeline: inactiveTimeline(data.timeline) } }),
  );
  await page.goto("/dashboards");
  await expect(page.getByText("Нет оценок", { exact: true })).toBeVisible();
  await periodsToggle(page).press("Enter");
  await expect(
    page.getByRole("row").nth(1).getByRole("cell").first(),
  ).toHaveText("Нет");
});

for (const width of [320, 390, 1440])
  test(
    "недели сохраняют даты, заголовки и позицию при возврате " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await mockSession(page, 1);
      await page.goto("/dashboards?course_id=42&bucket=week");
      await expect(
        page
          .getByRole("list", { name: "Долги" })
          .getByText("Квадратные уравнения"),
      ).toBeVisible();
      await periodsToggle(page).press("Enter");
      const region = page.getByRole("region", {
        name: "Показатели по периодам",
      });
      await region.focus();
      await region.press("End");
      await expect
        .poll(() => region.evaluate((el) => el.scrollTop))
        .toBeGreaterThan(0);
      await region.evaluate((el) =>
        el.scrollTo(el.scrollWidth, el.scrollHeight),
      );
      const position = () =>
        region.evaluate((el) => [el.scrollLeft, el.scrollTop]);
      const before = await position();
      const date = region.getByRole("rowheader").last();
      const heading = region.getByRole("columnheader").last();
      const last = region.getByRole("cell").last();
      const bounds = await region.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return {
          x: rect.x + element.clientLeft,
          y: rect.y + element.clientTop,
        };
      });
      expect((await date.boundingBox())!.x).toBeCloseTo(bounds.x, 0);
      expect((await heading.boundingBox())!.y).toBeCloseTo(bounds.y, 0);
      if (width === 390) {
        const grade = (await region
          .getByRole("columnheader")
          .nth(2)
          .boundingBox())!;
        expect(grade.x).toBeGreaterThanOrEqual(
          bounds.x + (await date.boundingBox())!.width - 1,
        );
      }
      await expect(last).toHaveText("80%");
      await expect(date).toBeInViewport();
      await expect(heading).toBeInViewport();
      const link = page
        .getByRole("list", { name: "Курсы", exact: true })
        .getByRole("link");
      await link.press("Enter");
      await expect(
        page.getByText("Учебный курс", { exact: true }),
      ).toBeVisible();
      await page.goBack();
      await expect(link).toBeFocused();

      await expect(region).toBeVisible();
      await expect.poll(position).toEqual(before);
    },
  );

test("повтор при ошибке сводки с фильтром не возвращает фокус после Tab", async ({
  page,
}) => {
  await mockSession(page, 1);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route("**/api/dashboards/student", async (route) => {
    if (++requests > 1) await gate;
    await route.fulfill({ status: 503, json: {} });
  });
  await page.goto("/dashboards?course_id=42");
  const retry = page.getByRole("button", { name: "Повторить" });
  const reset = page.getByRole("button", { name: "Сбросить фильтры" });
  try {
    await retry.press("Enter");
    await expect(retry).toHaveAttribute("aria-disabled", "true");
    await expect(retry).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(reset).toBeFocused();
  } finally {
    release();
  }
  await expect(page.getByText(/Сервис временно недоступен/)).toBeVisible();
  await expect(retry).toBeEnabled();
  await expect(reset).toBeFocused();
  expect(requests).toBe(2);
});

test("быстрые повторные 503 сохраняют исходную кнопку и фокус", async ({
  page,
}) => {
  await page.goto("/api/dashboard-qa?role=3&state=error");
  const retry = page.getByRole("button", { name: "Повторить" });
  await expect(retry).toBeVisible();
  const original = await retry.elementHandle();
  for (let i = 0; i < 3; i++) {
    const response = page.waitForResponse(
      (r) => r.url().endsWith("/dashboards/organization") && r.status() === 503,
    );
    await retry.press("Enter");
    await response;
    await expect(page.getByText(/Сервис временно недоступен/)).toBeVisible();
    await expect(retry).toBeEnabled();
    await expect(retry).toBeFocused();
    expect(
      await retry.evaluate((button, initial) => button === initial, original),
    ).toBe(true);
  }
});

test("повтор сводки и ошибки выбранного курса сохраняют фокус", async ({
  page,
}) => {
  await mockSession(page, 1);
  let overview = 0;
  let details = 0;
  await page.route("**/api/dashboards/student*", async (route) => {
    if (new URL(route.request().url()).searchParams.has("course_id")) {
      ++details;
      await route.fulfill({ status: 503, json: {} });
    } else if (++overview === 1) {
      await route.fulfill({ status: 503, json: {} });
    } else {
      await route.fulfill({ json: dashboard("student") });
    }
  });
  await page.goto("/dashboards?course_id=42");
  const retry = page.getByRole("button", { name: "Повторить" });
  for (let i = 1; i <= 2; i++) {
    const failed = page.waitForResponse(
      (r) => r.url().includes("course_id=42") && r.status() === 503,
    );
    await retry.press("Enter");
    await failed;
    await expect(page.getByText(/Сервис временно недоступен/)).toBeVisible();
    await expect(retry).toBeFocused();
    expect(details).toBe(i);
  }
  expect(overview).toBe(2);
});

for (const width of [320, 1440]) {
  for (const scenario of ["zero", "data"]) {
    test(`таблица динамики преподавателя ${scenario} · ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 960 });
      await mockSession(page, 2, "documents-teacher");
      const data = dashboard("teacher");
      if (!("groups" in data)) throw Error("Expected teacher");
      if (scenario === "zero") data.timeline = inactiveTimeline(data.timeline);
      await page.route("**/api/dashboards/teacher", (route) =>
        route.fulfill({ json: data }),
      );
      await page.goto("/dashboards");
      const toggle = periodsToggle(page);
      const region = page.getByRole("region", { name: "Показатели по периодам" });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(toggle).toHaveAttribute("aria-controls", "dashboard-periods");
      const chart = page.getByRole("button", { name: "Открыть таблицу графика" });
      if (width === 320) await chart.click();
      else await chart.press("Enter");
      await expect(region).toBeFocused();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(region.getByRole("row").nth(2).getByRole("cell")).toHaveText(
        scenario === "zero" ? ["0", "—", "—"] : ["3", "66", "80%"],
      );
      for (const role of ["columnheader", "rowheader", "cell"] as const)
        await expect(region.getByRole(role).first()).toHaveCSS("font-size", "16px");
      await toggle.press("Space");
      await expect(region).toBeHidden();
      await expect(toggle).toBeFocused();
      await toggle.press("Enter");
      await expect(region).toBeVisible();
      await expect(toggle).toBeFocused();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      const panel = page.locator("section").filter({ has: toggle });
      await test.info().attach(`periods-${scenario}-${width}.png`, {
        body: await panel.screenshot(),
        contentType: "image/png",
      });
    });
  }
}
