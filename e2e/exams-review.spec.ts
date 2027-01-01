import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { openLessonCreator } from "./exams-helpers";

const materials = "**/teacher/courses/71/modules/72/materials";

async function createTextLesson(page: Page) {
  await openLessonCreator(page);
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Название урока").fill("Наблюдения");
  await dialog.getByText("Текстовый материал", { exact: true }).click();
  await dialog.getByRole("button", { name: "Далее" }).click();
  const editor = dialog.getByRole("textbox", { name: "Текст блока" });
  await editor.fill("Солнце освещает Луну.");
  const save = dialog.getByRole("button", { name: "Сохранить" });
  const add = dialog.getByRole("button", { name: "Добавить элемент" });
  return { dialog, editor, save, add };
}

test("Урок сохраняется один раз, при ошибке черновик можно отправить повторно", async ({
  page,
}, info) => {
  const submissions: string[] = [];
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(materials, async (route) => {
    const data = route.request().postDataJSON();
    submissions.push(data.text_content);
    if (submissions.length === 1) {
      await delayed;
      return route.fulfill({
        status: 503,
        json: { detail: "Service unavailable" },
      });
    }
    return route.fulfill({
      status: 201,
      json: { ...data, id: 95, module_id: 72, files: [] },
    });
  });
  const { dialog, save, add } = await createTextLesson(page);
  await add.click();
  const box = (await save.boundingBox())!;
  try {
    if (info.project.use.hasTouch) await save.tap();
    else await save.press("Enter");
    await expect.poll(() => submissions.length).toBe(1);
    await expect(save).toBeDisabled();
    await expect(save).toHaveAttribute("aria-busy", "true");
    if (info.project.use.hasTouch)
      await page.touchscreen.tap(box.x + 12, box.y + 12);
    else await page.mouse.click(box.x + 12, box.y + 12);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    expect(submissions).toEqual(["Солнце освещает Луну."]);
  } finally {
    release();
  }
  await expect(save).toBeEnabled();
  await expect(dialog.getByRole("alert")).toContainText(
    "Не удалось создать урок",
  );
  await expect(dialog).toContainText("Солнце освещает Луну.");
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(submissions).toEqual([
    "Солнце освещает Луну.",
    "Солнце освещает Луну.",
  ]);
});

test("Фокус и подтверждение создания остаются после обновления урока", async ({
  page,
}) => {
  await page.route(materials, (route) =>
    route.fulfill({
      status: 201,
      json: {
        ...route.request().postDataJSON(),
        id: 95,
        module_id: 72,
        files: [],
      },
    }),
  );
  const { save, dialog } = await createTextLesson(page);
  // Next can update history without loading a new document on router.refresh().
  const navigations: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame())
      navigations.push(request.url());
  });
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Лекция создана", { exact: true })).toBeVisible();
  const create = page.getByRole("button", { name: "Создать урок" });
  await expect(create).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Редактировать модуль" }),
  ).toBeFocused();
  expect(navigations).toEqual([]);
});

