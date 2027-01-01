import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  expectCodeLocked,
  production,
  trackCodeRequests,
} from "./homework-code-helpers";

test("Обычная работа — отзыв, отказ, исправление и подтверждение после возврата", async ({
  page,
}) => {
  await page.goto("/api/homework-retry");
  const main = page.getByRole("main");
  await expect(main.getByText("На доработку")).toBeVisible();
  await expect(main.getByText(/Знак нужно сохранить/)).toBeVisible();
  const answer = main.getByRole("textbox", { name: "Текстовый ответ" });
  await expect(answer).toHaveValue("Нужно взять модуль суммы.");
  await expect(main.getByRole("button", { name: "Выбрать файл" })).toHaveCount(
    0,
  );
  const submit = main.getByRole("button", { name: "Отправить задание" });
  const path =
    "**/students/my-courses/912/modules/91/materials/902/homework/94/submit";
  await page.route(
    path,
    (route) => route.fulfill({ status: 403, json: { detail: "Forbidden" } }),
    { times: 1 },
  );
  await answer.fill("Сохраняем знак числа с большим модулем.");
  await submit.click();
  await expect(main.getByRole("alert")).toContainText("Недостаточно прав");
  await expect(answer).toHaveValue("Сохраняем знак числа с большим модулем.");
  const posted = page.waitForRequest(path);
  await submit.click();
  expect((await posted).postData()).toContain('name="text_answer"');
  await expect(main.getByText("На проверке", { exact: true })).toBeVisible();
  await expect(answer).toHaveCount(0);
  await page.reload();
  await expect(
    main.getByText("Сохраняем знак числа с большим модулем."),
  ).toBeVisible();
  await expect(main.getByText("На доработку")).toHaveCount(0);
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await expect(page).toHaveURL(/\/catalog\/courses\/912$/);
  await expect(
    page.getByRole("main").getByText("Основы Python").first(),
  ).toBeVisible();
  await page.goBack();
  await expect(main.getByText("На проверке", { exact: true })).toBeVisible();
});

