import { type Page } from "@playwright/test";
import { test, expect, mockSession, openCourseSections } from "./fixtures";
import { openLessonCreator } from "./exams-helpers";

const lesson = "/catalog/courses/71/72/73";
const exam = lesson + "/74";
const open = (page: Page) =>
  page.getByRole("button", { name: "Начать попытку" });
const resume = (page: Page) =>
  page.getByRole("button", { name: "Продолжить попытку" });
const finish = (page: Page) =>
  page.getByRole("button", { name: "Завершить попытку" });

async function catalog(page: Page) {
  const menu = page.getByLabel("Меню", { exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Каталог курсов" }).click();
  await expect(page).toHaveURL(/catalog\/all/);
}

test("После ухода через шапку ответы и подсказка вернутся без нового старта", async ({
  page,
}) => {
  let starts = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/start")) starts++;
  });
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByText("Меркурий", { exact: true }).click();
  await page.getByText("Показать подсказку").click();
  const timer = page.getByRole("timer");
  await expect(timer).toBeVisible();
  await catalog(page);
  await page.goBack();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).toBeChecked({ timeout: 2500 });
  await expect(page.getByText(/маленькая планета/)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Урок" })).toHaveCount(0);
  await page.getByRole("button", { name: "К условиям" }).click();
  await expect(resume(page)).toBeFocused();
  await page.getByRole("link", { name: "К уроку", exact: true }).click();
  await expect(page).toHaveURL(lesson);
  await page.getByRole("button", { name: "Открыть тест" }).click();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).toBeChecked();
  expect(starts).toBe(1);
});

test("Смешанная попытка восстанавливает порядок, ввод, отметки и точный пакет сдачи", async ({
  page,
}) => {
  await page.goto("/api/exam-mixed");
  await expect(page.getByText(/баллы пока не начисляются/)).toHaveCount(0);
  await open(page).click();
  await expect(page.getByText(/максимум 67% при пороге 70%/)).toBeVisible();
  await page.getByText("Меркурий", { exact: true }).click();
  await page.getByText("Показать подсказку").click();
  await page.getByRole("button", { name: "К пропуску" }).click();
  const text = page.getByRole("textbox", { name: "Ваш ответ" });
  await expect(text).toBeFocused();
  await text.fill("Луна");
  await text.press("Enter");
  await page.getByText("Сатурн", { exact: true }).click();
  await page.getByText("Юпитер", { exact: true }).click();
  await page.reload();
  await resume(page).click();
  await expect(text).toHaveValue("Луна");
  await expect(page.getByLabel("Юпитер")).toBeChecked();
  await expect(page.getByText("Ответов 3 из 3")).toBeVisible();
  const sent = page.waitForRequest((r) =>
    r.url().endsWith("/78/submit-with-feedback"),
  );
  await finish(page).click();
  expect((await sent).postDataJSON()).toEqual({
    answers: [
      {
        question_id: 75,
        hint_used: true,
        answer: { selected_option_ids: [76] },
      },
      { question_id: 82, hint_used: false, answer: { text: "Луна" } },
      {
        question_id: 79,
        hint_used: false,
        answer: { selected_option_ids: [81, 80] },
      },
    ],
  });
  await expect(page.getByText("67%", { exact: true })).toBeVisible();
  await expect(page.getByText("Ваш ответ — Луна")).toBeVisible();
  await expect(page.getByText(/Правильный ответ —/)).toHaveCount(0);
  await expect(page.getByText(/максимум 67% при пороге 70%/)).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain("Луна");
  await page.getByRole("button", { name: "К попыткам" }).click();
  await expect(page.getByRole("button", { name: /Попытка №1/ })).toBeFocused();
  await page.getByRole("button", { name: /Попытка №1/ }).click();
  await expect(page.getByText("Ваш ответ — Луна")).toBeVisible();
  await expect(page.getByText(/максимум 67% при пороге 70%/)).toBeVisible();
  await expect(
    page.getByText(/Правильные ответы откроются 1 июня 2032/),
  ).toBeVisible();
  await expect(page.getByText(/Правильный ответ —/)).toHaveCount(0);
});

test("Другой профиль в той же вкладке не видит черновик", async ({ page }) => {
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByText("Меркурий", { exact: true }).click();
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({
      json: { id: 987, role_id: 1, first_name: "Иван", last_name: "Иванов" },
    }),
  );
  await page.reload();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).not.toBeChecked();
});

test("После принятой сдачи повторяет только чтение результата", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByText("Меркурий", { exact: true }).click();
  let submits = 0;
  page.on("request", (r) => {
    if (r.url().includes("/78/submit")) submits++;
  });
  await page.route(
    "**/test-attempts/78/result",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await finish(page).click();
  await expect(page.getByText(/Ответы приняты/)).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Загрузить результат" }).click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  expect(submits).toBe(1);
});

