import { chooseOption } from "./select";
import { readFile } from "node:fs/promises";
import { test, expect, mockSession, openCourseSections } from "./fixtures";
async function openCourse(page: import("@playwright/test").Page) {
  await expect(page.getByRole("link", { name: /К курсу/ })).toHaveCount(0);
  const menu = page.getByRole("button", { name: /Разделы курса/ });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "О курсе", exact: true }).click();
}
const path = "/catalog/journal/42";
const lesson = {
  id: 7,
  topic: "Геометрия",
  starts_at: "2026-12-20T10:00:00Z",
  local_starts_at: "2026-12-20T15:00:00+05:00",
  timezone: "Asia/Yekaterinburg",
};
const student = { student_id: 9, student_name: "Ирина Ли", is_enrolled: true };
test("Два списка посещаемости различимы, пагинация сохраняет вид CSV", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.route("**/api/courses/42/journal/**", (route) => {
    const url = new URL(route.request().url());
    const page = Number(url.searchParams.get("page"));
    if (url.pathname.endsWith("/attendance"))
      return route.fulfill({ json: list([{ ...student, status: null }]) });
    return route.fulfill({
      json: {
        ...list(
          page === 1
            ? [lesson, { ...lesson, id: 8 }]
            : [{ ...lesson, id: 9, topic: "Алгебра" }],
        ),
        page,
        total_pages: 2,
        total: 21,
      },
    });
  });
  await page.goto(path);
  await page.getByRole("button", { name: "Экспорт CSV" }).click();
  const field = page.getByRole("combobox", { name: "Данные для экспорта" });
  await field.press("ArrowDown");
  await expect(page.getByRole("dialog").getByRole("listbox")).toBeVisible();
  await field.press("Escape");
  await expect(field).toHaveAttribute("aria-expanded", "false");
  await expect(field).toBeFocused();
  await field.press("ArrowDown");
  await field.press("End");
  await field.press("Enter");
  await page.keyboard.press("Escape");
  for (const id of [7, 8]) {
    await expect(
      page.getByRole("button", { name: "Действия занятия · Геометрия №" + id }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Отметить посещаемость · Геометрия №" + id })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Отметить оставшихся (1) · Геометрия №" + id,
      }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Далее" }).click();
  await expect(page.getByRole("heading", { name: "Алгебра" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Страница 2" })).toBeFocused();
  await page.getByRole("button", { name: "Экспорт CSV" }).click();
  await expect(page.getByRole("dialog").getByText("Оценки", { exact: true })).toBeVisible();
});
test("Доступное имя, история изменения оценки и экспорт CSV", async ({
  page,
}) => {
  await mockSession(page, 3);
  await page.route("**/api/courses/42/journal/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/export")) {
      expect(url.searchParams.get("kind")).toBe("attendance");
      return route.fulfill({
        contentType: "text/csv",
        body: "id,status\n9,late",
      });
    }
    return route.fulfill({
      json: list(
        url.pathname.endsWith("/sessions")
          ? [lesson]
          : [
              {
                id: 3,
                entity_type: "grade",
                record_id: 4,
                action: "update",
                actor_id: 1,
                changed_at: lesson.starts_at,
                before: { value: 0 },
                after: { value: 85 },
              },
            ],
      ),
    });
  });
  await page.goto(path);
  await page.getByRole("button", { name: /Действия занятия/ }).click();
  await expect(
    page.getByRole("button", { name: /Удалить.*Геометрия/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "История" }).click();
  await expect(page.getByText("Было · 0")).toBeVisible();
  await expect(page.getByText("Стало · 85")).toBeVisible();
  await page.getByRole("button", { name: "Экспорт CSV" }).click();
  await chooseOption(page.getByLabel("Данные для экспорта"), "Посещаемость");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать CSV" }).click();
  expect((await download).suggestedFilename()).toBe(
    "journal-42-attendance.csv",
  );
});
const list = (items: unknown[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
  total_pages: 1,
});
test("Возврат фокуса, сохранение черновика после 422 и создание занятия", async ({
  page,
}) => {
  await mockSession(page, 2);
  let attempts = 0;
  await page.route("**/journal/sessions**", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: list(attempts > 1 ? [lesson] : []) });
    const data = route.request().postDataJSON();
    expect(data.topic).toBe(lesson.topic);
    expect(data.timezone).toBeTruthy();
    expect(data.starts_at).toMatch(/Z$/);
    return ++attempts === 1
      ? route.fulfill({ status: 422, json: { detail: "Проверьте тему" } })
      : route.fulfill({ status: 201, json: lesson });
  });
  await page.goto(path);
  const button = page.getByRole("button", { name: "Новое занятие" });
  await button.focus();
  await button.press("Enter");
  await expect(page.getByLabel("Тема")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await button.click();
  await page.getByLabel("Тема").fill(lesson.topic);
  await page.locator('input[type="datetime-local"]').fill("2026-12-20T15:00");
  await page.keyboard.press("Escape");
  await page
    .getByRole("alertdialog")
    .getByText("Сохранить", { exact: true })
    .click();
  await expect(page.getByText("Проверьте тему")).toBeVisible();
  await page.keyboard.press("Escape");
  const warning = page.getByRole("alertdialog");
  await expect(warning).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(warning).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Отмена" }).click();
  await expect(page.getByLabel("Тема")).toHaveValue(lesson.topic);
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("heading", { name: lesson.topic })).toBeVisible();
});
test("Ученик не запрашивает журнал", async ({ page }) => {
  await mockSession(page, 1);
  let calls = 0;
  await page.route("**/api/courses/42/journal/**", (route) => {
    calls++;
    return route.abort();
  });
  await page.goto(path);
  await expect(page.getByText("Нет доступа к журналу")).toBeVisible();
  await expect(page.getByRole("link", { name: /К курсу/ })).toHaveAttribute(
    "href",
    "/catalog/courses/42",
  );
  expect(calls).toBe(0);
});
test("Ошибка, повтор и отказ в доступе", async ({ page }) => {
  await mockSession(page, 3);
  let status = 500;
  await page.route("**/journal/sessions**", (route) =>
    route.fulfill({ status, json: { detail: "Ошибка" } }),
  );
  await page.goto(path);
  await expect(page.getByRole("button", { name: "Повторить" })).toBeVisible();
  status = 403;
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText("Нет доступа к журналу")).toBeVisible();
  await expect(page.getByText("Новое занятие")).toHaveCount(0);
});
test("Преподаватель отмечает пустые строки и ставит ноль", async ({ page }) => {
  await mockSession(page, 2);
  const refresh = Promise.withResolvers<void>();
  let mark: unknown, grade: Record<string, unknown> | undefined;
  await page.route("**/api/courses/42/journal/**", async (route) => {
    const req = route.request(),
      part = new URL(req.url()).pathname.split("/").pop();
    if (req.method() === "PUT") {
      expect(new URL(req.url()).pathname).toBe(
        "/api/courses/42/journal/sessions/7/attendance",
      );
      mark = req.postDataJSON();
      return route.fulfill({ json: { changed_count: 1, session_id: 7 } });
    }
    if (req.method() === "POST") {
      expect(new URL(req.url()).pathname).toBe(
        "/api/courses/42/journal/grades",
      );
      grade = req.postDataJSON();
      return route.fulfill({ status: 201, json: { ...grade, id: 5 } });
    }
    if (part === "attendance" && mark) await refresh.promise;
    const rows =
      part === "sessions"
        ? [lesson]
        : part === "students"
          ? [student]
          : part === "attendance"
            ? [
                { ...student, status: mark ? "present" : null },
                {
                  ...student,
                  student_id: 10,
                  student_name: "Антон Ли",
                  status: "late",
                },
              ]
            : grade
              ? [{ ...grade, id: 5 }]
              : [];
    return route.fulfill({ json: list(rows) });
  });
  await page.goto(path);
  await page.getByRole("button", { name: "посещаемость" }).click();
  await page.getByText("Отметить оставшихся").click();
  await page.getByRole("button", { name: "Подтвердить" }).click();
  await expect
    .poll(() => mark)
    .toEqual({ entries: [{ student_id: 9, status: "present" }] });
  const journalNav = page.getByRole("navigation", { name: "Разделы журнала" });
  const gradesTab = journalNav.getByRole("button", { name: "Оценки" });
  try {
    await expect(page.getByRole("dialog", { name: /Отметить оставшихся/ })).toBeHidden();
    await gradesTab.focus();
    await expect(gradesTab).toBeFocused();
  } finally {
    refresh.resolve();
  }
  await expect(page.getByRole("status").filter({ hasText: /Отмечено.*2 из 2/ })).toBeVisible();
  await expect(gradesTab).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(gradesTab).toHaveAttribute("aria-pressed", "true");
  await expect(journalNav.getByRole("button", { name: "Занятия" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.getByText("Поставить оценку").click();
  await page.getByRole("combobox", { name: "Ученик" }).fill("Ирина");
  await page.getByRole("option", { name: /Ирина Ли/ }).click();
  await page.getByLabel("Баллы").fill("0");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect
    .poll(() => grade)
    .toEqual({ student_id: 9, value: 0, comment: null, session_id: null });
  await expect(page.getByText("0 из 100")).toBeVisible();
});
test("Обновление с ошибкой не теряет комментарий, PATCH меняет только его", async ({
  page,
}) => {
  await mockSession(page, 2);
  let fail = false,
    changed = false,
    patch: unknown;
  await page.route("**/api/courses/42/journal/**", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (req.method() === "PATCH") {
      expect(url.pathname).toBe("/api/courses/42/journal/grades/8");
      patch = req.postDataJSON();
      return route.fulfill({ json: { id: 8 } });
    }
    if (fail) return route.fulfill({ status: 500, json: {} });
    const rows = url.pathname.endsWith("/sessions")
      ? [
          { ...lesson, timezone: "Factory" },
          { ...lesson, id: 8, topic: "Алгебра" },
        ]
      : url.pathname.endsWith("/students")
        ? [student]
        : [
            {
              id: 8,
              value: changed ? 90 : 65,
              comment: null,
              session_id: changed ? 8 : 7,
              student_id: 9,
            },
          ];
    return route.fulfill({ json: list(rows) });
  });
  await page.goto(path);
  await page.getByRole("button", { name: "Оценки", exact: true }).click();
  await page.getByRole("button", { name: /Изменить.*оценка №8/ }).click();
  await page.getByLabel("Комментарий").fill("Зачёт");
  fail = true;
  const response = page.waitForResponse(
    (r) => r.url().includes("/journal/grades?") && r.status() === 500,
  );
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await response;
  await expect(page.getByText(/Не удалось обновить/).first()).toBeAttached();
  await expect(page.getByLabel("Комментарий")).toHaveValue("Зачёт");
  fail = false;
  changed = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.getByText("90 из 100")).toBeAttached();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect.poll(() => patch).toEqual({ comment: "Зачёт" });
});
test("Снять старую отметку выбывшего ученика без новой отметки", async ({
  page,
}) => {
  await mockSession(page, 2);
  let cleared = false;
  await page.route("**/api/courses/42/journal/**", (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (req.method() === "DELETE") {
      expect(path).toBe("/api/courses/42/journal/sessions/7/attendance/9");
      cleared = true;
      return route.fulfill({ json: { message: "Attendance cleared" } });
    }
    return route.fulfill({
      json: list(
        path.endsWith("/sessions")
          ? [lesson]
          : cleared
            ? []
            : [{ ...student, status: "late", is_enrolled: false }],
      ),
    });
  });
  await page.goto(path);
  await page.getByRole("button", { name: /посещаемость/ }).click();
  await expect(page.getByText(/Выбыл/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Изменить.*Ирина/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Снять.*Ирина/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Удалить" })
    .click();
  await expect(page.getByText("На курсе пока нет зачисленных учеников")).toBeVisible();
});

test("Локальные границы дня, пустой результат и сброс", async ({ page }) => {
  await mockSession(page, 2);
  await page.route("**/journal/sessions**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    return route.fulfill({
      json: list(params.has("starts_from") ? [] : [lesson]),
    });
  });
  await page.goto(path);
  const date = page.getByLabel(/Дата занятия/);
  const req = page.waitForRequest((r) => r.url().includes("starts_from"));
  await date.fill("2026-12-22");
  const params = new URL((await req).url()).searchParams;
  expect([params.get("starts_from"), params.get("starts_before")]).toEqual(
    await page.evaluate(() =>
      [22, 23].map((day) => new Date(2026, 11, day).toISOString()),
    ),
  );
  await expect(page.getByText("На эту дату занятий нет")).toBeVisible();
  await page.getByRole("button", { name: "Сбросить дату" }).click();
  await expect(page.getByRole("heading", { name: "Геометрия" })).toBeVisible();
});