test("Два задания имеют свои форматы и независимые ответы", async ({
  page,
}) => {
  await page.goto("/api/homework-multi");
  const text = page.getByRole("region", { name: "Домашнее задание 1 из 2" });
  const photo = page.getByRole("region", { name: "Домашнее задание 2 из 2" });
  await expect(
    text.getByRole("textbox", { name: "Текстовый ответ" }),
  ).toBeVisible();
  await expect(text.locator("input[type=file]")).toHaveCount(0);
  await expect(photo.getByText("Прикрепите фото решения.")).toBeVisible();
  await expect(photo.getByRole("textbox")).toHaveCount(0);
  await text.getByRole("textbox").fill("Мой черновик");
  const input = photo.locator("input[type=file]");
  const file = {
    name: "answer.png",
    mimeType: "image/png",
    buffer: Buffer.from("demo"),
  };
  const select = photo.getByRole("button", { name: "Выбрать файл" });
  const remove = photo.getByRole("button", { name: "Удалить answer.png" });
  await input.setInputFiles([file, { ...file, name: "second.png" }]);
  await remove.press("Enter");
  await expect(select).toBeFocused();
  await photo
    .getByRole("button", { name: "Удалить second.png" })
    .press("Enter");
  await expect(select).toBeFocused();
  await expect(
    photo.getByRole("button", { name: "Отправить задание" }),
  ).toBeDisabled();
  await text.getByRole("textbox").focus();
  await input.setInputFiles(file);
  await expect(remove).toBeVisible();
  await expect(text.getByRole("textbox")).toBeFocused();
  await page.route(
    "**/homework/95/submit",
    async (route) => {
      expect(route.request().postDataBuffer()?.toString()).toContain(
        'name="files"; filename="answer.png"',
      );
      await route.fulfill({ status: 403, json: { detail: "Forbidden" } });
    },
    { times: 1 },
  );
  await photo.getByRole("button", { name: "Отправить задание" }).click();
  await expect(photo.getByRole("alert")).toContainText("Недостаточно прав");
  await expect(photo.getByText("answer.png")).toBeVisible();
  await expect(text.getByRole("textbox")).toHaveValue("Мой черновик");
  await photo.getByRole("button", { name: "Отправить задание" }).click();
  await expect(photo.getByText("На проверке")).toBeVisible();
  await expect(text.getByRole("textbox")).toHaveValue("Мой черновик");
  await page.reload();
  const download = page.waitForEvent("download");
  await photo.getByRole("button", { name: "Скачать answer.png" }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe("answer.png");
  expect(await saved.failure()).toBeNull();
});

test("Преподаватель проверяет ответ в одном диалоге и видит новый статус", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/api/homework-review");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { name: "Сданные работы" }),
  ).toBeVisible();
  await expect(
    main.getByRole("button", { name: "Отправить задание" }),
  ).toHaveCount(0);
  await expect(main.getByText("Незачёт")).toHaveCount(0);
  const search = main.getByRole("searchbox", { name: "Поиск по ученику" });
  await search.fill("Никто");
  await search.press("Enter");
  await expect(main.getByText("Ученики не найдены.")).toBeVisible();
  await search.fill("Соколова");
  await search.press("Enter");
  const open = main.getByRole("button", { name: /Проверить.*Дарья Соколова/ });
  await open.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Проверка работы" });
  await expect(
    dialog.getByText("Из большего модуля вычтем меньший."),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await open.click();
  await dialog.getByText("На доработку", { exact: true }).click();
  const saveButton = dialog.getByRole("button", { name: "Сохранить оценку" });
  await expect(dialog.getByRole("button", { name: "Отмена" })).toBeVisible();
  const bottom = await dialog.evaluate(
    (el) => el.getBoundingClientRect().bottom,
  );
  expect(
    await saveButton.evaluate((el) => el.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(bottom);
  const comment = dialog.getByRole("textbox", { name: "Комментарий" });
  await comment.fill("Добавьте пример");
  const condition = dialog.getByRole("button", { name: "Условие задания" });
  await condition.press("Enter");
  await expect(condition).toHaveAttribute("aria-expanded", "true");
  await expect(dialog.getByText(/Приведите пример\./)).toBeVisible();
  await condition.press("Space");
  await expect(dialog.getByText(/Приведите пример\./)).toHaveCount(0);
  await expect(comment).toHaveValue("Добавьте пример");
  await expect(
    dialog.getByRole("radio", { name: "На доработку" }),
  ).toBeChecked();
  const url = "**/homework/94/submissions/96/review";
  await page.route(
    url,
    (route) => route.fulfill({ status: 403, json: { detail: "Forbidden" } }),
    { times: 1 },
  );
  await saveButton.click();
  await expect(dialog.getByRole("alert")).toContainText("Недостаточно прав");
  await expect(comment).toHaveValue("Добавьте пример");
  const request = page.waitForRequest(url);
  await saveButton.click();
  expect((await request).postDataJSON()).toEqual({
    review_result: "no_credit",
    review_comment: "Добавьте пример",
  });
  await expect(dialog).toHaveCount(0);
  await expect(main.getByText("На доработку", { exact: true })).toBeVisible();
  await expect(search).toHaveValue("Соколова");
  await expect(
    main.getByRole("button", { name: /Открыть.*Дарья Соколова/ }),
  ).toBeFocused();
});

test("Ошибка чтения, отказ и пустая выдача не подменяют друг друга", async ({
  page,
}) => {
  for (const [path, message] of [
    ["denied", "Недостаточно прав"],
    ["error", "Сервис временно недоступен"],
    ["empty", "Заданий пока нет."],
  ]) {
    await page.goto("/api/homework-" + path);
    const main = page.getByRole("main");
    await expect(main.getByText(message, { exact: false })).toBeVisible();
    await expect(
      main.getByRole("button", { name: "Отправить задание" }),
    ).toHaveCount(0);
    if (path === "error")
      await main.getByRole("button", { name: "Повторить" }).click();
  }
});

test("Старый Lumi — ошибка выдачи билета, повтор и изоляция", async ({
  page,
}) => {
  const path = "**/h5p/courses/912/homework/94/player-session";
  await page.route("https://lumi.example.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "Lumi" }),
  );
  await page.route(path, (route) => route.fulfill({ status: 500, json: {} }), {
    times: 1,
  });
  await page.goto("/api/homework-lumi");
  const main = page.getByRole("main");
  await expect(main.getByRole("alert")).toContainText(
    "Не удалось открыть упражнение",
  );
  const retry = page.waitForRequest(path);
  await main.getByRole("button", { name: "Повторить" }).click();
  expect((await retry).postDataJSON()).toEqual({ content_id: "321" });
  const frame = main.locator("iframe");
  await expect(frame).toHaveAttribute(
    "src",
    /^https:\/\/lumi\.example\.test\/#ticket=local-fixture&parentOrigin=/,
  );
  await expect(frame).toHaveAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-presentation",
  );
  await expect(
    main.getByRole("button", { name: "Отправить задание" }),
  ).toHaveCount(0);
});

test("Встроенная самопроверка не заменяет ответ и не требует Lumi", async ({
  page,
}) => {
  const sessions: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/player-session")) sessions.push(req.url());
  });
  await page.route("https://h5p.example.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "H5P" }),
  );
  await page.goto("/api/homework-practice");
  const main = page.getByRole("main");
  const frame = main.locator("iframe");
  await expect(frame).toHaveAttribute(
    "src",
    /^https:\/\/h5p\.example\.test\/#parentOrigin=.*&activity=/,
  );
  await expect(main.getByText(/Для самопроверки/)).toBeVisible();
  await expect(
    main.getByRole("textbox", { name: "Текстовый ответ" }),
  ).toBeVisible();
  expect(sessions).toHaveLength(0);
});

const codeWrap = production
  ? "Перенос не меняет код и результат при отключённом запуске"
  : "Перенос не меняет код, просроченные результаты сбрасываются при правке";