test("Клавиатура входит в существующий текст и возвращается к изменённому блоку", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  await page.getByRole("button", { name: "Редактировать тест" }).press("Enter");
  const dialog = page.getByRole("dialog");
  const handle = dialog.getByRole("button", { name: "Действия блока 1" });
  await handle.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(
    dialog.getByRole("menuitem", { name: "Редактировать текст" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  const editor = dialog.getByRole("textbox", { name: "Текст блока" });
  await expect(editor).toBeFocused();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("Как выглядит Солнце?");
  await editor.press("ControlOrMeta+a");
  await editor.press("ControlOrMeta+b");
  await expect(editor.locator("strong")).toHaveText("Как выглядит Солнце?");
  await editor.press("Escape");
  await expect(handle).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(
    dialog.getByRole("menuitem", { name: "Заголовок 1" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(handle).toBeFocused();
  await expect(
    dialog.getByRole("heading", { name: "Как выглядит Солнце?" }),
  ).toBeVisible();
});

test("До старта известно правило оценки, у выданного варианта виден недостижимый порог", async ({
  page,
}) => {
  await page.goto("/api/exam-mixed");
  const conditions = page.getByRole("region", { name: "Условия теста" });
  await expect(conditions).toContainText(/текстовые ответы.*балл/i);
  await expect(conditions).not.toContainText("67%");
  const start = page.getByRole("button", { name: "Начать попытку" });
  await expect(start).toBeInViewport({ ratio: 0.99 });
  await start.click();
  await page.getByRole("button", { name: "К условиям" }).click();
  await expect(conditions).toContainText("максимум 67% при пороге 70%");
  await expect(conditions).toContainText("Получить зачёт нельзя");
  await page.reload();
  await expect(conditions).toContainText("максимум 67% при пороге 70%");
});

test("Меню вставки переносит фокус на выбранное действие и возвращает в текст", async ({
  page,
}) => {
  const { editor, dialog, add } = await createTextLesson(page);
  await add.press("Enter");
  const list = dialog.getByRole("listbox", { name: "Доступные блоки" });
  const active = list.getByRole("option", { selected: true });
  await expect(active).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(active).toHaveText("Заголовок 2");
  await expect(active).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(active).toHaveText("Заголовок 1");
  await expect(active).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(editor).toBeFocused();
  await add.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(editor.locator("h2")).toHaveText("Солнце освещает Луну.");
  await expect(editor).toBeFocused();
});

async function submitMixedVariant(page: Page) {
  await page.getByRole("button", { name: "Начать попытку" }).click();
  await page.getByLabel("Меркурий").check();
  await page.getByRole("textbox", { name: "Ваш ответ" }).fill("Луна");
  await page.getByLabel("Юпитер").check();
  await page.getByLabel("Сатурн").check();
  await page.getByRole("button", { name: "Завершить попытку" }).click();
  await expect(page.getByRole("button", { name: "К попыткам" })).toBeVisible();
}

test("Разбор помнит условия выданной попытки, не переносит их между сессиями и запрашивает ответы заново", async ({
  page,
}) => {
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  const first = button(/Попытка №1/);
  const back = button("К попыткам");
  const answers = page.getByText(/Правильный ответ —/);
  const warning = page.getByText(/максимум 67% при пороге 70%/);
  const release = page.getByText(/Правильные ответы откроются 1 июня 2032/);
  await page.goto("/api/exam-mixed");
  await submitMixedVariant(page);
  await expect(warning).toBeVisible();
  await expect(release).toBeVisible();
  await expect(answers).toHaveCount(0);
  await back.click();
  await expect(first).toBeVisible();

  // The second variant has different rules. Neither its conditions nor
  // a fresh preview should be used for an older attempt.
  await page.route("**/students/**/tests/74", async (route) => {
    const response = await route.fetch();
    const test = await response.json();
    test.pass_threshold = 80;
    test.rules.closes_at = "2033-07-02T12:00:00Z";
    return route.fulfill({ response, json: test });
  });
  await page.reload();
  await submitMixedVariant(page);
  await expect(page.getByText(/максимум 67% при пороге 80%/)).toBeVisible();
  await expect(page.getByText(/ответы откроются 2 июля 2033/)).toBeVisible();
  await back.click();
  await first.click();
  await expect(warning).toBeVisible();
  await expect(release).toBeVisible();
  await expect(answers).toHaveCount(0);

  await back.click();
  await page.context().addCookies([
    {
      name: "lotos_session",
      value: "another",
      url: new URL(page.url()).origin,
    },
  ]);
  await page.reload();
  await first.click();
  await expect(page.getByText("Ваш ответ — Луна")).toBeVisible();
  await expect(page.getByText(/максимум 67%|ответы откроются/)).toHaveCount(0);
  await expect(answers).toHaveCount(0);
  await back.click();

  await page.route("**/78/result", async (route) => {
    const response = await route.fetch();
    const result = await response.json();
    result.questions_results[0].correct_option_ids = [76];
    return route.fulfill({ response, json: result });
  });
  await first.click();
  await expect(page.getByText("Правильный ответ — Меркурий")).toBeVisible();
});

for (const recovery of [
  "Загрузить результат",
  "К попыткам",
  "Обновить страницу",
]) {
  test(`Первое чтение вернуло 503, условия и доступный разбор сохраняются через «${recovery}»`, async ({
    page,
  }) => {
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name });
    let submissions = 0;
    let reads = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/78/submit-with-feedback")) submissions++;
      if (request.url().endsWith("/78/result")) reads++;
    });
    await page.route(
      "**/test-attempts/78/result",
      (route) => route.fulfill({ status: 503, json: {} }),
      { times: 1 },
    );
    await page.goto("/api/exam-mixed");
    await submitMixedVariant(page);
    await expect(page.getByText(/Ответы приняты/)).toBeVisible();
    await expect(button("Загрузить результат")).toBeEnabled();

    if (recovery === "Обновить страницу") await page.reload();
    else await button(recovery).click();
    if (recovery !== "Загрузить результат") await button(/Попытка №1/).click();

    await expect(page.getByText("Ваш ответ — Луна")).toBeVisible();
    await expect(page.getByText("67%", { exact: true })).toBeVisible();
    await expect(page.getByText(/максимум 67% при пороге 70%/)).toBeVisible();
    await expect(
      page.getByText(/Правильные ответы откроются 1 июня 2032/),
    ).toBeVisible();
    await expect(page.getByText(/Правильный ответ —/)).toHaveCount(0);
    expect(submissions).toBe(1);
    expect(reads).toBe(2);
  });
}

// Use one physical press at the visible input's center. Locator.check() could
// scroll again and hide a missed click caused by a moving target.
async function chooseOnce(
  page: Page,
  input: Locator,
  top: number,
  touch: boolean,
) {
  const point = await input.evaluate((element, top) => {
    const group = element.closest("fieldset")!;
    window.scrollBy({
      top: group.getBoundingClientRect().top - top,
      behavior: "instant",
    });
    const box = element.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    return {
      x,
      y,
      groupTop: group.getBoundingClientRect().top,
      visible: document.elementFromPoint(x, y) === element,
      offset: window.scrollY,
    };
  }, top);
  expect(point.visible).toBe(true);
  expect(point.groupTop).toBeLessThan(160);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  expect.soft(await input.isChecked()).toBe(true);
  expect.soft(await page.evaluate(() => window.scrollY)).toBe(point.offset);
}

test("Первое нажатие на кружок и квадрат сохраняет ответ без сдвига вопроса", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/api/exam-mixed");
  await page.getByRole("button", { name: "Начать попытку" }).click();
  const touch = Boolean(info.project.use.hasTouch);
  const mercury = page.getByRole("radio", { name: "Меркурий" });
  const saturn = page.getByRole("checkbox", { name: "Сатурн" });
  await chooseOnce(page, mercury, 110, touch);
  await chooseOnce(page, saturn, 134, touch);
  await expect(page.getByText("Ответов 2 из 3")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(saturn).not.toBeChecked();
  await page.keyboard.press("Space");
  await expect(saturn).toBeChecked();
});

test("Первое нажатие исправляет выбранную планету и меняет отправленный ответ", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/api/exam-mixed");
  await page.getByRole("button", { name: "Начать попытку" }).click();
  const venus = page.getByRole("radio", { name: "Венера" });
  const mercury = page.getByRole("radio", { name: "Меркурий" });
  await venus.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(mercury).toBeChecked();
  await page.keyboard.press("ArrowUp");
  await expect(venus).toBeChecked();
  await page.getByRole("textbox", { name: "Ваш ответ" }).fill("Луна");
  await page.getByRole("checkbox", { name: "Юпитер" }).check();
  await page.getByRole("checkbox", { name: "Сатурн" }).check();
  await chooseOnce(page, mercury, 110, Boolean(info.project.use.hasTouch));
  const request = page.waitForRequest((r) =>
    r.url().endsWith("/78/submit-with-feedback"),
  );
  await page.getByRole("button", { name: "Завершить попытку" }).click();
  expect
    .soft((await request).postDataJSON().answers[0].answer.selected_option_ids)
    .toEqual([76]);
  const first = page.getByRole("article").first();
  await expect(first).toContainText("Ваш ответ — Меркурий");
  await expect(first).toContainText("Балл за вопрос — 100%");
  await expect(page.getByText("67%", { exact: true })).toBeVisible();
});