test("Из курса в журнал и обратно, фильтр и таблица на границах сетки", async ({
  page,
}) => {
  await page.goto("/api/journal-demo?course");
  await openCourseSections(page);
  await page.getByRole("link", { name: "Журнал курса" }).first().click();
  await expect(page).toHaveURL(/journal\/814$/);
  await page.getByRole("button", { name: "Оценки", exact: true }).click();
  const table = page.getByRole("table", { name: "Оценки учеников" });
  await expect(table.getByRole("heading", { name: /Александр/ })).toBeVisible();
  for (const width of [320, 390, 768, 984, 985, 1024, 1159, 1160, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
    await expect(table.getByText("92 из 100")).toBeInViewport();
  }
  await openCourse(page);
  await expect(page).toHaveURL(/courses\/814$/);
});
test("Выбор тёзки с клавиатуры, защита черновика и оценка за конкретное занятие", async ({
  page,
}) => {
  await mockSession(page, 2);
  let saved: unknown;
  await page.route("**/journal/**", (route) => {
    const req = route.request();
    if (!req.url().includes("/api/")) return route.continue();
    if (req.method() === "POST") {
      saved = req.postDataJSON();
      return route.fulfill({ json: { id: 3 } });
    }
    const part = new URL(req.url()).pathname.split("/").pop();
    return route.fulfill({
      json: list(
        part === "students"
          ? [student, { ...student, student_id: 10 }]
          : part === "sessions"
            ? [lesson]
            : [],
      ),
    });
  });
  await page.goto(path);
  await page.getByRole("button", { name: "Оценки", exact: true }).click();
  await page.getByRole("button", { name: "Поставить оценку" }).click();
  const pupil = page.getByRole("combobox", { name: "Ученик" });
  await pupil.press("ArrowDown");
  const option = page.getByRole("option").first();
  await expect(option).toBeVisible();
  expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await pupil.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await pupil.press("ArrowDown");
  await pupil.press("ArrowDown");
  await pupil.press("Enter");
  await page.keyboard.press("Escape");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Отмена" })
    .click();
  const lessonField = page.getByRole("combobox", { name: "Занятие" });
  await lessonField.fill("Геометрия");
  await lessonField.press("Enter");
  await page.getByLabel("Баллы").fill("85");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect
    .poll(() => saved)
    .toEqual({ student_id: 10, value: 85, session_id: 7, comment: null });
});
test("Ошибка выгрузки сохраняет выбор и возвращает фокус", async ({ page }) => {
  await mockSession(page, 3);
  await page.route("**/journal/sessions**", (r) =>
    r.fulfill({ json: list([]) }),
  );
  await page.route("**/journal/export**", (r) =>
    r.fulfill({ status: 413, json: {} }),
  );
  await page.goto(path);
  const trigger = page.getByRole("button", { name: "Экспорт CSV" });
  await trigger.click();
  await chooseOption(page.getByLabel("Данные для экспорта"), "Оценки");
  await page.getByRole("button", { name: "Скачать CSV" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "10 000" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("Индивидуальная отметка мышью и содержимое выгруженного CSV", async ({
  page,
}) => {
  await page.goto("/api/journal-demo");
  await page
    .getByRole("button", { name: /посещаемость · Океаны Земли/ })
    .click();
  await page.getByRole("button", { name: /Отметить · Ирина Ли/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Отсутствует", { exact: true }).click();
  await expect(
    dialog.getByRole("radio", { name: "Отсутствует" }),
  ).toBeChecked();
  await dialog.getByRole("button", { name: "Подтвердить" }).click();
  await expect(page.getByText("Отсутствует", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Экспорт CSV" }).click();
  await chooseOption(page.getByLabel("Данные для экспорта"), "Посещаемость");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать CSV" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("journal-814-attendance.csv");
  expect(await readFile(await download.path(), "utf8")).toContain("absent");
});

test.describe("Местная дата", () => {
  test.use({ timezoneId: "UTC" });
  test("Вечер в UTC не переносится на следующий день занятия", async ({
    page,
  }) => {
    await mockSession(page, 2);
    const late = {
      ...lesson,
      starts_at: "2026-12-21T20:00:00Z",
      local_starts_at: "2026-12-22T01:00:00+05:00",
    };
    await page.route("**/journal/sessions**", (route) => {
      const params = new URL(route.request().url()).searchParams;
      const inside =
        !params.has("starts_from") ||
        (Date.parse(params.get("starts_from")!) <= Date.parse(late.starts_at) &&
          Date.parse(params.get("starts_before")!) >
            Date.parse(late.starts_at));
      return route.fulfill({ json: list(inside ? [late] : []) });
    });
    await page.goto(path);
    await expect(page.getByRole("article")).toContainText(/21 дек.*20:00.*UTC/);
    await page.getByLabel(/Дата занятия/).fill("2026-12-21");
    await expect(
      page.getByRole("heading", { name: lesson.topic }),
    ).toBeVisible();
    await page.getByLabel(/Дата занятия/).fill("2026-12-22");
    await expect(page.getByText("На эту дату занятий нет")).toBeVisible();
  });
});
test("Тёзки видны в посещаемости, оценках и подтверждении удаления", async ({
  page,
}) => {
  await mockSession(page, 2);
  const pupils = [student, { ...student, student_id: 10 }];
  await page.route("**/api/courses/42/journal/**", (route) => {
    const part = new URL(route.request().url()).pathname.split("/").pop();
    const rows =
      part === "sessions"
        ? [lesson]
        : part === "grades"
          ? pupils.map((s) => ({
              student_id: s.student_id,
              id: s.student_id,
              value: 85,
              session_id: 7,
              comment: null,
            }))
          : pupils.map((pupil) => ({ ...pupil, status: null }));
    return route.fulfill({ json: list(rows) });
  });
  await page.goto(path);
  await page.getByRole("button", { name: /посещаемость/ }).click();
  for (const id of [9, 10])
    await expect(
      page.getByText("Ирина Ли · №" + id, { exact: true }),
    ).toBeVisible();
  await page.getByRole("button", { name: "Оценки", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Ирина Ли · №10" });
  await row.getByRole("button", { name: /Удалить/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Ирина Ли · №10");
});
test("Фикстура сохраняет архив и экранирует ячейки CSV", async ({
  request,
}) => {
  const login = await request.get("/api/journal-demo", { maxRedirects: 0 });
  const token = login
    .headers()
    ["set-cookie"].match(/access_token=([^;]+)/)?.[1];
  const headers = { Authorization: "Bearer " + token };
  const root = "/api/courses/814/journal/";
  const url = root + "sessions/1";
  await request.patch(url, { headers, data: { topic: "=1+1" } });
  const csv = await (
    await request.get(root + "export?kind=sessions", { headers })
  ).body();
  expect(csv.toString()).toMatch(/^\uFEFF"id","course_id","topic"/);
  expect(csv.toString()).toContain('"\'=1+1"');
  expect(
    (await (await request.delete(url, { headers })).json()).deleted_at,
  ).toBeTruthy();
  expect(
    (await (await request.get(root + "sessions", { headers })).json()).total,
  ).toBe(1);
  expect(
    (
      await (
        await request.get(root + "sessions?include_deleted=true", { headers })
      ).json()
    ).total,
  ).toBe(2);
  expect(
    (
      await request.put(url + "/attendance", {
        headers,
        data: { entries: [{ student_id: 9, status: "late" }] },
      })
    ).status(),
  ).toBe(404);
  expect(
    (await request.patch(url, { headers, data: { topic: "Архив" } })).status(),
  ).toBe(404);
  expect(
    (await request.delete(url + "/attendance/10", { headers })).status(),
  ).toBe(404);
});
test("Пустой журнал выгружает только заголовок посещаемости", async ({
  request,
}) => {
  const login = await request.get("/api/journal-demo?state=empty", {
    maxRedirects: 0,
  });
  const token = login
    .headers()
    ["set-cookie"].match(/access_token=([^;]+)/)?.[1];
  const csv = await request.get(
    "/api/courses/814/journal/export?kind=attendance",
    { headers: { Authorization: "Bearer " + token } },
  );
  expect((await csv.text()).trim().split("\n")).toHaveLength(1);
});
test("История называет ученика и занятие, возврат сохраняет раздел и дату", async ({
  page,
}) => {
  await page.goto("/api/journal-demo");
  await page.getByLabel(/Дата занятия/).fill("2026-12-22");
  await page.getByRole("button", { name: "История" }).click();
  const card = page.getByRole("article").filter({ hasText: "Стало · 92" });
  await expect(card).toContainText("Александр Константинопольский");
  await expect(card).toContainText("Океаны Земли");
  await openCourse(page);
  await page.waitForURL("**/catalog/courses/814");
  await page.goBack();
  await expect(page.getByRole("button", { name: "История" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Занятия", exact: true }).click();
  await expect(page.getByLabel(/Дата занятия/)).toHaveValue("2026-12-22");
});
test("После массовой отметки фокус на обновлённом счётчике", async ({
  page,
}) => {
  await page.goto("/api/journal-demo");
  await page.getByRole("button", { name: /посещаемость · Океаны/ }).click();
  await page
    .getByRole("button", { name: /Отметить оставшихся/ })
    .press("Enter");
  await page.getByRole("button", { name: "Подтвердить" }).press("Enter");
  const status = page
    .getByRole("status")
    .filter({ hasText: /Отмечено.*3 из 3/ });
  await expect(status).toBeFocused();
});

test("Действия занятия закрываются по фону и сохраняют черновик", async ({
  page,
}) => {
  await page.goto("/api/journal-demo");
  const trigger = page
    .getByRole("button", { name: /Действия занятия · Океаны/ })
    .first();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Действия занятия" });
  const remove = dialog.getByRole("button", { name: /Удалить/ });
  await expect(remove).toHaveClass(/bg-danger/);
  await dialog.getByRole("heading").click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(3, 3);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await remove.click();
  await page.mouse.click(3, 3);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Изменить/ }).click();
  await page.getByLabel("Тема", { exact: true }).fill("Изменённая тема");
  await page.mouse.click(3, 3);
  await expect(page.getByText("Несохранённые изменения")).toBeVisible();
});

for (const [section, endpoint] of [
  ["journal", "**/814/journal/sessions?*"],
  ["bank", "**/811/question-bank?*"],
]) {
  test(
    "Меню курса доступно до загрузки списка " + section,
    async ({ page }) => {
      let resume!: () => void;
      const pending = new Promise<void>((resolve) => {
        resume = resolve;
      });
      await page.route(endpoint, async (route) => {
        await pending;
        await route.continue();
      });
      const requested = page.waitForRequest(endpoint);
      await page.goto("/api/" + section + "-demo");
      await requested;
      try {
        const menu = page.getByRole("button", { name: /Разделы курса/ });
        if (await menu.isVisible()) await menu.click();
        await expect(
          page.getByRole("link", { name: "О курсе", exact: true }),
        ).toBeVisible();
        await expect(page.getByRole("link", { name: /К курсу/ })).toHaveCount(
          0,
        );
      } finally {
        resume();
      }
      await expect(page.getByRole("article").first()).toBeVisible();
    },
  );
}

test("На 320 px подписи действий занятия помещаются в одну строку", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/api/journal-demo");
  await page
    .getByRole("button", { name: /Действия занятия · Океаны/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Действия занятия" });
  await page.evaluate(() => document.fonts.ready);
  for (const name of [/Изменить/, /Удалить/]) {
    const button = dialog.getByRole("button", { name });
    await expect(button).toHaveCSS("font-size", "16px");
    expect(
      await button.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return {
          lines: range.getClientRects().length,
          clipped: el.scrollWidth > el.clientWidth,
        };
      }),
    ).toEqual({ lines: 1, clipped: false });
  }
});

test("Поздняя ошибка CSV видна после закрытия по фону", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/journal/export?*", async (route) => {
    await pending;
    await route.fulfill({ status: 500, json: {} });
  });
  await page.goto("/api/journal-demo");
  const trigger = page.getByRole("button", { name: "Экспорт CSV" });
  await trigger.click();
  const started = page.waitForRequest("**/journal/export?*");
  await page.getByRole("button", { name: "Скачать CSV" }).click();
  await started;
  await page.mouse.click(3, 3);
  await expect(trigger).toBeFocused();
  release();
  const alert = page
    .getByRole("alert")
    .filter({ hasText: /CSV.*Сервис временно недоступен/ });
  await expect(alert).toBeInViewport();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(alert).toHaveCount(0);
});

for (const width of [320, 1440]) {
  test(`Пустой курс ведёт к заявкам без дублирования подсказок, ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await mockSession(page, 2);
    await page.route("**/api/courses/42/journal/**", (route) =>
      route.fulfill({
        json: list(route.request().url().includes("/sessions?") ? [lesson] : []),
      }),
    );
    await page.goto(path);
    const settings = page.getByRole("link", { name: "Открыть настройки курса" });
    for (const [section, name] of [
      ["attendance", /посещаемость/],
      ["grades", /^Оценки$/],
    ] as const) {
      await page.getByRole("button", { name }).click();
      await expect(settings).toBeVisible();
      await expect(settings).toHaveAttribute("href", "/catalog/courses/42/settings/about");
      await expect(page.getByText("Оценок пока нет")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Поставить оценку" })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await test.info().attach(`empty-${section}-${width}`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: "image/png",
      });
    }
  });
}

test("Оценки занятия открываются с фильтром и выбранным занятием в форме", async ({ page }) => {
  await page.goto("/api/journal-demo");
  await page.getByRole("button", { name: /Отметить посещаемость · Океаны/ }).click();
  await expect(page.getByRole("button", { name: /Отметить оставшихся/ })).toBeVisible();
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await test.info().attach(`attendance-${width}`, {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
  }
  const filtered = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname.endsWith("/journal/grades") && url.searchParams.get("session_id") === "1";
  });
  await page.getByRole("button", { name: /Оценки занятия · Океаны/ }).click();
  await filtered;
  await expect(page.getByText("92 из 100")).toBeVisible();
  await page.getByRole("button", { name: "Поставить оценку" }).click();
  await expect(page.getByRole("dialog")).toContainText("Океаны Земли");
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const dialog = page.getByRole("dialog");
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await test.info().attach(`grade-editor-${width}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  }
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Все оценки курса" }).click();
  await expect(page.getByRole("button", { name: "Все оценки курса" })).toHaveCount(0);
});

test("Оценка выбывшего остаётся доступна без зачисленных учеников", async ({ page }) => {
  await mockSession(page, 2);
  await page.route("**/api/courses/42/journal/**", (route) => {
    const part = new URL(route.request().url()).pathname.split("/").pop();
    const items = part === "grades"
      ? [{ id: 8, student_id: 9, value: 70, comment: "Зачёт", session_id: 7 }]
      : part === "students" ? [{ ...student, is_enrolled: false }] : [lesson];
    return route.fulfill({ json: list(items) });
  });
  await page.goto(path + "?section=grades");
  await expect(page.getByText("На курсе пока нет зачисленных учеников")).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Ирина Ли");
  await expect(page.getByText("70 из 100")).toBeVisible();
  await expect(page.getByRole("button", { name: "Поставить оценку" })).toHaveCount(0);
});

test("Пустая посещаемость при наличии учеников предлагает повторить загрузку", async ({ page }) => {
  await mockSession(page, 2);
  let loaded = false;
  await page.route("**/api/courses/42/journal/**", (route) => {
    const part = new URL(route.request().url()).pathname.split("/").pop();
    const items = part === "sessions" ? [lesson]
      : part === "students" ? [student]
      : loaded ? [{ ...student, status: null }] : [];
    return route.fulfill({ json: list(items) });
  });
  await page.goto(path);
  await page.getByRole("button", { name: /Отметить посещаемость/ }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "полный список" }),
  ).toHaveText("Не удалось получить полный список для отметки посещаемости.");
  await expect(page.getByText("На курсе пока нет зачисленных учеников")).toHaveCount(0);
  loaded = true;
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByRole("button", { name: /Отметить · Ирина/ })).toBeVisible();
});

test("Противоречивый ответ списка учеников не скрывает оценки и не ведёт к зачислению", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.route("**/api/courses/42/journal/**", (route) => {
    const part = new URL(route.request().url()).pathname.split("/").pop();
    if (part === "students")
      return route.fulfill({ json: { ...list([]), total: 1 } });
    return route.fulfill({
      json: list(part === "grades"
        ? [{ id: 3, student_id: 9, session_id: 7, value: 74, comment: null }]
        : [lesson]),
    });
  });
  await page.goto(path + "?section=grades");
  await expect(
    page.getByRole("alert").filter({ hasText: "Не удалось загрузить" }),
  ).toHaveText("Не удалось загрузить список учеников или занятий.");
  await expect(page.getByRole("table")).toContainText("74 из 100");
  await expect(page.getByRole("link", { name: "Открыть настройки курса" })).toHaveCount(0);
});