test(codeWrap, async ({ page }) => {
  const requests = trackCodeRequests(page);
  await page.goto("/api/homework-code-retry");
  const editor = page.getByRole("textbox", { name: "Код решения" });
  const wrap = page.getByRole("button", { name: "Перенос строк" });
  await expect(wrap).toHaveAttribute("aria-pressed", "true");
  const source = await editor.inputValue();
  await wrap.click();
  await expect(wrap).toHaveAttribute("aria-pressed", "false");
  await expect(editor).toHaveValue(source);
  const result = page
    .getByRole("region", { name: "Домашнее задание", exact: true })
    .getByText("Пройдено 1 из 2");
  await expect(result).toBeVisible();
  if (production) {
    await expectCodeLocked(page, requests);
    await expect(result).toBeVisible();
    return;
  }
  await expect(editor).toBeEditable();
  await editor.fill("print(a+b)");
  await expect(result).toHaveCount(0);
  await editor.fill("я".repeat(32769));
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "32 768",
  );
  await expect(page.getByRole("button", { name: "Запустить" })).toBeDisabled();
});

test("Урок из меню модуля, возврат к черновику и навигация курса", async ({
  page,
  isMobile,
}) => {
  await page.goto("/api/homework-demo");
  const sidebar = page.getByRole("complementary");
  if (isMobile)
    await page.getByRole("button", { name: /Содержание модуля/ }).click();
  await sidebar.getByRole("link", { name: "Знаки слагаемых" }).click();
  await expect(page).toHaveURL(/\/912\/91\/902(?:#lesson-heading)?$/);
  const input = page.getByRole("textbox", { name: "Текстовый ответ" });
  await page.clock.install();
  await input.fill("Числа с разными знаками");
  if (isMobile)
    await page.getByRole("button", { name: /Содержание модуля/ }).click();
  await sidebar.getByRole("link", { name: "Ввод данных" }).click();
  await expect(
    page
      .getByRole("main")
      .getByText("Считайте два целых числа из одной строки."),
  ).toBeVisible();
  await page.clock.fastForward("06:00");
  await page.goBack();
  await expect(input).toHaveValue("Числа с разными знаками");
});

test("Недоступный список работ можно запросить повторно, у преподавателя нет формы ученика", async ({
  page,
}) => {
  await page.route(
    "**/homework/94/submissions?*",
    (route) => route.fulfill({ status: 403, json: { detail: "Forbidden" } }),
    { times: 1 },
  );
  await page.goto("/api/homework-review");
  const main = page.getByRole("main");
  await expect(main.getByRole("alert")).toContainText("Недостаточно прав");
  await main.getByRole("button", { name: "Повторить" }).click();
  await expect(main.getByText("Дарья Соколова")).toBeVisible();
  await expect(
    main.getByRole("button", { name: "Отправить задание" }),
  ).toHaveCount(0);
});

test("Отдельные работы и редактор для каждого задания преподавателя", async ({
  page,
}) => {
  await page.goto("/api/homework-teacher-multi");
  const second = page.getByRole("region", { name: "Домашнее задание 2 из 2" });
  await second.getByRole("button", { name: "Сданные работы" }).click();
  await expect(second.getByText("Пока никто не сдал работу.")).toBeVisible();
  await page
    .getByRole("region", { name: "Домашнее задание 1 из 2" })
    .getByRole("button", { name: "Сданные работы" })
    .click();
  for (const n of [1, 2]) {
    await expect(
      page
        .getByRole("region", { name: "Сданные работы по заданию " + n })
        .getByRole("searchbox", { name: "Поиск по ученику в задании " + n }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: "Отправить задание" }),
  ).toHaveCount(0);
  await second.getByRole("button", { name: "Изменить описание" }).click();
  await expect(
    page.getByRole("dialog").getByText("Прикрепите фото решения."),
  ).toBeVisible();
});

test("Поправка после ошибок создания не создаёт второй материал", async ({
  page,
  isMobile,
}) => {
  await page.goto("/api/homework-teacher");
  if (isMobile)
    await page.getByRole("button", { name: "Управление модулем" }).click();
  await page.getByRole("button", { name: "Создать урок" }).click();
  const dialog = page.getByRole("dialog").last();
  await dialog.getByPlaceholder("Название урока").fill("Сложение");
  await dialog.getByText("Домашнее задание", { exact: true }).click();
  await dialog.getByRole("button", { name: "Далее" }).click();
  await dialog
    .locator('[aria-label="Описание задания"]')
    .locator("textarea,[contenteditable=true]")
    .first()
    .fill("Сложите числа");
  const formats = dialog.getByRole("combobox", { name: "Разрешённые форматы" });
  await formats.click();
  await page.getByRole("option", { name: "Текст", exact: true }).click();
  await dialog.getByLabel("Срок сдачи (UTC)").fill("2027-01-12T12:00");
  let materials = 0;
  await page.route("**/teacher/courses/912/modules/91/materials", (route) => {
    materials++;
    return route.fulfill({ status: 201, json: { id: 908 } });
  });
  const url = "**/teacher/courses/912/modules/91/materials/908/homework";
  let posts = 0;
  let committed = false;
  await page.route(url, async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        json: committed ? [{ id: 102, ...routeData }] : [],
      });
      return;
    }
    posts++;
    if (posts === 1) return route.fulfill({ status: 503, json: {} });
    committed = true;
    await route.abort("connectionreset");
  });
  const routeData = {
    description: "Сложите числа",
    deadline: "2027-01-12T12:00:00.000Z",
    allowed_formats: ["text"],
  };
  const save = dialog.getByRole("button", { name: "Сохранить", exact: true });
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("Урок создан");
  const repeat = page.waitForRequest(
    (req) => req.url().endsWith("/908/homework") && req.method() === "POST",
  );
  await save.click();
  expect((await repeat).postDataJSON()).toMatchObject({
    allowed_formats: ["text"],
    description: "Сложите числа",
    deadline: "2027-01-12T12:00:00.000Z",
  });
  await expect(dialog.getByRole("alert")).toContainText("Урок создан");
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(posts).toBe(2);
  expect(materials).toBe(1);
});

