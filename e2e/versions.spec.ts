import { test, expect, mockSession } from "./fixtures";
const url = "/catalog/courses/18?version=draft";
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
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await page.getByLabel("Описание").fill("Правка");
  await page.getByLabel("Описание").fill("");
  await button("Добавить модуль").click();
  await button("Убрать модуль").click();
  await expect(button("Опубликовать")).toBeEnabled();
  await page.getByLabel("Название курса").fill("Архитектура");
  await expect(button("Опубликовать")).toBeDisabled();
  await button("Сохранить черновик").click();
  await page.getByRole("main").getByRole("link", { name: "Дорика" }).click();
  await page.getByRole("button", { name: "Изменить материал" }).click();
  await button("Сгенерировать тест").click();
  const questions = button("Ордер · Черновик теста");
  const questionPanel = page.locator(
    `[id="${await questions.getAttribute("aria-controls")}"]`,
  );
  await expect(questionPanel).toHaveAttribute("hidden", "until-found");
  await questionPanel.dispatchEvent("beforematch");
  await expect(questions).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Какой ордер 1?")).toBeVisible();
  await questions.press("Enter");
  await expect(questionPanel).toHaveAttribute("hidden", "until-found");
  await questions.click();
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
  await page.getByText("Сравнить с публикацией").click();
  await expect(page.getByText(/ревизия 7/)).toBeVisible();
  await button("Сравнить версию 2").click();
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
  await page.getByText("Сравнить с публикацией").click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("Публикаций пока нет.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Опубликовать" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await title.fill("Локальные правки");
  await page.getByText("Сохранить черновик").click();
  await page.getByText("Сравнить с сервером").click();
  await expect(title).toHaveValue("Локальные правки");
  await page.getByText("Заменить ввод ревизией 4").click();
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
  await page.getByRole("button", { name: "Изменить курс" }).click();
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
  await page.getByRole("main").getByRole("link", { name: "Дорика" }).click();
  await page.getByRole("button", { name: "Изменить материал" }).click();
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
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Дорика" }),
  ).toBeVisible();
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
  await page.getByRole("button", { name: "Изменить курс" }).click();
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

const createUrl = "/catalog/versions/new";

test("Мои курсы → название → каталог через шапку → Назад без POST, явная отмена очищает форму", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  let writes = 0;
  await page.route("**/api/course-drafts", (route) => {
    writes++;
    return route.fulfill({ status: 500, json: {} });
  });
  await page.goto("/catalog/created");
  await page.getByRole("link", { name: "Создать черновик" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Теория графов");
  const header = page.getByRole("banner");
  const toggle = header.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await header.getByRole("link", { name: "Каталог курсов" }).click();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  await page.goBack();
  await expect(title).toHaveValue("Теория графов", { timeout: 3000 });
  await page.getByRole("button", { name: "Отмена", exact: true }).click();
  await expect(page).toHaveURL("/catalog/created");
  await page.getByRole("link", { name: "Создать черновик" }).click();
  await expect(title).toHaveValue("");
  expect(writes).toBe(0);
});

test("Название изолировано по аккаунту, после 500 остаётся до успешного создания", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  let writes = 0;
  await page.route("**/api/course-drafts", (route) => {
    expect(route.request().postDataJSON()).toEqual({ title: content.title });
    return ++writes === 1
      ? route.fulfill({ status: 500, body: "Internal Server Error" })
      : route.fulfill({ status: 201, json: draft });
  });
  await page.route("**/api/courses/18/draft", (route) =>
    route.fulfill({ json: draft }),
  );
  await page.route("**/api/courses/18/versions", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto(createUrl);
  const title = page.getByLabel("Название курса");
  await title.fill("Ввод первого преподавателя");
  const firstDocument = await page.evaluate(() => performance.timeOrigin);
  const banner = page.getByRole("banner");
  await banner.getByRole("link", { name: "Мой профиль" }).click();
  await page.route("**/api/auth/logout", (route) =>
    route.fulfill({ json: { message: "Successfully logged out" } }),
  );
  await page.getByRole("button", { name: "Выйти из аккаунта" }).click();
  await expect(page).toHaveURL("/login");
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({
      json: {
        access_token: "documents-teacher",
        refresh_token: "second-refresh",
      },
    }),
  );
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({
      json: {
        id: 9,
        role_id: 2,
        first_name: "Мария",
        last_name: "Волкова",
        email: "teacher@example.test",
      },
    }),
  );
  await page.getByLabel("Почта").fill("teacher@example.test");
  await page.locator("#password").fill("password");
  await page.locator("#password").press("Enter");
  await expect(page).toHaveURL("/catalog/all");
  const toggle = banner.getByLabel("Меню", { exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await banner.getByRole("link", { name: "Мои курсы" }).click();
  await page.getByRole("link", { name: "Создать черновик" }).click();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(firstDocument);
  await expect(title).toHaveValue("");
  await title.fill(content.title);
  await title.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: /недоступен/ }),
  ).toBeVisible();
  await expect(title).toHaveValue(content.title);
  await expect(page).toHaveURL(createUrl);
  await page.getByRole("button", { name: "Создать черновик" }).click();
  await expect(page).toHaveURL(url);
  const header = page.getByRole("banner");
  const menu = header.getByLabel("Меню", { exact: true });
  if (await menu.isVisible()) await menu.click();
  await header.getByRole("link", { name: "Мои курсы" }).click();
  await page.getByRole("link", { name: "Создать черновик" }).click();
  await expect(title).toHaveValue("");
  expect(writes).toBe(2);
});

