import { chooseOption } from "./select";
import { expect, test, mockSession, openCourseSections } from "./fixtures";
async function openCourse(page: import("@playwright/test").Page) {
  await expect(page.getByRole("link", { name: /К курсу/ })).toHaveCount(0);
  const menu = page.getByRole("button", { name: /Разделы курса/ });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "О курсе", exact: true }).click();
}
const url = "/catalog/bank/811";
function bankItem(id: number, text: string, category: string) {
  return {
    id,
    text,
    category,
    difficulty: "medium",
    type: "single",
    generated_by_nn: false,
    options: [
      { content: "Да", is_correct: true },
      { content: "Нет", is_correct: false },
    ],
  };
}
function bankPage(rows: ReturnType<typeof bankItem>[], url: string) {
  const params = new URL(url).searchParams;
  const start = Number(params.get("offset"));
  const category = params.get("category");
  return rows
    .filter((q) => !category || q.category === category)
    .slice(start, start + Number(params.get("limit") ?? 50));
}
test("разделы банка переключаются с клавиатуры и сохраняют выбор", async ({ page }) => {
  await mockSession(page, 2);
  await page.goto(url);
  const nav = page.getByRole("navigation", { name: "Разделы банка вопросов" });
  const questions = nav.getByRole("button", { name: "Вопросы" });
  const analytics = nav.getByRole("button", { name: "Аналитика" });
  await expect(questions).toHaveAttribute("aria-pressed", "true");
  const first = page.getByRole("checkbox").first();
  await first.press("Space");
  await analytics.press("Enter");
  await expect(analytics).toHaveAttribute("aria-pressed", "true");
  await expect(questions).toHaveAttribute("aria-pressed", "false");
  await questions.press("Space");
  await expect(questions).toHaveAttribute("aria-pressed", "true");
  await expect(first).toBeChecked();
});