test("Задание и проверка укладываются в ширину окна на границах навигации", async ({
  page,
}, testInfo) => {
  const widths =
    testInfo.project.name === "desktop"
      ? [1024, 1159, 1160, 1440]
      : [320, 390, 768];
  for (const mode of ["code-retry", "review"]) {
    await page.goto("/api/homework-" + mode);
    const main = page.getByRole("main");
    await expect(
      main.getByText(mode === "review" ? "Дарья Соколова" : "На доработку", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Вернуться к курсу" }),
    ).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 900 });
      await expect(page.getByRole("banner")).toBeVisible();
      if (width < 985) {
        const sidebar = page.getByRole("complementary");
        const outline = sidebar.getByRole("button", {
          name: /Содержание модуля/,
        });
        await expect(outline).toHaveAccessibleName(
          mode === "review"
            ? /Текущий урок — Знаки слагаемых/
            : /Текущий урок — Сумма чисел/,
        );
        await outline.tap();
        await expect(sidebar.locator('a[aria-current="page"]')).toBeVisible();
        await outline.tap();
        const management = sidebar.getByRole("button", {
          name: "Управление модулем",
        });
        if (mode === "review") {
          await management.tap();
          await expect(
            sidebar.getByRole("button", { name: "Редактировать модуль" }),
          ).toBeVisible();
          await management.tap();
        } else await expect(management).toHaveCount(0);
        await expect(outline).toHaveAttribute("aria-expanded", "false");
      }
      const region = main.getByRole("region", {
        name: "Домашнее задание",
        exact: true,
      });
      await expect(region).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        mode + width,
      ).toBeLessThanOrEqual(width);
      expect(
        await region.evaluate((el) => el.scrollWidth - el.clientWidth),
        mode + width,
      ).toBeLessThanOrEqual(1);
      await expect(region.locator("time")).toBeVisible();
      expect(
        await region
          .locator("time")
          .evaluate((el) => el.getBoundingClientRect().right),
      ).toBeLessThanOrEqual(width);
      expect(
        await region.evaluate((el) =>
          [...el.querySelectorAll("button")].every(
            (b) => b.getBoundingClientRect().height >= 44,
          ),
        ),
      ).toBe(true);
    }
  }
});

test("Ошибка вложений уходит после удаления, сдача не мешает соседнему черновику", async ({
  page,
}) => {
  await page.goto("/api/homework-multi");
  const photo = page.getByRole("region", { name: "Домашнее задание 2 из 2" });
  const text = page.getByRole("textbox", { name: "Текстовый ответ" });
  const file = {
    name: "first.png",
    mimeType: "image/png",
    buffer: Buffer.from("demo"),
  };
  await photo
    .locator("input[type=file]")
    .setInputFiles([file, { ...file, name: "second.png" }]);
  const send = photo.getByRole("button", { name: "Отправить задание" });
  await page.route(
    "**/homework/95/submit",
    (route) =>
      route.fulfill({ status: 422, json: { detail: "Ошибка загрузки" } }),
    { times: 1 },
  );
  await send.click();
  await expect(photo.getByRole("alert")).toBeVisible();
  await photo
    .getByRole("button", { name: "Удалить second.png" })
    .press("Enter");
  await expect(photo.getByRole("alert")).toHaveCount(0);
  await page.route("**/homework/95/submit", async (route) => {
    await text.fill("Продолжаю писать");
    await route.continue();
  });
  await send.click();
  await expect(photo.getByText("На проверке")).toBeVisible();
  await expect(text).toBeFocused();
  await expect(text).toHaveValue("Продолжаю писать");
});