test("500 старого Lumi при сохранении и публикации не стирает правки и комментарий", async ({
  page,
}) => {
  await mockSession(page, 3);
  let revision = 3,
    attempts = 0,
    publishes = 0;
  await page.route("**/api/courses/18/**", (route) => {
    const request = route.request();
    if (request.method() === "GET")
      return route.fulfill({
        json: request.url().endsWith("/versions")
          ? [version]
          : { ...draft, revision },
      });
    const body = request.postDataJSON();
    expect(body.expected_revision).toBe(revision);
    if (request.method() === "PUT") {
      expect(body.content).toEqual({
        ...content,
        title: "Музыка",
        description: "Архив Lumi",
      });
      if (++attempts === 2)
        return route.fulfill({
          json: { ...draft, revision: ++revision, content: body.content },
        });
    } else {
      expect(body.message).toBe("Для второго потока");
      publishes++;
    }
    return route.fulfill({ status: 500, body: "Internal Server Error" });
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Музыка");
  await page.getByLabel("Описание").fill("Архив Lumi");
  const save = page.getByRole("button", { name: "Сохранить черновик" });
  await save.click();
  await expect(page.getByText(/Сервис временно недоступен/)).toBeFocused();
  await expect(title).toHaveValue("Музыка");
  await expect(page.getByLabel("Описание")).toHaveValue("Архив Lumi");
  await expect(page.getByText("Черновик сохранён.")).toHaveCount(0);
  await expect(page.getByText(/ревизия 3/)).toBeVisible();
  await save.click();
  await expect(page.getByText(/ревизия 4/)).toBeVisible();
  await page.getByRole("button", { name: "Опубликовать" }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Комментарий").fill("Для второго потока");
  await modal.getByRole("button", { name: "Опубликовать" }).click();
  await expect(modal.getByRole("alert")).toContainText("недоступен", {
    timeout: 3000,
  });
  await expect(modal.getByLabel("Комментарий")).toHaveValue(
    "Для второго потока",
  );
  await expect(page.getByText(/Опубликована версия/)).toHaveCount(0);
  expect([attempts, publishes]).toEqual([2, 1]);
});

test("Старая версия Lumi отвечает 500 — история остаётся доступна, правки сохраняются без POST", async ({
  page,
}) => {
  await mockSession(page, 3);
  const writes: string[] = [];
  await page.route("**/api/courses/18/**", (route) => {
    const req = route.request();
    if (req.method() !== "GET") writes.push(req.method());
    if (req.url().endsWith("/versions/10"))
      return route.fulfill({ status: 500, body: "Internal Server Error" });
    if (req.url().endsWith("/versions/25"))
      return route.fulfill({ json: content });
    if (req.url().endsWith("/versions"))
      return route.fulfill({
        json: [
          version,
          { ...version, id: 10, number: 1, message: "Задание Lumi" },
        ],
      });
    return route.fulfill({ json: draft });
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Работа с архивом");
  await page.getByText("Сравнить с публикацией").click();
  await page.getByRole("button", { name: "Сравнить версию 1" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: /Не удалось открыть версию 1/ }),
  ).toBeFocused();
  await expect(title).toHaveValue("Работа с архивом");
  await expect(page.getByRole("button", { name: /Восстановить/ })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Сравнить версию 2" }).click();
  const comparison = page.getByRole("region", {
    name: /Сравнение с версией 2/,
  });
  await expect(
    comparison.getByText("Работа с архивом", { exact: true }),
  ).toBeVisible();
  await expect(
    comparison
      .getByText("Античность", { exact: true })
      .filter({ visible: true }),
  ).toBeVisible();
  await expect(
    comparison.getByRole("button", { name: /Восстановить/ }),
  ).toBeDisabled();
  expect(writes).toEqual([]);
});

test("Прямой вход из курса и возврат, без переполнения во всех режимах меню", async ({
  page,
}, info) => {
  await mockSession(page, 2, "documents-teacher");
  const title = "ДлинноеНазвание".repeat(16);
  await page.route("**/api/courses/42/draft", (route) =>
    route.fulfill({
      json: { ...draft, course_id: 42, content: { ...content, title } },
    }),
  );
  await page.route("**/api/courses/42/versions", (route) =>
    route.fulfill({ json: [{ ...version, message: "А".repeat(500) }] }),
  );
  await page.route("**/api/courses/42/versions/25", (route) =>
    route.fulfill({ json: content }),
  );
  await page.goto("/catalog/courses/42");

  const picker = page.getByRole("combobox", { name: "Версия курса" });
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Черновик" }).click();
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await expect(page.getByLabel("Название курса")).toHaveValue(title);
  await page.getByText("Сравнить с публикацией").click();
  await page.getByRole("button", { name: "Сравнить версию 2" }).click();
  await expect(
    page.getByRole("region", { name: /Сравнение с версией 2/ }),
  ).toBeVisible();
  const mobile = info.project.name === "mobile";
  for (const width of mobile
    ? [320, 390, 768, 984]
    : [985, 1024, 1159, 1160, 1199, 1200, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(picker).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
    await page.evaluate(() => window.scrollTo(0, 0));
    const heading = page.getByRole("heading", {
      name: "О курсе",
      exact: true,
    });
    await expect
      .poll(async () => (await heading.boundingBox())!.y)
      .toBeGreaterThanOrEqual(73);
  }
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Текущий курс" }).click();
  await expect(page).toHaveURL("/catalog/courses/42");
  await page.goBack();
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await expect(page.getByLabel("Название курса")).toHaveValue(title);
});

test("409 после возврата — копия содержит последнюю локальную правку и сервер не перезаписан", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  let revision = 3;
  let writes = 0;
  await page.route("**/api/courses/18/**", (route) => {
    const req = route.request();
    if (req.method() !== "GET") writes++;
    return route.fulfill({
      json: req.url().endsWith("/versions")
        ? []
        : {
            ...draft,
            revision,
            content: {
              ...content,
              title: revision === 3 ? "Курс" : "Курс коллеги",
            },
          },
    });
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Первый вариант");
  await page.getByRole("link", { name: "Лотос" }).click();
  await expect(page).toHaveURL("/catalog/all");
  revision = 4;
  await page.goBack();
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await expect(title).toHaveValue("Первый вариант");
  await page.getByRole("button", { name: "Сравнить с сервером" }).click();
  await title.fill("Второй вариант");
  await expect(
    page.getByText("Второй вариант", { exact: true }).last(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Заменить ввод ревизией 4" }).click();
  await expect(title).toHaveValue("Курс коллеги");
  await page.getByText("Мои правки до замены").click();
  await expect(
    page.getByText("Второй вариант", { exact: true }).last(),
  ).toBeVisible();
  expect(writes).toBe(0);
});

test("Восстановление с ошибкой сохраняет комментарий и версию, Escape возвращает фокус", async ({
  page,
}) => {
  await mockSession(page, 3);
  let restores = 0;
  await page.route("**/api/courses/18/**", (route) => {
    const req = route.request();
    if (req.method() === "GET")
      return route.fulfill({
        json: req.url().endsWith("/versions")
          ? [version]
          : req.url().endsWith("/draft")
            ? draft
            : content,
      });
    expect(req.url()).toMatch(/versions\/25\/restore$/);
    expect(req.postDataJSON()).toEqual({
      expected_revision: 3,
      message: "Проверить архив",
    });
    restores++;
    return route.fulfill({ status: 500, json: {} });
  });
  await page.goto(url);
  await page.getByText("Сравнить с публикацией").click();
  await page.getByRole("button", { name: "Сравнить версию 2" }).click();
  const trigger = page.getByRole("button", { name: "Восстановить версию 2" });
  await trigger.press("Enter");
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Комментарий").fill("Проверить архив");
  await modal
    .getByRole("button", { name: "Восстановить и опубликовать" })
    .click();
  await expect(modal.getByRole("alert")).toBeFocused();
  await expect(modal.getByLabel("Комментарий")).toHaveValue("Проверить архив");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.getByText(/Опубликована версия/)).toHaveCount(0);
  expect(restores).toBe(1);
});

test("Длинное название при конфликте, возврат к сохранению после замены и правок", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/818?version=draft");
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const name = page.getByLabel("Название курса");
  const button = page.getByRole("button", { name: "Сохранить черновик" });
  const title = "Я".repeat(255);
  await name.fill(title);
  await button.click();
  await page.getByRole("button", { name: "Сравнить с сервером" }).click();
  await expect(page.getByText(title, { exact: true }).last()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
  await page.getByRole("button", { name: "Заменить ввод ревизией 5" }).click();
  await page.getByText("Мои правки до замены").click();
  await name.fill("Архитектура");
  await expect(page.getByText("Есть несохранённые изменения.")).toBeVisible();
  await expect(page.getByText("Загружена ревизия 5.")).toHaveCount(0);
  await page.getByRole("link", { name: "К сохранению" }).click();
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  await expect(page.getByText("Черновик сохранён.")).toBeVisible();
  await expect(page.getByText(/ревизия 6/)).toBeVisible();
});

test("Отозванный доступ при чтении версии скрывает содержимое и разделы курса", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.route("**/api/courses/18/**", (route) => {
    const path = route.request().url();
    if (path.endsWith("/versions/25"))
      return route.fulfill({ status: 403, json: {} });
    return route.fulfill({
      json: path.endsWith("/versions") ? [version] : draft,
    });
  });
  await page.goto(url);
  await page.getByText("Сравнить с публикацией").click();
  await page.getByRole("button", { name: "Сравнить версию 2" }).click();
  await expect(page.getByText(/Недостаточно прав/)).toBeVisible();
  await expect(page.getByLabel("Название курса")).toHaveCount(0);
  await expect(page.getByRole("complementary")).toHaveCount(0);
});

test("Начатое создание не дублируется после перехода через шапку и Назад", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  const pending = Promise.withResolvers<void>();
  let requests = 0;
  await page.route("**/api/course-drafts", async (route) => {
    requests++;
    await pending.promise;
    await route.fulfill({ status: 201, json: draft });
  });
  await page.route("**/api/courses/18/draft", (route) =>
    route.fulfill({ json: draft }),
  );
  await page.route("**/api/courses/18/versions", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto(createUrl);
  const title = page.getByLabel("Название курса");
  const create = page.getByRole("button", { name: "Создать черновик" });
  await title.fill(content.title);
  await create.click();
  await expect.poll(() => requests).toBe(1);
  await page.getByRole("link", { name: "Лотос" }).click();
  await expect(page).toHaveURL("/catalog/all");
  await page.goBack();
  await expect(title).toHaveValue(content.title);
  try {
    await expect(create).toBeDisabled({ timeout: 2000 });
  } finally {
    pending.resolve();
  }
  await expect(page).toHaveURL(url);
  expect(requests).toBe(1);
});

test("Высокое сравнение показывает заголовок ниже шапки и возвращает фокус", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/819?version=draft");
  await page.getByText("Сравнить с публикацией").click();
  const button = page.getByRole("button", { name: "Сравнить версию 2" });
  await button.press("Enter");
  const heading = page.getByRole("heading", { name: "Сравнение с версией 2" });
  await expect(heading).toBeVisible();
  await expect
    .poll(async () => (await heading.boundingBox())!.y, { timeout: 2000 })
    .toBeGreaterThanOrEqual(73);
  await page.getByRole("button", { name: "Закрыть сравнение" }).press("Enter");
  await expect(button).toBeFocused();
  await expect(button).toBeInViewport({ ratio: 1 });
});

test("К сохранению → каталог из шапки → Назад за один шаг, ввод на месте", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/819?version=draft");
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Вариант с правками");
  await page.getByRole("link", { name: "К сохранению" }).press("Enter");
  const save = page.locator("#save");
  await expect(save).toBeFocused();
  const heading = page.getByRole("heading", {
    name: "О курсе",
    exact: true,
  });
  await expect
    .poll(
      () =>
        heading.evaluate((h) => {
          const bounds = h.getBoundingClientRect();
          const edge = document
            .querySelector("header")!
            .getBoundingClientRect().bottom;
          return bounds.bottom <= edge || bounds.top >= edge;
        }),
      { timeout: 2000 },
    )
    .toBeTruthy();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Сохранить черновик" }),
  ).toBeFocused();
  const header = page.getByRole("banner");
  const menu = header.getByLabel("Меню", { exact: true });
  if (await menu.isVisible()) await menu.click();
  await header.getByRole("link", { name: "Каталог курсов" }).click();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  // Let the editor mount a frame before the course menu, as on a slower phone.
  const slow =
    page.viewportSize()!.width === 320 &&
    page.context().browser()?.browserType().name() === "chromium"
      ? await page.context().newCDPSession(page)
      : null;
  await slow?.send("Emulation.setCPUThrottlingRate", { rate: 5 });
  try {
    await page.goBack();
    await expect(
      page
        .getByRole("main")
        .getByRole("heading", { name: "Вариант с правками" }),
    ).toBeVisible();
    await expect(page).toHaveURL("/catalog/courses/819?version=draft");
    await expect(page.getByRole("complementary")).toBeVisible();
    // Back restores the save section in the shorter overview, with the editor closed.
    await expect(save).toBeFocused({ timeout: 3000 });
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(title).toHaveCount(0);
  } finally {
    await slow?.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await slow?.detach();
  }
  await page.getByText("Сравнить с публикацией").press("Enter");
  await expect(
    page.getByRole("button", { name: "Сравнить версию 2" }),
  ).toBeVisible();
});

test("Название остаётся в сессии при долгом просмотре каталога", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  await page.clock.install();
  await page.goto(createUrl);
  const title = page.getByLabel("Название курса");
  await title.fill("Теория графов");
  await page.getByRole("link", { name: "Лотос" }).click();
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  await page.clock.fastForward("00:06:00");
  await page.goBack();
  await expect(title).toHaveValue("Теория графов", { timeout: 3000 });
});

test("Из версий в настройки курса и назад с сохранением текста материала", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/819?version=draft");
  await page
    .getByRole("main")
    .getByRole("link", { name: "Греческий храм" })
    .click();
  await page.getByRole("button", { name: "Изменить материал" }).click();
  const material = page.getByLabel("Текст материала");
  await material.fill("Неотправленное изменение");
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await expect(
    page.getByRole("main").getByRole("heading", { name: "О курсе" }),
  ).toBeVisible();
  const menu = page.getByRole("button", { name: /Разделы курса,/ });
  if (await menu.isVisible()) await menu.click();
  const quota = page.waitForResponse("**/api/files/storage");
  await page
    .getByRole("link", { name: "Настройки курса", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Настройки", exact: true }),
  ).toBeVisible();
  expect((await quota).status()).toBe(200);
  await page.goBack();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Греческий храм" })
    .click();
  await page.getByRole("button", { name: "Изменить материал" }).click();
  await expect(material).toHaveValue("Неотправленное изменение");
});

for (const update of ["Более новая правка", content.title, null])
  test(
    "Поздний ответ на сохранение после возврата " +
      (update === content.title
        ? "сохраняет возврат к исходному названию"
        : update
          ? "не стирает более новый ввод"
          : "обновляет ревизию без повторной записи"),
    async ({ page }) => {
      await mockSession(page, 2);
      const pending = Promise.withResolvers<void>();
      let current = draft;
      let writes = 0;
      await page.route("**/api/courses/18/**", async (route) => {
        if (route.request().method() === "PUT") {
          writes++;
          await pending.promise;
          current = {
            ...draft,
            revision: 4,
            content: route.request().postDataJSON().content,
          };
        }
        return route.fulfill({
          json: route.request().url().endsWith("/versions")
            ? [version]
            : current,
        });
      });
      await page.goto(url);
      await page.getByRole("button", { name: "Изменить курс" }).click();
      const title = page.getByLabel("Название курса");
      const save = page.getByRole("button", { name: "Сохранить черновик" });
      await title.fill("Отправленная правка");
      await save.click();
      await expect.poll(() => writes).toBe(1);
      const response = page.waitForResponse(
        (r) => r.request().method() === "PUT",
      );
      await page.getByRole("link", { name: "Лотос" }).click();
      await expect(page).toHaveURL("/catalog/all");
      await page.goBack();
      await page.getByRole("button", { name: "Изменить курс" }).click();
      await expect(title).toHaveValue("Отправленная правка");
      const unlocked = await title.isEnabled();
      if (update && unlocked) await title.fill(update);
      pending.resolve();
      await response;
      await expect(title).toBeEnabled();
      if (!update) {
        await expect(
          page.getByRole("heading", { name: "Черновик · ревизия 4" }),
        ).toBeVisible({ timeout: 3000 });
        await expect(title).toHaveValue("Отправленная правка");
        await expect(save).toBeDisabled();
        await expect(
          page.getByRole("button", { name: "Сравнить с сервером" }),
        ).toHaveCount(0);
        expect(writes).toBe(1);
        return;
      }
      if (!unlocked) await title.fill(update);
      await page.getByRole("link", { name: "Лотос" }).click();
      await expect(page).toHaveURL("/catalog/all");
      await page.goBack();
      await page.getByRole("button", { name: "Изменить курс" }).click();
      await expect(title).toHaveValue(update, { timeout: 3000 });
      expect(writes).toBe(1);
    },
  );

test("Ошибка сравнения Lumi не попадает в подтверждение публикации", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/819?version=draft");
  await page.getByText("Сравнить с публикацией").click();
  await page.getByRole("button", { name: "Сравнить версию 1" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Не удалось открыть",
  );
  await page.getByRole("button", { name: "Опубликовать" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0, { timeout: 2000 });
});

for (const late of [false, true])
  test(
    "После 403 на сохранение закрытый курс скрывается, при восстановлении доступа ввод остаётся" +
      (late ? " после возврата" : ""),
    async ({ page }) => {
      await mockSession(page, 2);
      let revoked = false;
      const pending = Promise.withResolvers<void>();
      await page.route("**/api/courses/18/**", async (route) => {
        if (route.request().method() === "PUT") {
          await pending.promise;
          revoked = true;
        }
        if (revoked) return route.fulfill({ status: 403, json: {} });
        return route.fulfill({
          json: route.request().url().endsWith("/versions") ? [version] : draft,
        });
      });
      await page.goto(url);
      await page.getByRole("button", { name: "Изменить курс" }).click();
      const title = page.getByLabel("Название курса");
      await title.fill("Сохранить при возврате");
      const sent = page.waitForRequest((r) => r.method() === "PUT");
      await page.getByRole("button", { name: "Сохранить черновик" }).click();
      await sent;
      if (late) {
        await page.getByRole("link", { name: "Лотос" }).click();
        await expect(page).toHaveURL("/catalog/all");
        await page.goBack();
        await page.getByRole("button", { name: "Изменить курс" }).click();
        await expect(title).toHaveValue("Сохранить при возврате");
        await page.getByText("Сравнить с публикацией").click();
        await expect(
          page.getByRole("button", { name: "Сравнить версию 2" }),
        ).toBeVisible();
      }
      pending.resolve();
      await expect(page.getByText(/Недостаточно прав/)).toBeVisible({
        timeout: 4000,
      });
      await expect(title).toHaveCount(0, { timeout: 2000 });
      await expect(
        page.getByRole("navigation", { name: "Разделы курса" }),
      ).toHaveCount(0);
      revoked = false;
      await page.getByRole("link", { name: "В каталог курсов" }).click();
      await expect(page).toHaveURL("/catalog/all");
      await page.goBack();
      await page.getByRole("button", { name: "Изменить курс" }).click();
      await expect(title).toHaveValue("Сохранить при возврате");
    },
  );

test("403 при записи с доступом на чтение оставляет редактор и мой ввод", async ({
  page,
}) => {
  await mockSession(page, 2);
  let reads = 0;
  await page.route("**/api/courses/18/**", (route) => {
    if (route.request().method() === "PUT")
      return route.fulfill({
        status: 403,
        json: { detail: "Недоступная функция" },
      });
    if (route.request().url().endsWith("/versions"))
      return route.fulfill({ json: [version] });
    reads++;
    return route.fulfill({ json: draft });
  });
  await page.goto(url);
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Закрытая функция");
  await page.getByRole("button", { name: "Сохранить черновик" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    /Недостаточно прав/,
  );
  await expect(title).toHaveValue("Закрытая функция");
  expect(reads).toBe(2);
});

test("Публикация обновляет историю при задержанном первом запросе списка", async ({
  page,
}) => {
  await mockSession(page, 3);
  const pending = Promise.withResolvers<void>();
  let requests = 0;
  let revision = 3;
  const published = { ...version, id: 26, number: 3 };
  await page.route("**/api/courses/18/**", async (route) => {
    const path = route.request().url();
    if (path.endsWith("/draft"))
      return route.fulfill({ json: { ...draft, revision } });
    if (path.endsWith("/publish")) {
      revision++;
      return route.fulfill({ status: 201, json: published });
    }
    if (++requests === 1) {
      await pending.promise;
      return route.fulfill({ json: [version] });
    }
    return route.fulfill({ json: [published, version] });
  });
  await page.goto(url);
  await page.getByText("Сравнить с публикацией").click();
  await expect.poll(() => requests).toBe(1);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Опубликовать" })
    .click();
  try {
    await expect(page.getByText("Опубликована версия 3.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Сравнить версию 3" }),
    ).toBeVisible({ timeout: 2500 });
  } finally {
    pending.resolve();
  }
  await expect(
    page.getByRole("button", { name: "Сравнить версию 3" }),
  ).toBeVisible();
  expect(requests).toBe(2);
});

test("Медленное чтение истории после возврата не уводит фокус из редактора", async ({
  page,
}) => {
  await mockSession(page, 2);
  const pending = Promise.withResolvers<void>();
  let reads = 0;
  await page.route("**/api/courses/18/**", async (route) => {
    if (route.request().url().endsWith("/versions")) {
      if (++reads > 1) await pending.promise;
      return route.fulfill({ json: [version] });
    }
    return route.fulfill({ json: draft });
  });
  await page.goto(url);
  await page.getByText("Сравнить с публикацией").click();
  await expect(
    page.getByRole("button", { name: "Сравнить версию 2" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Изменить курс" }).click();
  const title = page.getByLabel("Название курса");
  await title.fill("Вариант");
  await page.getByRole("link", { name: "К сохранению" }).press("Enter");
  await page.getByRole("link", { name: "Лотос" }).click();
  await expect(page).toHaveURL("/catalog/all");
  await page.goBack();
  await page.getByText("Сравнить с публикацией").click();
  await expect.poll(() => reads).toBe(2);
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await title.fill("Продолжаю ввод");
  pending.resolve();
  await expect(
    page.getByRole("button", { name: "Сравнить версию 2" }),
  ).toBeVisible();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await expect(title).toBeFocused({ timeout: 2000 });
  await expect(title).toHaveValue("Продолжаю ввод");
});

test("Добавление материала и модуля с клавиатуры переводит фокус в новые названия", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/819?version=draft");
  await page.getByRole("button", { name: "Изменить модуль" }).click();
  await page.getByRole("button", { name: "Добавить материал" }).press("Enter");
  const material = page.getByLabel("Материал 2.4", { exact: true });
  await expect(material).toBeFocused({ timeout: 3000 });
  await expect(material).toBeInViewport({ ratio: 1 });
  expect((await material.boundingBox())!.y).toBeGreaterThanOrEqual(73);
  await page.keyboard.type("Acropolis");
  await expect(material).toHaveValue("Acropolis");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Текст материала").last()).toBeFocused();
  await page.getByRole("button", { name: "Изменить курс" }).click();
  await page.getByRole("button", { name: "Добавить модуль" }).press("Enter");
  const unit = page.getByLabel("Модуль 3");
  await expect(unit).toBeFocused({ timeout: 3000 });
  await expect(unit).toBeInViewport({ ratio: 1 });
});

test("Ошибка названия ведёт из сохранения в конкретное поле и снимается при исправлении", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/819?version=draft");
  await page
    .getByRole("main")
    .getByRole("link", { name: "Греческий храм" })
    .click();
  await page.getByRole("button", { name: "Изменить материал" }).click();
  const material = page.getByLabel("Материал 2.3", { exact: true });
  await material.fill(" ");
  await expect(material).toHaveAttribute("aria-invalid", "true", {
    timeout: 2500,
  });
  await expect(material).toHaveAccessibleDescription(
    "Введите название материала.",
  );
  await page.getByRole("link", { name: "К сохранению" }).press("Enter");
  const save = page.getByRole("button", { name: "Сохранить черновик" });
  await expect(save).toBeDisabled();
  await page
    .getByRole("button", { name: "К полю «Материал 2.3»" })
    .press("Enter");
  await expect(material).toBeFocused();
  await expect(material).toBeInViewport({ ratio: 1 });
  expect((await material.boundingBox())!.y).toBeGreaterThanOrEqual(73);
  await material.fill("Колоннада");
  await expect(material).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Введите название материала.")).toHaveCount(0);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("Черновик сохранён.")).toBeVisible();
  await expect(material).toHaveValue("Колоннада");
});

test("Создание версии после подключения требует отдельного подтверждения", async ({
  page,
}) => {
  await mockSession(page, 3);
  const writes: string[] = [];
  await page.route("**/api/courses/18/**", (route) => {
    const request = route.request();
    if (request.method() === "GET")
      return route.fulfill({
        status: 404,
        json: { detail: "Open a course draft first" },
      });
    writes.push(new URL(request.url()).pathname);
    return route.fulfill({ json: draft });
  });
  await page.goto("/catalog/courses/18?version=new");
  const enable = page.getByRole("button", { name: "Включить версии" });
  await expect(enable).toBeVisible();
  expect(writes).toEqual([]);
  await enable.click();
  const dialog = page.getByRole("dialog", { name: "Создать версию курса?" });
  await expect(dialog.getByLabel("Комментарий")).toBeVisible();
  await dialog.getByRole("button", { name: "Отмена" }).click();
  await expect(page).toHaveURL(url);
  expect(writes).toEqual(["/api/courses/18/draft"]);
});
