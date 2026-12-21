import { test, expect, mockSession } from "./fixtures";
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
  await page.getByLabel("Данные для экспорта").selectOption("grades");
  for (const id of [7, 8]) {
    await page
      .getByRole("button", { name: "Посещаемость · Геометрия №" + id })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Отметить оставшихся · Геометрия №" + id,
      }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Далее" }).click();
  await expect(page.getByText("Алгебра")).toBeVisible();
  await expect(page.getByRole("region", { name: "Страница 2" })).toBeFocused();
  await expect(page.getByLabel("Данные для экспорта")).toHaveValue("grades");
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
  await expect(
    page.getByRole("button", { name: /Удалить.*Геометрия/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "История" }).click();
  await expect(page.getByText("Было · 0")).toBeVisible();
  await expect(page.getByText("Стало · 85")).toBeVisible();
  await page.getByLabel("Данные для экспорта").selectOption("attendance");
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
  let mark: unknown, grade: Record<string, unknown> | undefined;
  await page.route("**/api/courses/42/journal/**", (route) => {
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
  await page.getByRole("button", { name: "Посещаемость" }).click();
  await page.getByText("Отметить оставшихся").click();
  await page.getByRole("button", { name: "Подтвердить" }).click();
  await expect
    .poll(() => mark)
    .toEqual({ entries: [{ student_id: 9, status: "present" }] });
  await page.getByRole("button", { name: "Оценки", exact: true }).click();
  await page.getByText("Новая оценка").click();
  await page.getByRole("combobox", { name: "Ученик" }).selectOption("9");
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
  await page.getByRole("button", { name: /Посещаемость/ }).click();
  await expect(page.getByText(/Выбыл/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Изменить.*Ирина/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Снять.*Ирина/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Удалить" })
    .click();
  await expect(page.getByText("На занятии пока нет учеников")).toBeVisible();
});