test("После сбоя пагинации есть фокус и путь на первую страницу", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/homework/94/submissions?*", async (route) => {
    const current = Number(
      new URL(route.request().url()).searchParams.get("page"),
    );
    if (current === 2 && fail) {
      fail = false;
      await route.fulfill({ status: 503, json: { detail: "Unavailable" } });
      return;
    }
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({
      response,
      json: {
        ...data,
        page: current,
        page_size: 1,
        total_pages: 2,
        submissions: data.submissions.slice(current - 1, current),
      },
    });
  });
  await page.goto("/api/homework-review");
  const list = page.getByRole("region", { name: "Сданные работы" });
  const first = list.getByRole("button", { name: "Страница 1" });
  const second = list.getByRole("button", { name: "Страница 2" });
  await expect(list.getByText("Дарья Соколова")).toBeVisible();
  await second.press("Enter");
  await expect(list.getByRole("alert")).toBeVisible();
  await expect(second).toBeFocused();
  await first.press("Enter");
  await expect(list.getByText("Дарья Соколова")).toBeVisible();
  await second.press("Enter");
  await expect(
    list.getByText("Александр Чернышёв-Воскресенский"),
  ).toBeVisible();
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-current", "page");
});

test("Чужой курс доступен администратору только для чтения заданий", async ({
  page,
}) => {
  await page.goto("/api/homework-admin-readonly");
  const main = page.getByRole("main");
  await expect(main.getByText(/Объясните, как получить сумму/)).toBeVisible();
  await expect(main.getByText(/только для чтения/i)).toBeVisible();
  await expect(
    main.getByRole("button", {
      name: /Проверить работу|Редактировать материал|Изменить описание|Отправить задание/,
    }),
  ).toHaveCount(0);
  await expect(main.getByRole("searchbox")).toHaveCount(0);
});

test("При пересдаче во время проверки нельзя оценить другой ответ", async ({
  page,
}) => {
  await page.goto("/api/homework-review");
  const open = page.getByRole("button", { name: /Проверить.*Дарья Соколова/ });
  await open.click();
  const dialog = page.getByRole("dialog");
  const posted: string[] = [];
  await page.route("**/submissions/96/review", (route) => {
    posted.push(route.request().url());
    return route.abort();
  });
  await page.route("**/homework/94/submissions?*", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    Object.assign(data.submissions[0], {
      text_answer: "Изменённый ответ",
      updated_at: "2026-12-24T15:00:00Z",
    });
    await route.fulfill({ response, json: data });
  });
  await dialog.getByText("Зачёт", { exact: true }).click();
  await dialog.getByRole("button", { name: "Сохранить оценку" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Работа изменилась");
  expect(posted).toHaveLength(0);
});

test("Комментарий изменился, черновик ученика остался", async ({
  page,
  isMobile,
}) => {
  await page.goto("/api/homework-comment");
  const input = page.getByRole("textbox", { name: "Текстовый ответ" });
  await input.fill("Мой пример");
  const sidebar = page.getByRole("complementary");
  if (isMobile)
    await page.getByRole("button", { name: /Содержание модуля/ }).click();
  await sidebar.getByRole("link", { name: "Ввод данных" }).click();
  await expect(
    page.getByText("Считайте два целых числа из одной строки."),
  ).toBeVisible();
  if (isMobile)
    await page.getByRole("button", { name: /Содержание модуля/ }).click();
  await sidebar.getByRole("link", { name: "Знаки слагаемых" }).click();
  await expect(page.getByText("Теперь проверьте знак ещё раз.")).toBeVisible();
  await expect(input).toHaveValue("Мой пример");
});

test("Администратор видит описание при сбое списка и получает работы без дублирования GET", async ({
  page,
}) => {
  const gets: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/homework/94/submissions")) gets.push(req.url());
  });
  await page.goto("/api/homework-admin-error");
  const main = page.getByRole("main");
  await expect(main.getByText(/Объясните, как получить сумму/)).toBeVisible();
  await expect(main.getByRole("alert")).toContainText(
    "Сервис временно недоступен",
  );
  await main.getByRole("button", { name: "Повторить" }).click();
  await expect(
    main.getByRole("button", { name: /Проверить.*Дарья/ }),
  ).toBeVisible();
  await expect(
    main.getByRole("button", { name: "Отправить задание" }),
  ).toHaveCount(0);
  expect(gets).toHaveLength(0);
});