test("На закрытом тесте ученик видит историю и возвращается в курс", async ({
  page,
}) => {
  await page.goto("/api/exam-closed");
  await expect(open(page)).toHaveCount(0);
  await expect(page.getByText("Приём ответов завершён")).toBeVisible();
  await page.getByRole("button", { name: /Попытка №1/ }).click();
  await expect(page.getByText("Правильный ответ — Меркурий")).toBeVisible();
  await page.getByRole("link", { name: "К курсу", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Основы астрономии", level: 2 }),
  ).toBeVisible();
});

test("Преподаватель не видит вопросы ученика по прямой ссылке", async ({
  page,
}) => {
  await page.request.get("/api/exam-teacher", { maxRedirects: 0 });
  await page.goto(exam);
  await expect(
    page.getByRole("alert").filter({ hasText: "только ученикам" }),
  ).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await page.getByRole("link", { name: "К уроку", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Редактировать тест" }),
  ).toBeVisible();
});

test("Сбой истории не разрешает новый старт с неизвестным лимитом, затем обновление", async ({
  page,
}) => {
  await page.route(
    "**/tests/74/attempts",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await page.goto("/api/exam-session");
  await expect(
    page.getByRole("alert").filter({ hasText: /попытки/i }),
  ).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Обновить" }).click();
  await expect(open(page)).toBeVisible();
});

test("Старт не списывает ещё одну попытку при потере ответа", async ({
  page,
}) => {
  let starts = 0;
  await page.route("**/tests/74/start", async (route) => {
    starts++;
    await route.fetch();
    await route.fulfill({ status: 504, json: {} });
  });
  await page.goto("/api/exam-session");
  await open(page).click();
  await expect(page.getByRole("timer")).toBeVisible();
  expect(starts).toBe(1);
});

test("У преподавателя доступные политики привязаны к полям и Escape возвращает фокус", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  const edit = page.getByRole("button", { name: "Редактировать тест" });
  await edit.click();
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const key = page.getByRole("combobox", { name: "Правильные ответы" });
  await key.focus();
  await key.press("ArrowDown");
  await expect(
    page.getByRole("option", { name: "Только в отзыве" }),
  ).toBeVisible();
  await expect(page.getByRole("option", { name: "Сразу" })).toHaveCount(0);
  await key.press("Escape");
  await expect(key).toBeFocused();
  const hint = page.getByRole("combobox", { name: "Подсказки" });
  await hint.focus();
  await hint.press("ArrowDown");
  await expect(
    page.getByRole("option", { name: "Только в отзыве" }),
  ).toHaveCount(0);
  await page.getByRole("option", { name: "Сразу" }).click();
  await page.keyboard.press("Escape");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Отмена" })
    .click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(edit).toBeFocused();
});

test("Лимит попыток и независимый от прошлого черновика повтор", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  for (const choice of ["Венера", "Меркурий"]) {
    await open(page).click();
    await expect(page.getByLabel("Венера")).not.toBeChecked();
    await page.getByText(choice, { exact: true }).click();
    await finish(page).click();
    await page.getByRole("button", { name: "К попыткам" }).click();
  }
  await expect(page.getByText("Попытки исчерпаны")).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Попытка №/ })).toHaveCount(2);
});
test("Отказ sessionStorage не ломает попытку и предупреждает о риске", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === sessionStorage) throw new DOMException("Storage disabled");
      return write.call(this, k, v);
    };
  });
  await page.goto("/api/exam-session");
  await open(page).click();
  await page.getByText("Меркурий", { exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Хранилище недоступно" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "К условиям" }).click();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).toBeChecked();
  await finish(page).click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "К попыткам" }).click();
  await page.getByRole("button", { name: /Попытка №1/ }).click();
  await expect(
    page.getByText(/Правильные ответы откроются 1 июня 2032/),
  ).toBeVisible();
});
test("Пустой тест и загрузка без ложного старта", async ({ page }) => {
  let release!: () => void;
  const wait = new Promise<void>((ok) => (release = ok));
  await page.route("**/tests/74", async (r) => {
    await wait;
    await r.continue();
  });
  await page.goto("/api/exam-empty");
  await expect(page.getByText("Загружаем условия…")).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  release();
  await expect(page.getByText("В тесте пока нет вопросов")).toBeVisible();
  await expect(open(page)).toHaveCount(0);
});

test("Сессия сменилась, старый черновик недоступен даже при одинаковом профиле", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByText("Меркурий", { exact: true }).click();
  await page.context().addCookies([
    {
      name: "lotos_session",
      value: "other",
      url: new URL(page.url()).origin,
    },
  ]);
  await page.reload();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).not.toBeChecked();
});

