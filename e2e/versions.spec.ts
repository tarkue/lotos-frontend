import { test, expect, mockSession } from "./fixtures";
const url = "/catalog/versions/18";
const content = {
  title: "Античность",
  description: null,
  schema_version: 1,
  theme: { palette: { primary: "#123456" } },
  modules: [
    {
      position: 7,
      title: "Храмы",
      materials: [
        {
          type: "text",
          position: 4,
          title: "Дорика",
          text_content: "Колонна",
          file_ids: [55],
          tests: [],
        },
      ],
    },
  ],
};
const draft = { course_id: 18, revision: 3, content };
const version = {
  id: 25,
  number: 2,
  message: "Начало",
  created_at: "2026-12-20T00:00:00Z",
  restored_from: null,
};

test("Администратор сохраняет снимок, генерирует тест, публикует и восстанавливает", async ({
  page,
}) => {
  await mockSession(page, 3);
  let revision = 3,
    current = content;
  const generated = {
    title: "Ордер",
    status: "draft",
    generated_by_nn: true,
    num_questions: 5,
    pass_threshold: 70,
    time_limit_seconds: 900,
    questions: Array.from({ length: 5 }, (_, i) => ({
      text: "Какой ордер " + (i + 1) + "?",
      type: "single",
      position: i + 1,
      options: [
        { content: "Ионический", is_correct: true },
        { content: "Дорический", is_correct: false },
      ],
    })),
  };
  const writes: string[] = [];
  await page.route("**/api/courses/18/**", async (route) => {
    const req = route.request(),
      path = req.url().split("/18/")[1];
    if (req.method() === "GET")
      return route.fulfill({
        json:
          path === "draft"
            ? { ...draft, revision, content: current }
            : path === "versions"
              ? [version]
              : content,
      });
    const body = req.postDataJSON();
    expect(body.expected_revision).toBe(revision++);
    writes.push(req.method() + " " + path);
    if (path === "draft") {
      if (revision === 6)
        expect(body.content.modules[0].materials[0].tests).toEqual([
          { ...generated, status: "published" },
        ]);
      else expect(body.content).toEqual({ ...content, title: "Архитектура" });
      current = body.content;
    }
    if (path === "draft/generate-test") {
      expect(body).toEqual({
        expected_revision: 4,
        module_position: 7,
        material_position: 4,
        num_questions: 5,
      });
      return route.fulfill({
        json: {
          ...draft,
          revision,
          content: {
            ...current,
            modules: [
              {
                ...current.modules[0],
                materials: [
                  {
                    ...current.modules[0].materials[0],
                    tests: [generated],
                  },
                ],
              },
            ],
          },
        },
      });
    }
    if (path.startsWith("versions/")) {
      expect(body.message).toBe(path.endsWith("publish") ? "Проверено" : "");
      return route.fulfill({
        status: 201,
        json: { ...version, number: revision },
      });
    }
    return route.fulfill({ json: { ...draft, revision, content: current } });
  });
  await page.goto(url);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByLabel("Описание").fill("Правка");
  await page.getByLabel("Описание").fill("");
  await button("Добавить модуль").click();
  await button("Убрать модуль").click();
  await expect(button("Опубликовать")).toBeEnabled();
  await page.getByLabel("Название курса").fill("Архитектура");
  await expect(button("Опубликовать")).toBeDisabled();
  await button("Сохранить черновик").click();
  await button("Сгенерировать тест").click();
  await page.getByText("Ордер · Черновик теста").click();
  await expect(page.getByText("Какой ордер 1?")).toBeVisible();
  await expect(button("Опубликовать")).toBeDisabled();
  await button("Тест проверен").click();
  await button("Сохранить черновик").click();
  await button("Опубликовать").click();
  await page.getByLabel("Комментарий").fill("Проверено");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Опубликовать" })
    .click();
  await expect(page.getByText(/ревизия 7/)).toBeVisible();
  await button("Посмотреть версию 2").click();
  await button("Восстановить версию 2").click();
  await page.getByLabel("Комментарий").fill("Не сохранять");
  await page.keyboard.press("Escape");
  await expect(button("Восстановить версию 2")).toBeFocused();
  await button("Восстановить версию 2").click();
  await expect(page.getByLabel("Комментарий")).toHaveValue("");
  await button("Восстановить и опубликовать").click();
  await expect(page.getByText(/ревизия 8/)).toBeVisible();
  expect(writes).toEqual([
    "PUT draft",
    "POST draft/generate-test",
    "PUT draft",
    "POST versions/publish",
    "POST versions/25/restore",
  ]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("Преподаватель создаёт курс, при конфликте сохраняет ввод и сравнивает ревизии", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.route("**/api/course-drafts", (route) => {
    expect(route.request().postDataJSON()).toEqual({ title: content.title });
    return route.fulfill({ status: 201, json: draft });
  });
  let conflict = false;
  await page.route("**/api/courses/18/draft", (route) => {
    if (route.request().method() === "PUT") {
      conflict = true;
      return route.fulfill({ status: 409, json: {} });
    }
    return route.fulfill({ json: { ...draft, revision: conflict ? 4 : 3 } });
  });
  await page.route("**/api/courses/18/versions", (route) =>
    route.fulfill({ json: conflict ? [version] : [] }),
  );
  await page.goto("/catalog/versions/new");
  const title = page.getByLabel("Название курса");
  await title.fill(content.title);
  await page.getByRole("button", { name: "Создать черновик" }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("Публикаций пока нет.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Опубликовать" })).toHaveCount(
    0,
  );
  await title.fill("Локальные правки");
  await page.getByText("Сохранить черновик").click();
  await page.getByText("Сравнить с сервером").click();
  await expect(title).toHaveValue("Локальные правки");
  await page.getByText("Отменить мои правки и загрузить").click();
  await expect(title).toHaveValue(content.title);
  await expect(page.getByText("Версия 2", { exact: true })).toBeVisible();
});
test("Ученик не читает версии", async ({ page }) => {
  await mockSession(page, 1);
  let count = 0;
  await page.route("**/api/courses/18/**", (route) => {
    count++;
    return route.abort();
  });
  await page.goto(url);
  await expect(page.getByText(/Версии доступны только/)).toBeVisible();
  expect(count).toBe(0);
});
test("Нет доступа к чужому курсу", async ({ page }) => {
  await mockSession(page, 2);
  await page.route("**/api/courses/18/draft", (route) =>
    route.fulfill({ status: 403, json: {} }),
  );
  await page.goto(url);
  await expect(page.getByText(/Недостаточно прав/)).toBeVisible();
});

test("Подключение существующего курса только по кнопке, сбой обновления не повторяет публикацию", async ({
  page,
}) => {
  await mockSession(page, 3);
  let opened = false,
    published = 0,
    reads = 0;
  await page.route("**/api/courses/18/**", (route) => {
    const request = route.request();
    if (request.url().endsWith("/versions")) return route.fulfill({ json: [] });
    if (request.url().endsWith("/publish")) {
      published++;
      expect(request.postDataJSON()).toEqual({
        expected_revision: 3,
        message: "",
      });
      return route.fulfill({ status: 201, json: version });
    }
    if (request.method() === "POST") {
      opened = true;
      return route.fulfill({ json: draft });
    }
    if (!opened)
      return route.fulfill({
        status: 404,
        json: { detail: "Open a course draft first" },
      });
    if (!reads++) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: { ...draft, revision: 4 } });
  });
  await page.goto(url);
  const open = page.getByRole("button", { name: "Включить версии" });
  await expect(open).toBeVisible();
  expect(opened).toBe(false);
  await open.click();
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Опубликовать" })
    .click();
  await expect(page.getByText(/Публикация завершена/)).toBeVisible();
  await page.getByRole("button", { name: "Обновить черновик" }).click();
  await expect(page.getByText(/ревизия 4/)).toBeVisible();
  expect(published).toBe(1);
});

