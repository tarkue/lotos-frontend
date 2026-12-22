import { test, expect, mockSession } from "./fixtures";
const url = "/catalog/courses/71/72/73/74";
test("Явный старт, вариант и закрытый разбор", async ({ page }) => {
  await mockSession(page, 1);
  let starts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/start")) starts++;
  });
  await page.goto(url);
  const start = page.getByRole("button", { name: "Начать попытку" });
  await expect(start).toBeVisible();
  expect(starts).toBe(0);
  await start.click();
  await page.getByLabel("Венера").check();
  await page.getByRole("button", { name: "Завершить попытку" }).click();
  await expect(page.getByText("0%", { exact: true })).toBeVisible();
  await expect(page.getByText("Неверно", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Правильный ответ —/)).toHaveCount(0);
  await page.getByRole("button", { name: "К попыткам" }).click();
  await page.getByRole("button", { name: "Попытка №1 · 0%" }).click();
  await expect(page.getByText("Ваш ответ — Венера")).toBeVisible();
  expect(starts).toBe(1);
});
test("Отказ в доступе", async ({ page }) => {
  await mockSession(page, 1);
  await page.goto(url + "9");
  await expect(
    page.getByRole("alert").filter({ hasText: "Недостаточно прав" }),
  ).toBeVisible();
  await expect(page.getByText("Начать попытку")).toHaveCount(0);
});

test("Преподаватель проверяет сроки и сохраняет правила", async ({ page }) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/courses/71/72/73");
  await page.getByRole("button", { name: "Редактировать материал" }).click();
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await page.getByLabel("Время на прохождение, мин").fill("");
  await page.getByLabel("Вопросов в варианте").fill("2");
  await page.getByRole("button", { name: "Далее" }).click();
  await expect(page.getByLabel("Вопросов в варианте")).toBeFocused();
  await page.getByLabel("Вопросов в варианте").fill("1");
  await page.getByLabel("Максимум попыток").fill("3");
  await page.getByLabel("Закрытие", { exact: true }).fill("");
  await page.getByRole("button", { name: "Далее" }).click();
  await expect(
    page.getByText("Укажите дату закрытия для отложенного показа."),
  ).toBeVisible();
  await expect(page.getByLabel("Закрытие", { exact: true })).toBeFocused();
  await page.getByLabel("Закрытие", { exact: true }).fill("2033-01-10T10:00");
  const request = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/tests/74"),
  );
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  const body = (await request).postDataJSON();
  expect(body.time_limit_seconds).toBeNull();
  expect(body.rules).toMatchObject({
    max_attempts: 3,
    sample_size: 1,
    shuffle_options: true,
    shuffle_questions: true,
    hints: "never",
    mistakes: "after_close",
    correct_answers: "after_close",
  });
  expect(body.rules.closes_at).toBe(
    await page.evaluate(() => new Date("2033-01-10T10:00").toISOString()),
  );
  const edit = page.getByRole("button", { name: "Редактировать материал" });
  await expect(edit).toBeFocused();
  await edit.click();
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await expect(page.getByLabel("Максимум попыток")).toHaveValue("3");
  await expect(page.getByLabel("Время на прохождение, мин")).toHaveValue("");
});
test("Потеря ответа после сдачи открывает сохранённый результат", async ({
  page,
}) => {
  await page.goto("/api/exam-lost");
  await page.getByText("Начать попытку").click();
  await page.getByLabel("Меркурий").check();
  await page.getByText("Завершить попытку").click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await expect(page.getByText("Повторить отправку")).toHaveCount(0);
});
test("Продолжение не расходует попытку и соблюдает порядок варианта", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.context().addCookies([
    {
      name: "exam",
      value: "active",
      url: "http://127.0.0.1:" + (process.env.PORT || 3411),
    },
  ]);
  let starts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/start")) starts++;
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Продолжить попытку" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("radio").first()).toHaveAccessibleName("Венера");
  await expect(page.getByText("Показать подсказку")).toHaveCount(0);
  await page.getByRole("button", { name: "Завершить попытку" }).click();
  await expect(page.getByText("Ответьте на вопрос")).toBeVisible();
  expect(starts).toBe(0);
});

test("Подсказка и доступный разбор, повтор после сбоя отправки", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  await expect(page.getByText("Редактировать модуль")).toHaveCount(0);
  await page.getByRole("button", { name: "Начать попытку" }).click();
  await page.getByText("Показать подсказку").click();
  await expect(page.getByText(/самая маленькая планета/)).toBeVisible();
  await page.getByLabel("Меркурий").check();
  await page.route(
    "**/attempts/78/submit*",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await page.getByText("Завершить попытку").click();
  await expect(page.getByText(/Не удалось сдать попытку/)).toBeVisible();
  await expect(page.getByLabel("Меркурий")).toBeChecked();
  const request = page.waitForRequest((r) =>
    r.url().includes("/attempts/78/submit"),
  );
  await page.getByText("Повторить отправку").click();
  expect((await request).postDataJSON()).toEqual({
    answers: [
      {
        question_id: 75,
        hint_used: true,
        answer: { selected_option_ids: [76] },
      },
    ],
  });
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await expect(page.getByText("Правильный ответ — Меркурий")).toBeVisible();
});
test("Окончание времени закрывает отправку", async ({ page }) => {
  await page.goto("/api/exam-short");
  await page.getByText("Начать попытку").click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByText(/Время попытки истекло/)).toBeVisible({
    timeout: 25000,
  });
  await expect(page.getByText("Завершить попытку")).toHaveCount(0);
});
test("Сервер отклонил ответы на границе срока", async ({ page }) => {
  await page.goto("/api/exam-late");
  await page.getByText("Начать попытку").click();
  await page.getByLabel("Меркурий").check();
  await page.getByText("Завершить попытку").click();
  await expect(page.getByText(/Сервер не принял ответы/)).toBeVisible();
  await expect(page.getByText("0%", { exact: true })).toBeVisible();
  await expect(page.getByText("Ваш ответ — Нет ответа")).toBeVisible();
});