test("Обратная навигация клавиатурой сохраняет видимость легенды и фокуса", async ({
  page,
}) => {
  await page.goto("/api/exam-mixed");
  await open(page).click();
  await finish(page).focus();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Shift+Tab");
    const positions = await page.evaluate(() => {
      const control = document.activeElement!;
      const box = control
        .closest("fieldset")!
        .querySelector("legend")!
        .getBoundingClientRect();
      const timer = document
        .querySelector('[role="timer"]')!
        .parentElement!.getBoundingClientRect();
      return {
        label: box.top,
        focused: control.getBoundingClientRect().top,
        end: timer.bottom,
      };
    });
    expect(positions.focused).toBeGreaterThanOrEqual(positions.end);
    expect(positions.label).toBeGreaterThanOrEqual(positions.end);
  }
  await expect(
    page.getByRole("button", { name: "Показать подсказку" }),
  ).toBeFocused();
});

test("Семь ширин — шапка, длинные данные, попытка и разбор", async ({
  page,
}, info) => {
  const widths =
    info.project.name === "desktop"
      ? [768, 1024, 1159, 1160, 1440]
      : [320, 390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 640 : 900 });
    await page.goto("/api/exam-long");
    const check = async () => {
      await expect(page.getByRole("banner")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("header summary[aria-label=Меню]")).toHaveCount(
        1,
      );
      expect(
        await page.locator("header summary[aria-label=Меню]").isVisible(),
      ).toBe(width < 1160);
      if (width <= 390) {
        const controls = await page
          .getByRole("link", { name: /^(К курсу|К уроку|Тест)$/ })
          .or(
            page.getByRole("button", {
              name: /^(К условиям|К пропуску|К попыткам|Начать попытку|Завершить попытку)$/,
            }),
          )
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const { width, height } = node.getBoundingClientRect();
              return { name: node.textContent, size: Math.min(width, height) };
            }),
          );
        expect(controls.length).toBeGreaterThanOrEqual(3);
        for (const control of controls)
          expect(control.size, control.name ?? "").toBeGreaterThanOrEqual(44);
      }
    };
    await expect(open(page)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Тест", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await check();
    await open(page).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await check();
    await page.getByText("Меркурий", { exact: true }).click();
    await page
      .getByRole("textbox", { name: "Ваш ответ" })
      .fill("Луна".repeat(80));
    await page.getByText("Юпитер", { exact: true }).click();
    await finish(page).click();
    await expect(
      page.getByRole("button", { name: "К попыткам" }),
    ).toBeVisible();
    await check();
    await page.getByRole("button", { name: "К попыткам" }).click();
    await page.getByRole("button", { name: /Попытка №1/ }).click();
    await expect(page.getByText(/максимум 67% при пороге 70%/)).toBeVisible();
    await expect(
      page.getByText(/Правильные ответы откроются 1 июня 2032/),
    ).toBeVisible();
    await check();
  }
});

test("Таймер привязан к абсолютному сроку с миллисекундами, а не к числу тиков", async ({
  page,
}) => {
  const now = new Date("2030-01-02T03:04:05.350Z");
  await page.clock.setFixedTime(now);
  await page.route("**/tests/74", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({
      response,
      json: {
        ...body,
        deadline_at: body.attempt_id
          ? new Date(now.getTime() + 900000).toISOString()
          : null,
      },
    });
  });
  await page.goto("/api/exam-open");
  await open(page).click();
  const timer = page.getByRole("timer");
  await expect(timer).toHaveText("Осталось 15:00", { timeout: 2500 });
  await page.getByLabel("Меркурий").check();
  await page.clock.setFixedTime(new Date(now.getTime() + 842000));
  await expect(timer).toHaveText("Осталось 0:58");
  await expect(page.getByText("Осталась минута или меньше")).toBeAttached();
  await page.clock.setFixedTime(new Date(now.getTime() + 900000));
  await expect(page.getByText(/Время попытки истекло/)).toBeVisible();
  await expect(finish(page)).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Object.keys(sessionStorage).filter((k) => k.startsWith("exam:"))
            .length,
      ),
    )
    .toBe(1);
  await page.clock.setFixedTime(new Date(now.getTime() + 845000));
  await expect(page.getByLabel("Меркурий")).toBeChecked();
  await page.reload();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).toBeChecked();
});

test("Без лимита нет таймера или обещания отсчёта, варианты доступны", async ({
  page,
}) => {
  await page.route("**/tests/74", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({
      response,
      json: {
        ...body,
        time_limit_seconds: null,
        deadline_at: null,
        rules: { ...body.rules, closes_at: null },
      },
    });
  });
  await page.goto("/api/exam-open");
  await open(page).click();
  await expect(page.getByLabel("Меркурий")).toBeAttached();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await expect(page.getByText(/При выходе время идёт/)).toHaveCount(0);
  await page.getByLabel("Меркурий").check();
  await finish(page).click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
});

