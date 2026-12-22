import { expect, test, mockSession } from "./fixtures";
const url = "/catalog/bank/811";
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
  await page.getByLabel("Название теста").fill("Контрольная");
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
  await page.getByLabel(/Материал черновика/).selectOption("2-3");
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
  await expect(page.getByLabel(/Материал черновика · версия 8/)).toHaveValue(
    "",
  );
  await expect(send).toBeDisabled();
  await page.getByLabel(/Материал черновика/).selectOption("5-4");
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
  await page.getByRole("checkbox").first().check();
  const filters = page.getByRole("button", { name: "Фильтры" });
  if (await filters.isVisible()) await filters.click();
  await page.getByLabel("Сложность").selectOption("hard");
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByText(/скрыто 1/)).toBeVisible();
  await page.getByRole("button", { name: "Создать с ИИ" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Категория").fill("География");
  await form.getByLabel(/Материал черновика/).selectOption("2-3");
  await form.getByLabel("Типы вопросов").selectOption("multiple");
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
  await page.getByRole("combobox", { name: "Тест" }).selectOption("31");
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
  page.once("dialog", (d) => d.accept());
  await modal.getByRole("button", { name: "Удалить вопрос" }).click();
  await expect(page.getByText("Вопросов пока нет.")).toBeVisible();
  expect(writes).toEqual([
    "POST /api/courses/811/question-bank",
    "PUT /api/courses/811/question-bank/42",
    "DELETE /api/courses/811/question-bank/42",
  ]);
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
  await expect(modal.getByRole("combobox").first()).toHaveCSS(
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
  await source.selectOption("1-1");
  const generate = modal.getByRole("button", { name: "Сгенерировать" });
  await expect(generate).toBeDisabled();
  await source.selectOption("1-2");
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
  await page.getByRole("checkbox", { name: "Задача 21" }).check();
  await click("Показать выбор");
  await click("Изменить");
  await click("Убрать вариант 3");
  page.once("dialog", (d) => d.dismiss());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await click("Удалить вопрос");
  await expect(page.getByText("Вопрос удалён.")).toBeVisible();
  await click("Все вопросы");
  await expect(
    page.getByRole("checkbox", { name: "Задача 1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Назад", exact: true }),
  ).toHaveCount(0);
});