test("ученик не запрашивает банк", async ({ page }) => {
  await mockSession(page, 1);
  const hits: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("question-bank")) hits.push(r.url());
  });
  await page.goto(url);
  await expect(page.getByText("Нет доступа к банку вопросов")).toBeVisible();
  expect(hits).toEqual([]);
});
test("выбор и сборка с проверкой ревизии", async ({ page }) => {
  await mockSession(page, 2);
  await page.goto(url);
  await page.getByRole("checkbox").first().press("Space");
  await page.getByRole("button", { name: /Собрать тест/ }).click();
  const selected = page.getByRole("button", { name: /Выбрано вопросов · 1/ });
  const panel = page.locator(
    `[id="${await selected.getAttribute("aria-controls")}"]`,
  );
  await expect(panel).toHaveAttribute("hidden", "until-found");
  await panel.dispatchEvent("beforematch");
  await expect(selected).toHaveAttribute("aria-expanded", "true");
  await expect(panel).not.toHaveAttribute("hidden", /.*/);
  await selected.press("Enter");
  await expect(panel).toHaveAttribute("hidden", "until-found");
  await selected.press("Space");
  await expect(selected).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog").getByRole("list")).toBeVisible();
  await selected.press("Enter");
  await expect(selected).toHaveAttribute("aria-expanded", "false");
  await expect(selected).toBeFocused();
  await page.getByLabel("Название теста").fill("Контрольная");
  await expect(page.getByRole("dialog").getByText("Название теста", { exact: true })).toHaveCSS(
    "background-image",
    /rgb\(255, 255, 255\) 50%, rgb\(255, 255, 255\) 50%/,
  );
  const send = page.getByRole("button", { name: "Добавить в черновик" });
  await page.route(
    "**/question-bank/build-test",
    async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toMatchObject({
        question_ids: [11],
        expected_revision: 7,
        module_position: 2,
        material_position: 3,
        title: "Контрольная",
      });
      await route.fulfill({
        status: 409,
        json: { detail: "Черновик изменился" },
      });
    },
    { times: 1 },
  );
  await chooseOption(page.getByLabel(/Материал черновика/), /Океаны Земли/);
  await send.click();
  await expect(page.getByText(/Черновик изменился/)).toBeVisible();
  await page.route("**/811/draft", (route) =>
    route.fulfill({
      json: {
        revision: 8,
        content: {
          modules: [
            {
              title: "Новый модуль",
              position: 5,
              materials: [{ title: "Океаны", position: 4 }],
            },
          ],
        },
      },
    }),
  );
  await page.getByRole("button", { name: "Обновить черновик" }).click();
  await expect(page.getByLabel(/Материал черновика · версия 8/)).toBeVisible();
  await expect(page.getByText("Выберите материал")).toBeVisible();
  await expect(send).toBeDisabled();
  await chooseOption(page.getByLabel(/Материал черновика/), /Новый модуль.*Океаны/);
  const retry = page.waitForRequest("**/question-bank/build-test");
  await send.click();
  expect((await retry).method()).toBe("POST");
  expect((await retry).postDataJSON()).toMatchObject({
    expected_revision: 8,
    module_position: 5,
    material_position: 4,
    title: "Контрольная",
    question_ids: [11],
  });
  await expect(page.getByText(/Тест добавлен/)).toBeFocused();
});
test("администратор фильтрует, генерирует и смотрит аналитику", async ({
  page,
}) => {
  await mockSession(page, 3);
  await page.goto(url);
  await page.getByRole("checkbox").first().press("Space");
  const filters = page.getByRole("button", { name: "Фильтры" });
  if (await filters.isVisible()) await filters.click();
  const category = page.locator("#bank-filters").getByText("Категория", { exact: true });
  await category.click();
  await expect(category).toHaveCSS("background-position-y", "50%");
  await expect(category).toHaveCSS("background-image", /rgb\(240, 242, 245\) 50%/);
  await chooseOption(page.getByLabel("Сложность"), "Сложный");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByText(/скрыто 1/)).toBeVisible();
  await page.getByRole("button", { name: "Создать с ИИ" }).click();
  const form = page.getByRole("dialog");
  const categoryLabel = form.getByText("Категория", { exact: true });
  await expect(categoryLabel).toBeVisible();
  await expect(categoryLabel).toHaveCSS("background-image", "none");
  await categoryLabel.click();
  await expect(form.getByLabel("Категория")).toBeFocused();
  await form.getByLabel("Категория").fill("География");
  expect(await categoryLabel.evaluate((label) => {
    const input = (label as HTMLLabelElement).control;
    return input && label.getBoundingClientRect().bottom <= input.getBoundingClientRect().top;
  })).toBe(true);
  await chooseOption(form.getByLabel(/Материал черновика/), /Океаны Земли/);
  await form.getByText("Оба типа", { exact: true }).click();
  await form.getByRole("option", { name: "Несколько ответов" }).click();
  const request = page.waitForRequest("**/question-bank/generate");
  await form.getByRole("button", { name: "Сгенерировать" }).click();
  expect((await request).method()).toBe("POST");
  expect((await request).postDataJSON()).toEqual({
    module_position: 2,
    material_position: 3,
    expected_revision: 7,
    category: "География",
    difficulty: "medium",
    num_questions: 5,
    question_types: ["multiple"],
  });
  await expect(page.getByText(/Добавлено вопросов/)).toBeVisible();
  await page.getByRole("button", { name: "Аналитика" }).click();
  await chooseOption(page.getByRole("combobox", { name: "Тест" }), /№31$/);
  await expect(page.getByText("Верно · 12 из 16 (75%)")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("403 скрывает данные курса", async ({ page }) => {
  await mockSession(page, 2);
  await page.route("**/question-bank?*", (r) =>
    r.fulfill({ status: 403, json: {} }),
  );
  await page.goto(url);
  await expect(page.getByText("Нет доступа к банку вопросов")).toBeVisible();
  await expect(page.getByRole("button", { name: "Новый вопрос" })).toHaveCount(
    0,
  );
});
test("ручной вопрос, проверка вариантов, правка и удаление", async ({
  page,
}) => {
  await mockSession(page, 2);
  const writes: string[] = [];
  let items: unknown[] = [];
  await page.route("**/811/question-bank**", async (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill({ json: items });
    writes.push(req.method() + " " + new URL(req.url()).pathname);
    if (req.method() === "DELETE") {
      items = [];
      return route.fulfill({ status: 204 });
    }
    const body = req.postDataJSON();
    expect(Object.keys(body).sort()).toEqual([
      "category",
      "difficulty",
      "hint_text",
      "options",
      "text",
      "type",
    ]);
    expect(body.options).toEqual([
      { content: "Да", is_correct: true },
      { content: "Нет", is_correct: false },
    ]);
    items = [{ ...body, id: 42, generated_by_nn: false }];
    return route.fulfill({ json: items[0] });
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Новый вопрос" }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Категория").fill("Наука");
  await modal
    .getByRole("textbox", { name: "Вопрос", exact: true })
    .fill("Земля круглая?");
  await modal.getByLabel("Вариант 1").fill("Да");
  await modal.getByLabel("Вариант 2").fill("да");
  const save = modal.getByRole("button", { name: "Сохранить" });
  await save.click();
  await expect(modal.getByRole("alert")).toHaveText(
    "Варианты должны быть уникальны.",
  );
  await modal.getByLabel("Вариант 2").fill("Нет");
  await save.click();
  await expect(page.getByText("Земля круглая?")).toBeVisible();
  await page.getByRole("button", { name: "Изменить" }).click();
  await modal
    .getByRole("textbox", { name: "Вопрос", exact: true })
    .fill("Земля вращается?");
  await save.click();
  await expect(page.getByText("Земля вращается?")).toBeVisible();
  await page.getByRole("button", { name: "Изменить" }).click();
  await modal.getByRole("button", { name: "Удалить вопрос" }).click();
  await modal.getByRole("button", { name: "Да, удалить" }).click();
  await expect(page.getByText("Вопросов пока нет.")).toBeVisible();
  expect(writes).toEqual([
    "POST /api/courses/811/question-bank",
    "PUT /api/courses/811/question-bank/42",
    "DELETE /api/courses/811/question-bank/42",
  ]);
});
test("выбор материала защищает черновик при закрытии с клавиатуры", async ({ page }) => {
  await mockSession(page, 2);
  await page.goto(url);
  await page.getByRole("button", { name: "Создать с ИИ" }).click();
  const dialog = page.getByRole("dialog");
  const material = dialog.getByRole("combobox", { name: /Материал черновика/ });
  await material.press("ArrowDown");
  const option = dialog.getByRole("option", { name: /Океаны Земли/ });
  await expect(option).toBeInViewport();
  expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await material.press("Enter");
  await material.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog.getByText(/Океаны Земли/).first()).toBeVisible();
  await material.press("Backspace");
  await expect(dialog.getByText("Выберите материал")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Сгенерировать" })).toBeDisabled();
});

test("аналитика сбрасывает тест при смене страницы и модуля", async ({ page }) => {
  await mockSession(page, 2);
  await page.route("**/teacher/courses/811", (route) =>
    route.fulfill({
      json: {
        title: "География",
        modules: [
          { id: 21, title: "Вода" },
          { id: 22, title: "Воздух" },
        ],
      },
    }),
  );
  await page.route("**/modules/21/tests?*", (route) => {
    const first = new URL(route.request().url()).searchParams.get("page") === "1";
    return route.fulfill({
      json: {
        total_pages: 2,
        tests: [{ id: first ? 31 : 32, title: first ? "Океаны" : "Реки" }],
      },
    });
  });
  await page.route("**/modules/22/tests?*", (route) =>
    route.fulfill({ json: { total_pages: 1, tests: [] } }),
  );
  await page.goto(url);
  await page.getByRole("button", { name: "Аналитика" }).click();
  const report = page.getByRole("combobox", { name: "Тест", exact: true });
  await chooseOption(report, /Океаны · №31/);
  const results = page.getByText(/Завершено попыток/);
  await expect(results).toBeVisible();
  await chooseOption(page.getByLabel("Страница тестов"), "2");
  await expect(page.getByText("Выберите тест", { exact: true })).toBeVisible();
  await expect(results).toHaveCount(0);
  await report.press("ArrowDown");
  await expect(page.getByRole("option", { name: /Реки · №32/ })).toBeVisible();
  await report.press("Escape");
  await chooseOption(page.getByLabel("Модуль"), "Воздух");
  await expect(page.getByText("В модуле пока нет тестов.")).toBeVisible();
  await expect(page.getByLabel("Страница тестов")).toHaveCount(0);
});

test("аналитика по номеру при запрете списка, пустые попытки", async ({
  page,
}) => {
  await mockSession(page, 3);
  await page.route("**/modules/21/tests?*", (r) =>
    r.fulfill({ status: 403, json: {} }),
  );
  await page.route("**/tests/35/analytics", (r) =>
    r.fulfill({
      json: {
        completed: 0,
        average_score: null,
        pass_percent: null,
        hardest_questions: [],
      },
    }),
  );
  await page.goto(url);
  await page.getByRole("button", { name: "Аналитика" }).click();
  const number = page.getByLabel("Номер теста");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (/tests\/[^/]+\/analytics/.test(request.url()))
      requests.push(request.url());
  });
  for (const value of ["1e2", "0", "3.5", "9007199254740992"]) {
    await number.fill(value);
    await page.getByRole("button", { name: "Открыть аналитику" }).click();
    await expect(number).toHaveAttribute("aria-invalid", "true");
    await expect(number).toHaveAccessibleDescription(
      /Введите целый номер теста/,
    );
  }
  expect(requests).toEqual([]);
  await page.getByLabel("Номер теста").fill("35");
  await page.getByRole("button", { name: "Открыть аналитику" }).click();
  await expect(page.getByText(/Пока нет завершённых/)).toBeVisible();
  await page.getByRole("button", { name: "Вопросы", exact: true }).click();
  await expect(page.getByText("Какой океан самый большой?")).toBeVisible();
});
test("клавиатура и возврат к карточке", async ({ page }) => {
  await mockSession(page, 2);
  await page.goto(url);
  const edit = page.getByRole("button", { name: /Изменить/ }).first();
  await edit.press("Enter");
  const modal = page.getByRole("dialog", { name: "Изменить вопрос" });
  await expect(modal.getByRole("heading")).toBeFocused();
  await expect(modal.getByText("Лёгкий", { exact: true })).toHaveCSS(
    "color",
    "rgb(42, 42, 42)",
  );
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.keyboard.press("Tab");
  await expect(modal.getByRole("button", { name: "Закрыть" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
});
test("генерация требует явного открытия черновика и материала с текстом", async ({
  page,
}) => {
  await mockSession(page, 2);
  let opened = false;
  const draft = {
    revision: 1,
    course_id: 811,
    content: {
      modules: [
        {
          position: 1,
          title: "Модуль",
          materials: [
            { position: 1, title: "Файл" },
            { position: 2, title: "Запись", transcript: "Пример расшифровки" },
          ],
        },
      ],
    },
  };
  await page.route("**/courses/811/draft", (r) => {
    if (r.request().method() === "POST") opened = true;
    return opened
      ? r.fulfill({ json: draft })
      : r.fulfill({
          status: 404,
          json: { detail: "Open a course draft first" },
        });
  });
  await page.route("**/question-bank/generate", (r) =>
    r.fulfill({ status: 502, json: {} }),
  );
  await page.goto(url);
  await page.getByRole("button", { name: "Создать с ИИ" }).click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByText(/версионирование курса/)).toBeVisible();
  expect(opened).toBe(false);
  await modal.getByRole("button", { name: "Открыть черновик" }).click();
  await modal.getByLabel("Категория").fill("Океаны");
  const source = modal.getByLabel(/Материал черновика/);
  await chooseOption(source, /Файл/);
  const generate = modal.getByRole("button", { name: "Сгенерировать" });
  await expect(generate).toBeDisabled();
  await chooseOption(source, /Запись/);
  await expect(modal.getByText("Пример расшифровки")).toBeVisible();
  await generate.click();
  await expect(modal.getByRole("alert")).toContainText(
    "Сервис временно недоступен",
  );
  await expect(modal.getByLabel("Категория")).toHaveValue("Океаны");
  await expect(generate).toBeEnabled();
});
test("переход преподавателя из курса в банк", async ({ page }) => {
  test.setTimeout(180000);
  await mockSession(page, 2);
  await page.goto("/catalog/courses/811");
  await openCourseSections(page);
  await page.getByRole("link", { name: "Банк вопросов" }).click();
  await expect(page).toHaveURL(/\/catalog\/bank\/811$/);
  await expect(
    page.getByRole("heading", { name: "Банк вопросов" }),
  ).toBeVisible();
});
test("отмена удаления варианта и удаление последнего вопроса страницы из выбора", async ({
  page,
}) => {
  await mockSession(page, 2);
  let deleted = false;
  await page.route("**/811/question-bank**", async (route) => {
    const req = route.request();
    if (req.method() === "DELETE") {
      deleted = true;
      return route.fulfill({ status: 204 });
    }
    const offset = Number(new URL(req.url()).searchParams.get("offset"));
    const items = Array.from({ length: deleted ? 20 : 21 }, (_, i) => ({
      id: i + 1,
      text: "Задача " + (i + 1),
      category: "Математика",
      difficulty: "hard",
      type: "single",
      generated_by_nn: false,
      options: ["Один", "Два", "Три"].map((content, j) => ({
        content,
        is_correct: j === 0,
      })),
    }));
    await route.fulfill({ json: items.slice(offset) });
  });
  await page.goto(url);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Далее");
  await page.getByRole("checkbox", { name: "Задача 21" }).press("Space");
  await click("Выбрано · 1. Показать выбор");
  await click("Изменить");
  await click("Убрать вариант 3");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Отмена" })
    .click();
  await click("Удалить вопрос");
  await click("Да, удалить");
  await expect(page.getByText("Вопрос удалён.")).toBeVisible();
  await click("Все вопросы");
  await expect(
    page.getByRole("checkbox", { name: "Задача 1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Назад", exact: true }),
  ).toHaveCount(0);
});

test("длинный банк сохраняет выбор при смене страницы и фильтров", async ({
  page,
}) => {
  await mockSession(page, 2);
  const rows = Array.from({ length: 42 }, (_, index) =>
    bankItem(
      index + 1,
      "Задание №" + (index + 1) + ". " + "Океанология".repeat(12),
      index % 2 ? "Климат" : "Гидросфера",
    ),
  );
  await page.route("**/811/question-bank?*", (route) =>
    route.fulfill({ json: bankPage(rows, route.request().url()) }),
  );
  await page.goto(url);
  const choose = (n: number) =>
    page.getByRole("checkbox", { name: rows[n - 1].text }).press("Space");
  await choose(1);
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await choose(22);
  const filters = page.getByRole("button", { name: /^Фильтры/ });
  if (await filters.isVisible()) await filters.click();
  await page.getByLabel("Категория", { exact: true }).fill("Климат");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByText(/скрыто 1/)).toBeVisible();
  await page
    .getByRole("button", { name: "Выбрано · 2. Показать выбор" })
    .click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Все вопросы" }).click();
  await expect(page.getByLabel("Категория", { exact: true })).toHaveValue(
    "Климат",
  );
  for (const width of [320, 390, 768, 1024, 1159, 1160, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    const bounds = await page.getByRole("article").first().boundingBox();
    if (width === 1440) expect(bounds!.width).toBeGreaterThan(1000);
  }
});

test("повторная загрузка после ошибки и сохранение ввода при отмене закрытия", async ({
  page,
}) => {
  await mockSession(page, 2);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/811/question-bank?*",
    async (route) => {
      await pending;
      await route.fulfill({
        status: 500,
        json: { detail: "Ошибка загрузки банка" },
      });
    },
    { times: 1 },
  );
  await page.goto(url);
  await expect(page.getByText("Загрузка…", { exact: true })).toBeVisible();
  release();
  await page.getByRole("button", { name: "Повторить" }).click();
  const question = page.getByRole("checkbox", {
    name: "Какой океан самый большой?",
  });
  await expect(question).toBeVisible();
  await page.getByText("Какой океан самый большой?", { exact: true }).click();
  await expect(question).toBeChecked();
  const create = page.getByRole("button", { name: "Новый вопрос" });
  await create.click();
  const modal = page.getByRole("dialog");
  const category = modal.getByLabel("Категория");
  await category.fill("Гидросфера");
  await page.keyboard.press("Escape");
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(category).toHaveValue("Гидросфера");
  await modal.getByRole("button", { name: "Отмена" }).click();
  await confirm.getByRole("button", { name: "Не сохранять" }).click();
  await expect(create).toBeFocused();
  await expect(question).toBeChecked();
});

test("выбор касанием и клавиатурой оставляет доступ к ответам и сборке", async ({
  page,
}, info) => {
  await mockSession(page, 2);
  await page.goto(url);
  const mobile = info.project.name === "mobile";
  const rows = page.getByRole("article");
  const build = page.getByRole("button", { name: "Собрать тест" });
  await expect(rows).toHaveCount(2);
  await expect(build).toHaveCount(0);
  for (const row of [rows.first(), rows.last()]) {
    const question = row.getByRole("checkbox");
    if (mobile) await row.locator("label").filter({ hasText: /океан/i }).tap();
    else await question.press("Space");
    await expect(question).toBeChecked();
    await expect(build).toBeInViewport({ ratio: 1 });
    const answers = row.getByRole("button", { name: "Ответы" });
    if (!mobile) {
      await page.keyboard.press("Tab");
      await expect(answers).toBeFocused();
    }
    await expect
      .poll(async () => {
        const bounds = await answers.boundingBox();
        const bar = await build.boundingBox();
        return bounds!.y + bounds!.height <= bar!.y - 8;
      })
      .toBe(true);
    if (mobile) await answers.tap();
    else await answers.press("Enter");
    await expect(answers).toHaveAttribute("aria-expanded", "true");
  }
  await build.click();
  await expect(page.getByText("Выбрано вопросов · 2")).toBeVisible();
});

test("возврат в курс после аналитики и повторный вход через меню", async ({
  page,
}) => {
  test.setTimeout(180000);
  await mockSession(page, 2);
  await page.goto(url);
  await page.getByRole("button", { name: "Аналитика", exact: true }).click();
  await chooseOption(page.getByRole("combobox", { name: "Тест" }), /№31$/);
  await expect(page.getByText(/Завершено попыток/)).toBeVisible();
  await page.getByRole("button", { name: "Вопросы", exact: true }).click();
  await openCourse(page);
  await page.getByText("Океаны Земли", { exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Вернуться к курсу" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Тихий океан — крупнейший на планете/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await openCourseSections(page);
  await page.getByRole("link", { name: "Банк вопросов" }).click();
  await expect(page.getByRole("checkbox").first()).toBeVisible();
});

test("две генерации сохраняют разные вопросы, из выбора можно вернуться к исходному списку", async ({
  page,
}) => {
  await mockSession(page, 2);
  const items = [
    bankItem(11, "Какой океан самый большой?", "География"),
    bankItem(12, "Какие океаны омывают Африку?", "География"),
  ];
  await page.route("**/811/question-bank?*", (route) =>
    route.fulfill({ json: bankPage(items, route.request().url()) }),
  );
  await page.route("**/811/question-bank/generate", async (route) => {
    const { category, num_questions } = route.request().postDataJSON();
    const start = items[items.length - 1].id + 1;
    const batch = Array.from({ length: num_questions }, (_, i) => ({
      ...bankItem(start + i, "Океан " + (start + i), category),
      generated_by_nn: true,
    }));
    items.push(...batch);
    await route.fulfill({ status: 201, json: batch });
  });
  await page.goto(url);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const id of [13, 18]) {
    await click("Создать с ИИ");
    const modal = page.getByRole("dialog");
    await modal.getByLabel("Категория").fill("Вода");
    await chooseOption(modal.getByLabel(/Материал черновика/), /Океаны Земли/);
    await click("Сгенерировать");
    await page.getByRole("checkbox", { name: "Океан " + id }).press("Space");
  }
  await click("Выбрано · 2. Показать выбор");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await click("Все вопросы");
  await expect(page.getByText("Какой океан самый большой?")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(12);
  for (const id of [13, 18])
    await expect(
      page.getByRole("checkbox", { name: "Океан " + id }),
    ).toBeChecked();
  const filters = page.getByRole("button", { name: "Фильтры" });
  if (await filters.isVisible()) await filters.click();
  await page.getByLabel("Категория", { exact: true }).fill("География");
  await click("Применить");
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByText(/скрыто 2/)).toBeVisible();
});
test("редактирование последнего совпадения возвращает на предыдущую страницу", async ({
  page,
}) => {
  await mockSession(page, 2);
  const items = Array.from({ length: 21 }, (_, i) =>
    bankItem(i + 1, "Река " + (i + 1), "Реки"),
  );
  await page.route("**/811/question-bank**", async (route) => {
    const req = route.request();
    if (req.method() === "PUT") {
      Object.assign(items[20], req.postDataJSON());
      return route.fulfill({ json: items[20] });
    }
    await route.fulfill({ json: bankPage(items, req.url()) });
  });
  await page.goto(url);
  const filters = page.getByRole("button", { name: "Фильтры" });
  await expect(page.getByText("Река 1", { exact: true })).toBeVisible();
  if (await filters.isVisible()) await filters.click();
  await page.getByLabel("Категория").fill("Реки");
  await page.getByRole("button", { name: "Применить" }).click();
  await page.getByRole("button", { name: "Далее" }).click();
  await page.getByRole("button", { name: "Изменить", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Категория").fill("Вода");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Река 1", { exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(20);
});

test("фильтр сохраняет фокус, край зоны правильного ответа доступен", async ({
  page,
}, info) => {
  await mockSession(page, 2);
  await page.goto(url);
  await expect(page.getByRole("article").first()).toBeVisible();
  const filters = page.getByRole("button", { name: "Фильтры" });
  if (await filters.isVisible()) await filters.click();
  const category = page.getByLabel("Категория", { exact: true });
  await category.fill("География");
  await category.press("Enter");
  await expect(category).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Сложность")).toBeFocused();
  await page.getByRole("button", { name: "Сбросить" }).click();
  await expect(category).toHaveValue("");
  await page.getByRole("button", { name: "Новый вопрос" }).click();
  const modal = page.getByRole("dialog");
  for (const type of ["Один ответ", "Несколько ответов"]) {
    await modal.getByRole("combobox", { name: "Тип вопроса" }).press("ArrowDown");
    await modal.getByRole("option", { name: type }).click();
    const option = modal.getByLabel("Верный ответ 2");
    const label = option.locator("..");
    await label.scrollIntoViewIfNeeded();
    const bounds = (await label.boundingBox())!;
    const x = bounds.x + bounds.width / 2 + 15,
      y = bounds.y + bounds.height / 2;
    const checked = await option.isChecked();
    if (info.project.name === "mobile") await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(option).toBeChecked({ checked: !checked });
  }
});

test("возврат с курса восстанавливает выбор только после проверки доступа", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.goto(url);
  const question = page.getByRole("checkbox").first();
  await expect(question).toBeVisible();
  const filters = page.getByRole("button", { name: /^Фильтры/ });
  if (await filters.isVisible()) await filters.click();
  await page.getByLabel("Категория").fill("География");
  await chooseOption(page.getByLabel("Сложность"), "Средний");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await question.press("Space");
  const back = page.getByRole("link", { name: /К курсу/ });
  await openCourse(page);
  await expect(page.getByText("Океаны Земли", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(question).toBeChecked();
  await expect(page.getByText("Фильтры · География · Средний")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  const build = page.getByRole("button", { name: "Собрать тест" });
  await build.click();
  await expect(page.getByText("Выбрано вопросов · 1")).toBeVisible();
  await page.keyboard.press("Escape");
  await openCourse(page);
  await expect(page.getByText("Океаны Земли", { exact: true })).toBeVisible();
  await page.route(
    "**/811/question-bank?*",
    (route) => route.fulfill({ status: 403, json: { detail: "Запрещено" } }),
    { times: 1 },
  );
  await page.goBack();
  await expect(page.getByText("Нет доступа к банку вопросов")).toBeVisible();
  await expect(build).toHaveCount(0);
  await expect(question).toHaveCount(0);
  await back.press("Enter");
  await expect(page.getByText("Океаны Земли", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(question).not.toBeChecked();
});

test("состав черновика, выбор и сравнение с аналитикой сохраняются до очистки", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.goto(url);
  const boxes = page.getByRole("checkbox");
  await boxes.nth(1).press("Space");
  await boxes.first().press("Space");
  await page.getByRole("button", { name: "Собрать тест" }).click();
  await page.getByLabel("Название теста").fill("Океаны");
  await chooseOption(page.getByLabel(/Материал черновика/), /Океаны Земли/);
  const saved = page.waitForResponse("**/question-bank/build-test");
  await page.getByRole("button", { name: "Добавить в черновик" }).click();
  expect(
    (await (await saved).json()).content.modules[0].materials[0].tests,
  ).toMatchObject([
    {
      title: "Океаны",
      num_questions: 2,
      questions: [
        { position: 1, text: "Какие океаны омывают Африку?" },
        { position: 2, text: "Какой океан самый большой?" },
      ],
    },
  ]);
  await expect(page.getByText(/Тест добавлен/)).toBeFocused();
  const answers = page.getByRole("button", { name: "Ответы" }).first();
  await answers.click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Аналитика", exact: true }).click();
    const report = page.getByRole("combobox", { name: "Тест" });
    if (!i) await chooseOption(report, /№31$/);
    await expect(page.locator(".text-field").filter({ has: report })).toContainText("№31");
    await expect(
      page.getByRole("progressbar", { name: "Доля верных ответов" }),
    ).toHaveAttribute("aria-valuenow", "75");
    await page.getByRole("button", { name: "Вопросы", exact: true }).click();
    await expect(answers).toHaveAttribute("aria-expanded", "true");
    await expect(boxes.first()).toBeChecked();
    await expect(boxes.nth(1)).toBeChecked();
  }
  await page.getByRole("button", { name: "Очистить выбор" }).click();
  await expect(boxes.first()).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Собрать тест" })).toHaveCount(
    0,
  );
});

test("Клик по фону закрывает банк только после проверки черновика", async ({
  page,
}) => {
  await page.goto("/api/bank-demo");
  const create = page.getByRole("button", { name: "Новый вопрос" });
  await create.click();
  await page.mouse.click(2, 2);
  await expect(create).toBeFocused();
  await create.click();
  await page.getByRole("dialog").getByLabel("Категория").fill("Климат");
  await page.mouse.click(2, 2);
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Отмена" })
    .click();
  await expect(page.getByRole("dialog").getByLabel("Категория")).toHaveValue(
    "Климат",
  );
});

test("общие поля банка, клавиатура и закрытие после смены сложности", async ({
  page,
}, info) => {
  await mockSession(page, 2);
  await page.goto(url);
  const modal = page.getByRole("dialog");
  const category = modal.getByRole("textbox", { name: "Категория" });
  const difficulty = modal.getByRole("combobox", { name: "Сложность" });
  const close = modal.getByRole("button", { name: "Закрыть", exact: true });
  for (const action of ["Изменить", "Создать с ИИ", "Новый вопрос"]) {
    await page.getByRole("button", { name: action, exact: true }).first().click();
    await expect(close).toHaveCSS("width", "44px");
    await expect(close).toHaveCSS("height", "44px");
    await expect(close.locator("i")).toHaveCSS("width", "24px");
    const editing = action === "Изменить";
    await expect(category).toHaveValue(editing ? "География" : "");
    await expect(category).toHaveCSS("font-size", "16px");
    const level = modal.getByText(editing ? "Лёгкий" : "Средний", { exact: true });
    await expect(level).toHaveCSS("font-size", "16px");
    const boxes = modal.locator(".text-field");
    const inputBox = boxes.filter({ has: page.locator('[name="category"]') });
    const selectBox = boxes.filter({
      has: page.getByRole("combobox", { name: "Сложность" }),
    });
    await expect(inputBox).toHaveCSS("height", "48px");
    await expect(selectBox).toHaveCSS("height", "48px");
    const inputRect = (await inputBox.boundingBox())!;
    const selectRect = (await selectBox.boundingBox())!;
    if (info.project.name === "mobile")
      expect(selectRect.y).toBeGreaterThan(inputRect.y);
    else expect(selectRect.y).toBe(inputRect.y);
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await info.attach(action, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    if (action === "Новый вопрос") {
      const save = modal.getByRole("button", { name: "Сохранить", exact: true });
      await save.click();
      await expect(category).toBeFocused();
      await expect(category).toHaveAttribute("aria-invalid", "true");
      await category.fill("   ");
      await expect(category).toHaveAttribute("aria-invalid", "true");
      await category.fill("География");
      await expect(category).toHaveAttribute("aria-invalid", "false");
      await expect(inputBox).toHaveCSS("height", "48px");
    }
    await modal.getByText("Категория", { exact: true }).click();
    await expect(category).toBeFocused();
    await category.press("Tab");
    await expect(difficulty).toBeFocused();
    await expect(selectBox).not.toHaveCSS("box-shadow", "none");
    await difficulty.press("ArrowDown");
    await expect(difficulty).toHaveAttribute("aria-expanded", "true");
    await difficulty.press("Escape");
    await expect(difficulty).toBeFocused();
    await expect(difficulty).toHaveAttribute("aria-expanded", "false");
    await difficulty.press("ArrowDown");
    await difficulty.press("End");
    await difficulty.press("Enter");
    await expect(modal.getByText("Сложный", { exact: true })).toBeVisible();
    await expect(modal.locator('input[name="difficulty"]')).toHaveValue("hard");
    await close.click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(modal.getByText("Сложный", { exact: true })).toBeVisible();
    await close.click();
    await confirm.getByRole("button", { name: "Не сохранять" }).click();
    await expect(modal).toHaveCount(0);
  }
});