test("Отложенный старт и запрет на повтор не предлагают немедленную сдачу", async ({
  page,
}) => {
  await page.route(
    "**/tests/74",
    (route) =>
      route.fulfill({ status: 403, json: { detail: "Тест ещё не открыт" } }),
    { times: 1 },
  );
  await page.goto("/api/exam-session");
  await expect(page.getByText("Тест ещё не открыт")).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Обновить" }).click();
  await page.route("**/tests/74/start", (route) =>
    route.fulfill({
      status: 403,
      json: {
        detail:
          "You are blocked from taking this test until 2031-05-01 10:00:00+00:00",
      },
    }),
  );
  await open(page).click();
  await expect(
    page.getByText(/Следующая попытка доступна с .*2031/),
  ).toBeVisible();
  await expect(finish(page)).toHaveCount(0);
});

test("На результате после прокрутки шапка не перекрывает ссылки урока", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByLabel("Меркурий").check();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await finish(page).click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  const lessonLink = page.getByRole("link", { name: "К уроку", exact: true });
  await expect(lessonLink).toBeVisible();
  await expect
    .poll(
      () =>
        lessonLink.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.top >=
              document.querySelector("header")!.getBoundingClientRect()
                .bottom &&
            el.contains(
              document.elementFromPoint(
                box.left + box.width / 2,
                box.top + box.height / 2,
              ),
            )
          );
        }),
      { timeout: 1800 },
    )
    .toBe(true);
});
test("Перед закрытием вместо безлимитного времени видны секунды и точный срок", async ({
  page,
}) => {
  await page.goto("/api/exam-short");
  await expect(open(page)).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^0:[01]\d$/, {
    timeout: 1800,
  });
  await expect(page.getByText(/Сдать до .*\d{2}:\d{2}:\d{2}/)).toBeVisible();
});
test("У преподавателя все политики целиком открыты поверх нижней панели", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  const edit = page.getByRole("button", { name: "Редактировать тест" });
  const height = async (locator: ReturnType<Page["getByRole"]>) =>
    locator.evaluate((el) => el.getBoundingClientRect().height);
  await edit.click();
  const settings = page.getByRole("button", { name: "Настройки", exact: true });
  await settings.click();
  for (const name of ["Подсказки", "Правильные ответы", "Ошибки"]) {
    const box = page.getByRole("combobox", { name });
    await box.press("ArrowDown");
    await expect(page.getByRole("option")).toHaveCount(4);
    await expect
      .poll(
        () =>
          page.getByRole("option").evaluateAll((options) =>
            options.every((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.height >= 44 &&
                el.contains(
                  document.elementFromPoint(
                    r.x + r.width / 2,
                    r.y + r.height / 2,
                  ),
                )
              );
            }),
          ),
        { timeout: 2500 },
      )
      .toBe(true);
    await expect(page.getByRole("dialog")).not.toContainText(
      /\b(option|selected|available)\b/,
    );
    await box.press("Escape");
    expect(
      await box.evaluate(
        (el) => el.closest(".text-field")!.getBoundingClientRect().height,
      ),
    ).toBeGreaterThanOrEqual(44);
  }
  expect(await height(settings)).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  expect(await height(edit)).toBeGreaterThanOrEqual(44);
});