test("Сбой сверки перед оценкой не убирает кнопку возврата фокуса", async ({
  page,
}) => {
  await page.goto("/api/homework-review");
  const open = page.getByRole("button", { name: /Проверить.*Дарья Соколова/ });
  await open.press("Enter");
  const dialog = page.getByRole("dialog");
  await page.route("**/homework/94/submissions?*", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await dialog.getByText("Зачёт", { exact: true }).click();
  await dialog.getByRole("button", { name: "Сохранить оценку" }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Сервис временно недоступен",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(open).toBeFocused();
});

test("Новая сдача сдвинула работу на следующую страницу без изменения ответа", async ({
  page,
}) => {
  await page.goto("/api/homework-review");
  await page.getByRole("button", { name: /Проверить.*Дарья Соколова/ }).click();
  const dialog = page.getByRole("dialog");
  await page.route("**/homework/94/submissions?*", async (route) => {
    const response = await route.fetch(),
      data = await response.json();
    const current = Number(
      new URL(route.request().url()).searchParams.get("page"),
    );
    await route.fulfill({
      response,
      json: {
        ...data,
        total_pages: 2,
        page: current,
        page_size: 1,
        submissions: [data.submissions[current === 1 ? 1 : 0]],
      },
    });
  });
  await dialog.getByText("Зачёт", { exact: true }).click();
  await dialog.getByRole("button", { name: "Сохранить оценку" }).click();
  await expect(dialog).toHaveCount(0);
});

test("Два фото сохраняются по контракту и доступны после перезагрузки", async ({
  page,
}) => {
  await page.goto("/api/homework-multi");
  const photo = page.getByRole("region", { name: "Домашнее задание 2 из 2" });
  await photo.locator("input[type=file]").setInputFiles(
    ["один.png", "два.png"].map((name) => ({
      name,
      mimeType: "image/png",
      buffer: Buffer.from(name),
    })),
  );
  const request = page.waitForResponse("**/homework/95/submit");
  await photo.getByRole("button", { name: "Отправить задание" }).click();
  const result = await request;
  expect(result.status()).toBe(201);
  expect(
    (await result.json()).files.map((f: { mime_type: string }) => f.mime_type),
  ).toEqual(["image/png", "image/png"]);
  await expect(photo.getByText("На проверке")).toBeVisible();
  await page.reload();
  await expect(photo.getByRole("button", { name: /Скачать/ })).toHaveCount(2);
});

test("Признак задания булевый у урока без заданий, с одним и двумя заданиями", async ({
  page,
}) => {
  for (const [mode, id, count] of [
    ["text", 903, 0],
    ["text", 902, 1],
    ["multi", 902, 2],
    ["teacher", 903, 0],
    ["teacher", 902, 1],
    ["teacher-multi", 902, 2],
  ] as const) {
    await page.request.get("/api/homework-" + mode, { maxRedirects: 0 });
    const token = (await page.context().cookies()).find(
      (c) => c.name === "access_token",
    )?.value;
    const headers = { Authorization: "Bearer " + token };
    const base = mode.startsWith("teacher")
      ? "/api/teacher/courses"
      : "/api/students/my-courses";
    const material = base + "/912/modules/91/materials/" + id;
    const details = await page.request.get(material, { headers });
    expect((await details.json()).has_homework).toBe(count > 0);
    const assignments = await page.request.get(material + "/homework", {
      headers,
    });
    expect(await assignments.json()).toHaveLength(count);
  }
});

test("Выбранные фото переживают переход в соседний урок и снимаются после сдачи", async ({
  page,
}) => {
  await page.goto("/api/homework-multi");
  const text = page.getByRole("textbox", { name: "Текстовый ответ" });
  const photo = page.getByRole("region", { name: "Домашнее задание 2 из 2" });
  const file = {
    name: "решение.png",
    mimeType: "image/png",
    buffer: Buffer.from("draft"),
  };
  await text.fill("Черновик первого ответа");
  await photo
    .locator("input[type=file]")
    .setInputFiles([file, { ...file, name: "лишний.png" }]);
  const remove = photo.getByRole("button", { name: "Удалить лишний.png" });
  await expect(remove).toBeVisible();
  async function roundTrip() {
    await page.getByRole("main").getByRole("link", { name: "Дальше" }).click();
    await expect(page).toHaveURL(/\/903(?:#lesson-heading)?$/);
    await page.getByRole("main").getByRole("link", { name: "Назад" }).click();
    await expect(page).toHaveURL(/\/902(?:#lesson-heading)?$/);
  }
  await roundTrip();
  await expect(text).toHaveValue("Черновик первого ответа");
  await expect(remove).toBeVisible();
  await remove.press("Enter");
  await roundTrip();
  await expect(remove).toHaveCount(0);
  await expect(photo.getByText("решение.png")).toBeVisible();
  await photo.locator("input[type=file]").setInputFiles({
    name: "не-фото.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("wrong"),
  });
  await expect(photo.getByRole("alert")).toContainText("Проверьте формат");
  await expect(photo.getByText("не-фото.txt")).toHaveCount(0);
  await expect(photo.getByText("решение.png")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Домашнее задание 1 из 2" })
      .getByText("решение.png"),
  ).toHaveCount(0);
  await photo.getByRole("button", { name: "Отправить задание" }).click();
  await expect(photo.getByText("На проверке")).toBeVisible();
  await page.reload();
  await expect(
    photo.getByRole("button", { name: "Скачать решение.png" }),
  ).toBeVisible();
  await expect(photo.getByRole("button", { name: /Удалить/ })).toHaveCount(0);
});

test("При выходе черновик и выбранное фото больше недоступны", async ({
  page,
}) => {
  await page.goto("/api/homework-multi");
  const text = page.getByRole("textbox", { name: "Текстовый ответ" });
  await text.fill("Мой черновик перед выходом");
  await page
    .getByRole("main")
    .locator("input[type=file]")
    .setInputFiles({
      name: "личное.png",
      mimeType: "image/png",
      buffer: Buffer.from("private"),
    });
  await expect(page.getByText("личное.png")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("lotos:logout")));
  await expect(page.getByText("личное.png")).toHaveCount(0);
  await expect(text).toHaveCount(0);
});

for (const role of ["retry", "review"]) {
  test(
    "Содержание модуля с клавиатуры, текущий урок и управление — " + role,
    async ({ page, isMobile }) => {
      await page.goto("/api/homework-" + role);
      const sidebar = page.getByRole("complementary");
      const toggle = sidebar.getByRole("button", { name: /Содержание модуля/ });
      const active = sidebar.locator('a[aria-current="page"]');
      const create = sidebar.getByRole("button", { name: "Создать урок" });
      const back = sidebar.getByRole("link", { name: "Вернуться к курсу" });
      await expect(back).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Знаки слагаемых", exact: true }),
      ).toBeInViewport();
      if (isMobile) {
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await expect(toggle).toContainText("Урок 2 из 3");
        await expect(active).toBeHidden();
        await expect(create).toBeHidden();
        if (role === "review")
          await expect(page.getByRole("searchbox")).toBeInViewport({
            ratio: 1,
          });
        await toggle.press("Shift+Tab");
        await expect(back).toBeFocused();
        const focusColor = await back.evaluate(
          (el) => getComputedStyle(el).outlineColor,
        );
        await page.keyboard.press("Tab");
        await expect(toggle).toBeFocused();
        await toggle.press("Enter");
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
        await toggle.press("Tab");
        await expect(
          sidebar.getByRole("link", { name: "Сумма чисел" }),
        ).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveCSS("outline-color", focusColor);
        await expect(active).toBeHidden();
        await toggle.press("Space");
      } else await expect(toggle).toBeHidden();
      await expect(active).toHaveCount(1);
      await expect(active).toBeVisible();
      await expect(active).toHaveText("Знаки слагаемых");
      if (role === "review") {
        const manage = sidebar.getByRole("button", {
          name: "Управление модулем",
        });
        if (isMobile) await manage.press("Enter");
        await expect(create).toBeVisible();
        expect((await create.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        if (isMobile) {
          await create.press("Escape");
          await expect(manage).toBeFocused();
          await expect(create).toBeHidden();
        }
        const edit = page.getByRole("button", {
          name: "Редактировать материал",
        });
        await expect(edit).toHaveText("Редактировать");
        expect((await edit.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      } else await expect(create).toHaveCount(0);
      const remove = page
        .getByRole("main")
        .getByRole("button", { name: "Удалить урок" });
      if (role === "review") {
        await expect(remove).toBeVisible();
        expect(
          await remove.evaluate((el) => el.getBoundingClientRect().top),
        ).toBeGreaterThan(
          await page
            .getByRole("searchbox")
            .evaluate((el) => el.getBoundingClientRect().bottom),
        );
      } else await expect(remove).toHaveCount(0);
      await sidebar.getByRole("link", { name: "Ввод данных" }).press("Enter");
      await expect(page).toHaveURL(/\/912\/91\/903#lesson-heading$/);
      const heading = page.getByRole("heading", {
        name: "Ввод данных",
        exact: true,
      });
      await expect(heading).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("main").locator(":focus")).toHaveCount(1);
      await expect(active).toHaveText("Ввод данных");
      if (role === "review") {
        const lesson = page.getByText(
          "Считайте два целых числа из одной строки.",
        );
        await expect(lesson).toBeVisible();
        expect(
          await remove.evaluate((el) => el.getBoundingClientRect().top),
        ).toBeGreaterThan(
          await lesson.evaluate((el) => el.getBoundingClientRect().bottom),
        );
      }
      if (isMobile)
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
      if (isMobile) await toggle.press("Enter");
      await sidebar
        .getByRole("link", { name: "Знаки слагаемых" })
        .press("Enter");
      await expect(
        page.getByRole("heading", { name: "Знаки слагаемых", exact: true }),
      ).toBeFocused();
      await page.setViewportSize({ width: 985, height: 800 });
      await expect(active).toBeVisible();
      await expect(toggle).toBeHidden();
      await active.focus();
      await page.setViewportSize({ width: 984, height: 800 });
      await expect(toggle).toBeFocused();
      await expect(active).toBeHidden();
      await page.setViewportSize({ width: 985, height: 800 });
      await expect(active).toBeFocused();
    },
  );
}

for (const [lesson, request] of [
  ["lumi", "**/h5p/courses/912/homework/94/player-session"],
  ["review", "**/homework/94/submissions?*"],
] as const) {
  test(
    "Поздний ответ профиля сохраняет ошибку и фокус без автоповтора — " +
      lesson,
    async ({ page }) => {
      const finishProfile = await holdProfile(page);
      let calls = 0;
      await page.route(request, (route) => {
        calls++;
        return route.fulfill({ status: 403, json: { detail: "Forbidden" } });
      });
      const retry = page
        .getByRole("main")
        .getByRole("button", { name: "Повторить" });
      try {
        await page.goto("/api/homework-" + lesson, {
          waitUntil: "domcontentloaded",
        });
        await retry.focus();
        await expect(retry).toBeFocused();
      } finally {
        finishProfile();
      }
      await expect(
        page.getByRole("link", { name: "Мой профиль" }),
      ).toBeVisible();
      await expect(retry).toBeFocused({ timeout: 2000 });
      expect(calls).toBe(1);
      await retry.press("Enter");
      await expect.poll(() => calls).toBe(2);
    },
  );
}

async function holdProfile(page: Page) {
  let finishProfile!: () => void;
  const pending = new Promise<void>((resolve) => {
    finishProfile = resolve;
  });
  await page.route("**/api/users/profile", async (route) => {
    await pending;
    await route.continue();
  });
  return finishProfile;
}

test("Профиль преподавателя загружается после поиска Дарьи", async ({
  page,
}) => {
  const finish = await holdProfile(page);
  const search = page.getByRole("searchbox");
  const daria = page.getByText("Дарья Соколова");
  const other = page.getByText(/Александр Чернышёв/);
  try {
    await page.goto("/api/homework-review", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("link", { name: "Вернуться к курсу" }),
    ).toBeVisible();
    await expect(other).toBeVisible();
    await search.fill("Дарья");
    await expect(other).toHaveCount(0);
    await expect(daria).toBeVisible();
  } finally {
    finish();
  }
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  await expect(search).toHaveValue("Дарья");
  await expect(search).toBeFocused();
  await expect(other).toHaveCount(0);
  await expect(daria).toBeVisible();
});
const codeProfile = production
  ? "Профиль ученика загружается без включения запуска кода"
  : "Профиль ученика загружается после отказа запуска";
test(codeProfile, async ({ page }) => {
  const requests = trackCodeRequests(page);
  const finish = await holdProfile(page);
  const code = page.getByRole("textbox", { name: "Код решения" });
  const message = page.getByRole("main").getByRole("alert");
  try {
    await page.goto("/api/homework-code-retry", {
      waitUntil: "domcontentloaded",
    });
    // The sidebar portal is mounted on the client, after the editor is hydrated.
    await expect(
      page.getByRole("link", { name: "Вернуться к курсу" }),
    ).toBeVisible();
    if (production) {
      await expectCodeLocked(page, requests);
    } else {
      await expect(code).toBeEditable();
      await code.fill("# Проверяю знак результата");
      await expect(
        page.getByRole("main").getByText("Пройдено 1 из 2"),
      ).toHaveCount(0);
      await page.getByRole("button", { name: "Запустить" }).click();
      await expect(message).toContainText("Недостаточно прав");
    }
  } finally {
    finish();
  }
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  if (production) {
    await expectCodeLocked(page, requests);
    await expect(code).toHaveValue(
      "a, b = map(int, input().split())\nprint(abs(a + b))",
    );
    await expect(
      page.getByRole("main").getByText("Пройдено 1 из 2"),
    ).toBeVisible();
    return;
  }
  await expect(code).toHaveValue("# Проверяю знак результата");
  await expect(message).toContainText("Недостаточно прав");
});

for (const [kind, prefix] of [
  ["с пробелами", "Решение по математике — пример "],
  [
    "без пробелов",
    "РешениеПоМатематикеСамостоятельнаяРаботаСОтрицательнымиЧисламиПример",
  ],
]) {
  test(`Имена двух фото ${kind} читаются полностью после возврата`, async ({
    page,
    isMobile,
  }) => {
    for (const width of isMobile ? [320, 390] : [1440]) {
      await page.setViewportSize({ width, height: isMobile ? 800 : 900 });
      await page.goto("/api/homework-multi");
      const photo = page.getByRole("region", {
        name: "Домашнее задание 2 из 2",
      });
      const files = [1, 2].map((n) => ({
        name: prefix + n + ".png",
        mimeType: "image/png",
        buffer: Buffer.from("photo-" + n),
      }));
      await photo.locator("input[type=file]").setInputFiles(files);
      const main = page.getByRole("main");
      await main.getByRole("link", { name: "Дальше" }).click();
      await expect(page).toHaveURL(/\/903(?:#lesson-heading)?$/);
      await main.getByRole("link", { name: "Назад" }).click();
      const remove = (name: string) =>
        photo.getByRole("button", { name: "Удалить " + name, exact: true });
      for (const { name } of files) {
        const label = photo.getByText(name, { exact: true });
        await expect(label).toBeVisible();
        await expect(remove(name)).toBeVisible();
        expect(
          await label.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.scrollHeight <= el.clientHeight,
          ),
        ).toBe(true);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (isMobile) await remove(files[1].name).tap();
      else await remove(files[1].name).press("Enter");
      await expect(remove(files[1].name)).toHaveCount(0);
      await expect(remove(files[0].name)).toBeVisible();
      await photo.getByRole("button", { name: "Отправить задание" }).click();
      await expect(photo.getByText("На проверке")).toBeVisible();
      await page.reload();
      await expect(photo.getByRole("button", { name: /Скачать/ })).toHaveCount(
        1,
      );
      const download = page.waitForEvent("download");
      await photo
        .getByRole("button", { name: "Скачать " + files[0].name, exact: true })
        .click();
      const saved = await download;
      expect(saved.suggestedFilename()).toBe(files[0].name);
      expect(await readFile(await saved.path())).toEqual(files[0].buffer);
    }
  });
}