test("Ошибка генерации не меняет ревизию, конфликт публикации сохраняет черновик", async ({
  page,
}) => {
  await mockSession(page, 3);
  await page.route("**/api/courses/18/**", (route) => {
    const request = route.request();
    if (request.method() === "GET")
      return route.fulfill({
        json: request.url().endsWith("/versions") ? [] : draft,
      });
    expect(request.postDataJSON().expected_revision).toBe(3);
    return route.fulfill({
      status: request.url().endsWith("/generate-test") ? 502 : 409,
      json: {},
    });
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Сгенерировать тест" }).click();
  await expect(page.getByText(/Сервис временно недоступен/)).toBeFocused();
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Опубликовать" })
    .click();
  await expect(page.getByText(/Ревизия изменилась/)).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Опубликовать" }),
  ).toBeDisabled();
  await expect(page.getByLabel("Название курса")).toHaveValue(content.title);
});
test("Пустой черновик наполняется модулем и текстовым материалом", async ({
  page,
}) => {
  await mockSession(page, 3);
  await page.route("**/api/courses/18/versions", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/courses/18/draft", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: { ...draft, content: { title: "Курс", modules: [] } },
      });
    const data = route.request().postDataJSON();
    expect(data.content.modules).toEqual([
      {
        title: "Введение",
        position: 1,
        materials: [
          {
            title: "Лекция",
            type: "text",
            position: 1,
            text_content: "Материал",
          },
        ],
      },
    ]);
    return route.fulfill({
      json: { ...draft, revision: 4, content: data.content },
    });
  });
  await page.goto(url);
  await expect(
    page.getByRole("button", { name: "Опубликовать" }),
  ).toBeDisabled();
  await page.getByText("Добавить модуль").click();
  await page.getByLabel("Модуль 1").fill("Введение");
  await page.getByText("Добавить материал", { exact: true }).click();
  await page.getByLabel("Материал 1.1").fill("Лекция");
  await page.getByLabel("Текст материала").fill("Материал");
  await page.getByText("Сохранить черновик").click();
  await expect(page.getByText(/ревизия 4/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Опубликовать" }),
  ).toBeEnabled();
});