test("У преподавателя правка теста видна сразу, после сохранения урок и редактор совпадают", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  const edit = page.getByRole("button", {
    name: "Редактировать тест",
    exact: true,
  });
  await expect(edit).toBeInViewport({ ratio: 1 });
  await expect(edit).toHaveText("Редактировать тест");
  await edit.press("Enter");
  const dialog = page.getByRole("dialog");
  const option = dialog.getByRole("textbox", {
    name: "Вариант ответа 1",
    exact: true,
  });
  await expect(option).toHaveValue("Венера");
  const panel = dialog.locator("footer");
  const before = (await panel.boundingBox())!;
  await option.press("ControlOrMeta+a");
  await page.keyboard.insertText("Марс");
  await expect(dialog.getByRole("button", { name: "Отмена" })).toBeVisible();
  await expect(option).toBeFocused();
  await expect(option).toHaveValue("Марс");
  expect((await panel.boundingBox())!.y).toBeCloseTo(before.y, 0);
  await expect(option.locator("..")).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "Сохранить", exact: true }).click();
  const saved = page
    .getByRole("listitem")
    .getByText("Тест сохранён", { exact: true });
  await expect(saved).toBeVisible();
  await expect(saved).toHaveCSS("color", "rgb(42, 42, 42)");
  await expect(edit).toBeFocused();
  const preview = page.getByRole("main").getByText("Марс", { exact: true });
  await expect(preview).toBeVisible();
  await expect(
    page.getByRole("main").getByText(/Не удалось загрузить задания/),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Солнечная система" })
    .click();
  await expect(preview).toBeVisible();
  await page.reload();
  await expect(preview).toBeVisible();
  await edit.click();
  await expect(option).toHaveValue("Марс");
  await page.goto("/api/exam-teacher");
  await expect(
    page.getByRole("main").getByText("Венера", { exact: true }),
  ).toBeVisible();
  await expect(preview).toHaveCount(0);
});