test("Шаги редактора сохраняют фокус при переходах с клавиатуры", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  await page.getByRole("button", { name: "Редактировать тест" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Настройки", exact: true }).click();
  await dialog.getByRole("button", { name: "Далее" }).press("Enter");
  const question = dialog.getByRole("region", { name: "Вопрос 1 из 1" });
  await expect(question).toBeFocused({ timeout: 3500 });
  await page.keyboard.press("Tab");
  await expect(question.locator(":focus")).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).press("Enter");
  await expect(
    dialog.getByRole("region", { name: "Настройки теста" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("Время на прохождение, мин")).toBeFocused();
});

test("Ошибки редактора связаны с полями и снимаются при исправлении", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  await page.getByRole("button", { name: "Редактировать тест" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Настройки", exact: true }).click();
  for (const [name, button, corrected, error] of [
    ["Время на прохождение, мин", "Сохранить", "15", /от 1 минуты/],
    ["Всего вопросов", "Далее", "1", /Минимум 1/],
  ] as const) {
    const field = dialog.getByLabel(name);
    await field.fill("0");
    await dialog
      .getByRole("button", { name: button, exact: true })
      .press("Enter");
    await expect(dialog.getByRole("alert")).toHaveText(error);
    await expect(field).toBeFocused({ timeout: 3500 });
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription(error);
    await field.fill(corrected);
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
  }
});

for (const [role, session, path, other] of [
  ["Ученик", "exam-lesson", "students/my-courses", "documents-teacher"],
  ["Преподаватель", "exam-teacher", "teacher/courses", "access_token-test"],
] as const) {
  test(`${role} возвращается из урока к доступному курсу с модулем`, async ({
    page,
  }) => {
    await page.goto("/api/" + session);
    await expect(page).toHaveURL(lesson);
    const main = page.getByRole("main");
    await expect(main.locator("#lesson-heading")).toBeVisible();
    await expect(main.getByText(/Не удалось загрузить задания/)).toHaveCount(0);
    const theme = page.waitForResponse("**/api/courses/71/theme");
    await page.getByRole("link", { name: "Вернуться к курсу" }).click();
    await expect(page).toHaveURL("/catalog/courses/71");
    await expect(
      page.getByRole("heading", { name: "Основы астрономии", level: 2 }),
    ).toBeVisible();
    const courseModule = page
      .getByRole("main")
      .getByRole("listitem")
      .filter({
        has: page.getByRole("heading", { name: "Астрономия", exact: true }),
      });
    const material = courseModule
      .getByRole("link")
      .filter({ hasText: "Солнечная система" });
    await expect(material).toBeVisible();
    await expect(material).toHaveAttribute("href", lesson);
    if (session === "exam-teacher") await openCourseSections(page);
    await expect(
      page.getByRole("link", { name: "Настройки курса" }),
    ).toHaveCount(session === "exam-teacher" ? 1 : 0);
    expect((await theme).ok()).toBe(true);
  });

  test(`${role} видит только доступный курс своего профиля`, async ({
    request,
  }) => {
    for (const suffix of [
      "",
      "/modules/72",
      "/modules/72/materials/73",
      "/modules/72/materials/73/homework",
    ]) {
      const url = "/api/" + path + "/71" + suffix;
      expect((await request.get(url)).status()).toBe(401);
      const denied = await request.get(url, {
        headers: { Authorization: "Bearer " + other },
      });
      expect(denied.status()).toBe(403);
    }
  });
}

test("В редакторе вопроса доступны меню блока, формат и отметка правильного ответа", async ({
  page,
}, info) => {
  const touch = info.project.use.hasTouch;
  await page.goto("/api/exam-teacher");
  await page.getByRole("button", { name: "Редактировать тест" }).click();
  const dialog = page.getByRole("dialog");
  const button = (name: string) =>
    dialog.getByRole("button", { name, exact: true });
  const checkSize = async (control: ReturnType<typeof button>) => {
    await expect(control).toBeVisible();
    if (!touch) return;
    const rect = await control.boundingBox();
    expect(
      Math.min(rect!.width, rect!.height),
      (await control.getAttribute("aria-label")) ?? (await control.innerText()),
    ).toBeGreaterThanOrEqual(44);
  };
  const handle = button("Действия блока 1");
  await expect(
    dialog.getByRole("textbox", { name: "Вариант ответа 1", exact: true }),
  ).toBeVisible();
  for (const target of [
    handle,
    button("Отменить действие"),
    button("Повторить действие"),
    button("Добавить блок"),
  ])
    await checkSize(target);
  if (touch) await handle.tap({ position: { x: 3, y: 3 } });
  else await handle.press("Enter");
  const menu = dialog.getByRole("menu", { name: "Действия блока" });
  const items = menu.getByRole("menuitem");
  await expect(items.first()).toBeFocused();
  for (const item of await items.all()) await checkSize(item);
  await page.keyboard.press("End");
  await expect(items.last()).toBeFocused();
  await expect(items.last()).toBeInViewport({ ratio: 0.96 });
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("menu", { name: "Тип блока" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(handle).toBeFocused();
  const answer = dialog
    .getByText("Правильный ответ", { exact: true })
    .first()
    .locator("..");
  await checkSize(answer);
  const checkbox = dialog.getByRole("checkbox", {
    name: /Правильный ответ — Вариант ответа 1/,
  });
  await expect(checkbox).not.toBeChecked();
  if (touch) await answer.tap({ position: { x: 12, y: 4 } });
  else await checkbox.press("Space");
  await expect(checkbox).toBeChecked();
  await button("Добавить блок").click();
  const add = button("Добавить элемент");
  await checkSize(add);
  await add.click();
  const options = dialog
    .getByRole("listbox", { name: "Доступные блоки" })
    .getByRole("option");
  await expect(options.first()).toBeVisible();
  for (const option of await options.all()) await checkSize(option);
  await page.keyboard.press("Escape");
  await expect(options).toHaveCount(0);
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test("Редактор урока сохраняет клавиатурный доступ к меню вставки блока", async ({
  page,
}, info) => {
  await openLessonCreator(page);
  await page.getByPlaceholder("Название урока").fill("Телескоп");
  if (info.project.use.hasTouch) {
    const choices = page
      .getByRole("dialog")
      .locator("label")
      .filter({ has: page.getByRole("radio"), hasText: /\S/ });
    await expect(choices).toHaveCount(5);
    for (const row of await choices.all()) {
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  }
  await page.getByText("Текстовый материал", { exact: true }).click();
  await page.getByRole("button", { name: "Далее" }).click();
  const dialog = page.getByRole("dialog");
  const add = dialog.getByRole("button", { name: "Добавить элемент" });
  if (info.project.use.hasTouch) await add.tap({ position: { x: 4, y: 4 } });
  else await add.press("Enter");
  const options = dialog
    .getByRole("listbox", { name: "Доступные блоки" })
    .getByRole("option");
  await expect(options.first()).toBeVisible();
  const saveButton = dialog.getByRole("button", { name: "Сохранить" });
  const menuBox = (await dialog
    .getByRole("listbox")
    .locator("..")
    .boundingBox())!;
  const saveBox = (await saveButton.boundingBox())!;
  expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(saveBox.y);
  await expect(options.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(options.nth(1)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).toHaveCount(0);
  const content = dialog.locator("[contenteditable=true]").first();
  await expect(content).toBeFocused();
  await content.fill("Как устроен телескоп?");
  for (const [button, field] of [
    ["Ссылка", "Адрес ссылки"],
    ["Формула в строке", "Формула LaTeX"],
  ]) {
    await content.press("End");
    await content.press(
      button === "Ссылка" ? "ControlOrMeta+a" : "Shift+ArrowLeft",
    );
    const toolbar = dialog.getByRole("group", {
      name: "Форматирование текста",
    });
    await expect(toolbar).toBeVisible();
    const tools = toolbar.getByRole("button");
    await expect(tools).toHaveCount(6);
    for (const tool of await tools.all()) {
      const size = await tool.boundingBox();
      const target = info.project.use.hasTouch ? 44 : 32;
      expect(size?.width).toBe(target);
      expect(size?.height).toBe(target);
    }
    const item = toolbar.getByRole("button", { name: button, exact: true });
    await expect(item).toBeInViewport({ ratio: 0.98 });
    if (info.project.use.hasTouch) await item.tap();
    else {
      await content.press("Tab");
      await expect(tools.first()).toBeFocused();
      for (let n = 0; n < (button === "Ссылка" ? 4 : 5); n++)
        await page.keyboard.press("Tab");
      await expect(item).toBeFocused();
      await page.keyboard.press("Enter");
    }
    const input = dialog.getByRole("textbox", { name: field });
    await expect(input).toBeFocused();
    const controls = input.locator("..").locator("input,button");
    for (const control of await controls.all()) {
      const rect = await control.boundingBox();
      expect(Math.min(rect!.height, rect!.width)).toBeGreaterThanOrEqual(
        info.project.use.hasTouch ? 44 : 28,
      );
      await expect(control).toBeInViewport({ ratio: 0.98 });
    }
    await input.press("Escape");
    await expect(content).toBeFocused();
    await content.press("End");
  }
  await expect(dialog.getByRole("button", { name: "Сохранить" })).toBeEnabled();
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test("Уже выданный вариант доступен без истории и повторного старта", async ({
  page,
}) => {
  let starts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/start")) starts++;
  });
  await page.goto("/api/exam-open");
  await expect(open(page)).toBeEnabled();
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/tests/74/attempts", async (route) => {
    await waiting;
    await route.fulfill({ status: 503, json: {} });
  });
  try {
    await open(page).click();
    await expect(page.getByLabel("Меркурий")).toBeVisible({ timeout: 5000 });
    await page.getByLabel("Меркурий").check();
    await page.reload();
    await expect(resume(page)).toBeEnabled();
    await expect(page.getByRole("timer")).toBeVisible();
    await expect(page.getByText("№0")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(
    page.getByRole("alert").filter({ hasText: "попытки" }),
  ).toBeVisible();
  await resume(page).click();
  await expect(page.getByLabel("Меркурий")).toBeChecked();
  await expect(page.getByText("Попытка №1")).toHaveCount(0);
  expect(starts).toBe(1);
});

test("Длинное условие с формулой и изображением не прячет пропущенное поле", async ({
  page,
}) => {
  const formula = "$\\frac{" + "x".repeat(110) + "}{1}$";
  const condition =
    "![Схема системы](/logo.svg)\n\n" + "Условие задачи ".repeat(200) + formula;
  await page.route("**/materials/73/tests/74", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    if (data.questions.length) {
      data.questions[0].text = condition;
      data.questions[0].options[1].content = formula;
    }
    await route.fulfill({ response, json: data });
  });
  await page.route("**/test-attempts/78/result", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.questions_results[0].question_text = condition;
    data.questions_results[0].options[1].content = formula;
    await route.fulfill({ response, json: data });
  });
  await page.goto("/api/exam-open");
  await open(page).click();
  const image = page.getByRole("img", { name: "Схема системы" });
  await expect(image).toBeVisible({ timeout: 3500 });
  await expect(page.locator("math")).toHaveCount(2);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole("button", { name: "К пропуску" }).click();
  const first = page.getByRole("radio").first();
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport({ ratio: 1 });
  await page.getByRole("radio").last().check();
  await finish(page).click();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await expect(image).toBeVisible();
  await expect(page.locator("math")).toHaveCount(3);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("Завершённая в другой вкладке попытка очищает черновик при возврате", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByLabel("Меркурий").check();
  const draftCount = () =>
    page.evaluate(
      () =>
        Object.keys(sessionStorage).filter((k) => k.startsWith("exam:")).length,
    );
  expect(await draftCount()).toBe(1);
  const response = await page.request.post(
    "/api/students/my-courses/71/modules/72/materials/73/tests/74/attempts/78/submit-with-feedback",
    {
      headers: { Authorization: "Bearer access_token-test" },
      data: {
        answers: [{ question_id: 75, answer: { selected_option_ids: [77] } }],
      },
    },
  );
  expect(response.ok()).toBeTruthy();
  await page.getByRole("button", { name: "К условиям" }).click();
  await expect(page.getByRole("button", { name: /Попытка №1/ })).toBeVisible();
  await expect.poll(draftCount, { timeout: 3000 }).toBe(0);
});

test("Защита страницы теста различает отказ и сбой модуля до загрузки вопросов", async ({
  page,
}) => {
  const retry = page.getByRole("button", { name: "Повторить", exact: true });
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/tests/74"))
      requests.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  await mockSession(page, 1, "signed-in");
  await page.goto(exam);
  await expect(
    page.getByRole("alert").filter({ hasText: /Недостаточно прав.*модул/ }),
  ).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await expect(retry).toHaveCount(0);
  expect(requests).toHaveLength(0);

  await mockSession(page, 1, "exam-unavailable");
  await page.reload();
  await expect(
    page.getByRole("alert").filter({ hasText: /временно недоступен/ }),
  ).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await expect(retry).toBeVisible();
  expect(requests).toHaveLength(0);

  await mockSession(page, 1);
  page.on("response", (response) => {
    if (
      response.request().isNavigationRequest() &&
      new URL(response.url()).pathname === exam
    )
      requests.push(`document ${response.status()}`);
  });
  await retry.click();
  await expect(open(page)).toBeVisible();
  await expect(retry).toHaveCount(0);
  expect(requests[0]).toBe("document 200");
  const testPath = "/api/students/my-courses/71/modules/72/materials/73/tests/74";
  expect(requests.slice(1).sort()).toEqual([
    `GET ${testPath}`,
    `GET ${testPath}/attempts`,
  ]);
});

test("Изменение вопроса проверяет роль, номер и возвращает только вопрос", async ({
  request,
}) => {
  const url =
    "/api/test/courses/71/modules/72/materials/73/tests/74/questions/75";
  const data = {
    text: "Планета у Солнца?",
    option_updates: [
      { id: 77, content: "Венера", is_correct: false },
      { id: 76, content: "Меркурий", is_correct: true },
    ],
  };
  await request.get("/api/exam-teacher", { maxRedirects: 0 });
  const { cookies } = await request.storageState();
  const teacher = cookies.find((cookie) => cookie.name === "access_token");
  expect(teacher).toBeDefined();
  const headers = { Authorization: "Bearer " + teacher!.value };
  const denied = await request.put(url, {
    headers: { Authorization: "Bearer access_token-test" },
    data,
  });
  expect(denied.status()).toBe(403);
  expect((await request.put(url + "0", { headers, data })).status()).toBe(404);
  const [first, second] = data.option_updates;
  for (const updates of [
    [first],
    [second, second],
    [first, { ...second, id: 99 }],
  ]) {
    expect(
      (
        await request.put(url, { headers, data: { option_updates: updates } })
      ).status(),
    ).toBe(409);
  }
  expect(
    (
      await request.put(url, {
        headers,
        data: { option_updates: [first, { ...second, is_correct: false }] },
      })
    ).status(),
  ).toBe(400);
  const response = await request.put(url, { headers, data });
  expect(await response.json()).toMatchObject({
    id: 75,
    test_id: 74,
    text: data.text,
    options: [{ id: 77 }, { id: 76, is_correct: true }],
  });
});

test("После конфликта отдельных ответов завершение требует подтверждения и не повторяет пакет", async ({
  page,
}) => {
  let batches = 0;
  let finishes = 0;
  let single = 0;
  await page.route("**/materials/73/tests/74", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    if (data.attempt_id)
      data.questions.push({
        ...data.questions[0],
        id: 79,
        position: 2,
        text: "Планета с кольцами?",
        options: [
          { id: 81, content: "Сатурн" },
          { id: 83, content: "Земля" },
        ],
      });
    data.num_questions = 2;
    await route.fulfill({ response, json: data });
  });
  await page.route("**/78/submit-with-feedback", (route) => {
    batches++;
    return route.fulfill({
      status: 409,
      json: {
        detail:
          "Уже сохранены отдельные ответы. Завершите попытку через finish",
      },
    });
  });
  await page.route("**/78/finish", (route) => {
    finishes++;
    return finishes === 1
      ? route.fulfill({
          status: 400,
          json: { detail: "You must answer all questions. Answered: 1/2" },
        })
      : route.fulfill({
          json: { id: 78, blocked: false, score: 50, passed: false },
        });
  });
  await page.route("**/78/answer", (route) => {
    single++;
    if (single === 1) {
      expect(route.request().postDataJSON().question_id).toBe(75);
      return route.fulfill({
        status: 400,
        json: { detail: "You have already answered this question" },
      });
    }
    expect(route.request().postDataJSON()).toMatchObject({
      question_id: 79,
      answer: { selected_option_ids: [81] },
    });
    return route.fulfill({
      status: 201,
      json: { id: 1, test_attempt_id: 78, question_id: 79 },
    });
  });
  await page.route("**/78/result", (route) =>
    route.fulfill({
      json: {
        attempt_id: 78,
        attempt_number: 1,
        score: 50,
        passed: false,
        test_title: "Солнечная система",
        questions_results: [
          {
            question_id: 75,
            question_text: "Какая планета ближе всего к Солнцу?",
            options: [{ id: 77, content: "Венера" }],
            student_answer: { selected_option_ids: [77] },
          },
          {
            question_id: 79,
            question_text: "Планета с кольцами?",
            options: [{ id: 81, content: "Сатурн" }],
            student_answer: { selected_option_ids: [81] },
          },
        ],
      },
    }),
  );
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByLabel("Меркурий").check();
  await page.getByLabel("Сатурн").check();
  await finish(page).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "останутся без изменений" }),
  ).toBeFocused();
  expect(finishes).toBe(0);
  await page
    .getByRole("button", { name: "Завершить с сохранёнными ответами" })
    .click();
  await expect(page.getByText("50%", { exact: true })).toBeVisible();
  await expect(page.getByText("Ваш ответ — Венера")).toBeVisible();
  await expect(page.getByText("Ваш ответ — Сатурн")).toBeVisible();
  expect([batches, finishes, single]).toEqual([1, 2, 2]);
});

test("Несуществующий модуль показывает 404 без содержимого теста", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.goto("/catalog/courses/71/999/73/74");
  await expect(page.getByText("404", { exact: true })).toBeVisible();
  await expect(page.getByText("Солнечная система")).toHaveCount(0);
  await expect(open(page)).toHaveCount(0);
});

test("Продолжение сверяет вариант после сдачи из другой вкладки без нового старта", async ({
  page,
}) => {
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByLabel("Меркурий").check();
  await page.getByRole("button", { name: "К условиям" }).click();
  await expect(resume(page)).toBeEnabled();
  const other = await page.context().newPage();
  await other.goto(exam);
  await resume(other).click();
  await other.getByLabel("Венера").check();
  await finish(other).click();
  await expect(other.getByText("0%", { exact: true })).toBeVisible();
  await other.close();
  await resume(page).click();
  await expect(page.getByText("Ваш ответ — Венера")).toBeVisible();
  await expect(finish(page)).toHaveCount(0);
});

test("Завершённая попытка и недоступный разбор повторяют только чтение", async ({
  page,
}) => {
  let posts = 0;
  await page.route("**/78/submit-with-feedback", (route) => {
    posts++;
    return route.fulfill({
      status: 400,
      json: { detail: "Test already finished" },
    });
  });
  await page.route("**/78/result", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/api/exam-open");
  await open(page).click();
  await page.getByLabel("Меркурий").check();
  await finish(page).click();
  const retry = page.getByRole("button", { name: "Загрузить результат" });
  await retry.click();
  await expect(retry).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Повторить отправку" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(sessionStorage).some((k) => k.startsWith("exam:")),
    ),
  ).toBeFalsy();
  expect(posts).toBe(1);
});

test("Открытое меню вставки не сдвигает сохранение текстового урока при нажатии", async ({
  page,
}, info) => {
  const created: unknown[] = [];
  await page.route("**/teacher/courses/71/modules/72/materials", (route) => {
    const data = route.request().postDataJSON();
    created.push(data);
    return route.fulfill({
      status: 201,
      json: { ...data, id: 95, module_id: 72, files: [] },
    });
  });
  await openLessonCreator(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Название урока").fill("Телескоп");
  await dialog.getByText("Текстовый материал", { exact: true }).click();
  await dialog.getByRole("button", { name: "Далее" }).click();
  await dialog
    .locator("[contenteditable=true]")
    .first()
    .fill("Как устроен телескоп?");
  const save = dialog.getByRole("button", { name: "Сохранить" });
  await expect(save).toBeEnabled();
  const before = (await save.boundingBox())!;
  await dialog.getByRole("button", { name: "Добавить элемент" }).click();
  await expect(dialog.getByRole("listbox")).toBeVisible();
  await expect(save).toBeInViewport({ ratio: 0.98 });
  expect((await save.boundingBox())!.y).toBeCloseTo(before.y, 0);
  if (info.project.use.hasTouch) await save.tap();
  else await save.click();
  await expect(dialog).toHaveCount(0);
  expect(created).toEqual([
    {
      title: "Телескоп",
      type: "text",
      text_content: "Как устроен телескоп?",
      position: 2,
      transcript: null,
      content_url: null,
    },
  ]);
});
