import { test, expect, mockSession } from "./fixtures";

import type { Page } from "@playwright/test";
async function editLesson(page: Page) {
  await page
    .getByRole("main")
    .getByRole("link", { name: "Греческий храм" })
    .click();
  await page.getByRole("button", { name: "Изменить материал" }).click();
}
const course = "/catalog/courses/819";
test("Переключатель загружает только выбранный снимок и возвращает правки", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  const reads: string[] = [];
  page.on("request", (req) => {
    if (/\/api\/courses\/819\/(draft|versions\/\d+)$/.test(req.url()))
      reads.push(req.url().split("/").pop()!);
  });
  await page.goto(course);
  const picker = page.getByRole("combobox", { name: "Версия курса" });
  await picker.press("ArrowDown");
  await expect(page.getByRole("option", { name: /Версия 2/ })).toBeVisible();
  expect(reads).toEqual([]);
  await page.getByRole("option", { name: /Версия 2/ }).click();
  await expect(
    page
      .getByRole("main")
      .getByRole("heading", { name: "Архитектура античности" }),
  ).toBeVisible();
  await page.getByText("Греческий храм").click();
  await expect(page.getByText(/Дорический, ионический/)).toBeVisible();
  expect(reads).toEqual(["15", "15"]);
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Черновик" }).click();
  await editLesson(page);
  await page.getByLabel("Текст материала").fill("Мой вариант");
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: /Версия 1/ }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Черновик" }).click();
  await editLesson(page);
  await expect(page.getByLabel("Текст материала")).toHaveValue("Мой вариант");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
});

test("Создание версии требует подтверждения и не публикует при клике вне диалога", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  let posts = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/publish"))
      posts++;
  });
  await page.goto(course);
  await page.getByText("Текущий курс", { exact: true }).click();
  await page.getByRole("option", { name: /Создать версию/ }).click();
  await page.getByLabel("Комментарий").fill("Текст новой версии");
  await page.mouse.click(3, 3);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(posts).toBe(0);
  await expect(page).toHaveURL(course + "?version=draft");
  await page.getByRole("combobox", { name: "Версия курса" }).press("ArrowDown");
  await page.getByRole("option", { name: /Создать версию/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Комментарий").fill("Раздел об ордерах");
  await dialog.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByText("Опубликована версия 3.")).toBeVisible();
  expect(posts).toBe(1);
  await page.getByRole("combobox", { name: "Версия курса" }).press("ArrowDown");
  await expect(page.getByRole("option", { name: /Версия 3/ })).toContainText(
    "Раздел об ордерах",
  );
});

test("Старый адрес открывает черновик внутри курса, преподавателю недоступна публикация", async ({
  page,
}) => {
  await mockSession(page, 2, "versions-demo");
  await page.goto("/catalog/versions/819");
  await expect(page).toHaveURL(course + "?version=draft");
  await expect(page.getByLabel("Текст материала")).toHaveCount(0);
  await expect(
    page.getByRole("main").getByRole("link", { name: "Греческий храм" }),
  ).toBeVisible();
  await page.getByRole("combobox", { name: "Версия курса" }).press("ArrowDown");
  await expect(page.getByRole("option", { name: /Версия 2/ })).toBeVisible();
  await expect(
    page.getByRole("option", { name: /Создать версию/ }),
  ).toHaveCount(0);
});

test("Выделение комментария с отпусканием вне диалога сохраняет ввод", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto(course + "?version=new");
  const field = page.getByLabel("Комментарий");
  await field.fill("Комментарий не должен исчезнуть");
  const rect = (await field.boundingBox())!;
  await page.mouse.move(rect.x + 85, rect.y + 19);
  await page.mouse.down();
  await page.mouse.move(3, 3, { steps: 14 });
  await page.mouse.up();
  await expect(field).toHaveValue("Комментарий не должен исчезнуть");
  await page.mouse.click(3, 3);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const compare of [false, true])
  test(
    "Создание с правками фокусирует сохранение" +
      (compare ? " из сравнения" : " из черновика"),
    async ({ page }) => {
      await mockSession(page, 3, "versions-demo");
      let publications = 0;
      page.on("request", (r) => {
        if (r.url().endsWith("/versions/publish")) publications++;
      });
      await page.goto(course + "?version=draft");
      await editLesson(page);
      await page.getByLabel("Текст материала").fill("Локальные изменения");
      if (compare) {
        await page.getByText("Сравнить с публикацией").click();
        await page.getByRole("button", { name: "Сравнить версию 2" }).click();
        await expect(
          page.getByRole("region", { name: "Сравнение с версией 2" }),
        ).toBeVisible();
      }
      await page
        .getByRole("combobox", { name: "Версия курса" })
        .press("ArrowDown");
      await page.getByRole("option", { name: /Создать версию/ }).click();
      const save = page.getByRole("button", { name: "Сохранить черновик" });
      await expect(save).toBeFocused();
      await expect(page).toHaveURL(course + "?version=draft");
      await expect(save).toHaveAccessibleDescription(
        /Чтобы создать версию, сначала сохраните изменения/,
      );
      await expect(save).toBeInViewport({ ratio: 1 });
      await expect(save).toBeFocused();
      await save.click();
      await expect(page.getByText("Черновик сохранён.")).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Опубликовать" }),
      ).toBeEnabled();
      expect(publications).toBe(0);
    },
  );

test("Сравнение использует свежий список переключателя до публикации", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  let reads = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/courses/819/versions")) reads++;
  });
  await page.goto(course + "?version=draft");
  await page.getByRole("combobox", { name: "Версия курса" }).press("ArrowDown");
  await expect(page.getByRole("option", { name: /Версия 2/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Сравнить с публикацией").click();
  await expect(
    page.getByRole("button", { name: "Сравнить версию 2" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Опубликовать" }).click();
  expect(reads).toBe(1);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Опубликовать" })
    .click();
  await expect(
    page.getByRole("button", { name: "Сравнить версию 3" }),
  ).toBeVisible();
  expect(reads).toBe(2);
});

test("Снимок показывает срок задания и опубликованный тест", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.route("**/api/courses/819/versions/15", (route) =>
    route.fulfill({
      json: {
        title: "Архитектура",
        modules: [
          {
            title: "Античность",
            position: 1,
            materials: [
              {
                title: "Храмы",
                position: 1,
                type: "text",
                homework: [
                  { description: "Эссе", deadline: "2027-01-15" },
                  { description: "Чертёж", deadline: "2027-01-16T12:30:00Z" },
                ],
                tests: [{ title: "Ордер", status: "published", questions: [] }],
              },
            ],
          },
        ],
      },
    }),
  );
  await page.goto(course + "?version=15");
  await page.getByText("Храмы", { exact: true }).click();
  await expect(page.locator('time[datetime="2027-01-15"]')).toHaveText(
    /15 января 2027 г\.$/,
  );
  await expect(
    page.locator('time[datetime="2027-01-16T12:30:00Z"]'),
  ).toContainText("12:30 UTC");
  await expect(page.getByText("Ордер · Опубликован")).toBeVisible();
  await expect(page.getByText(/Готов к публикации/)).toHaveCount(0);
});

test("Архив повторяет обзор курса и открывает материал без живых запросов", async ({
  page,
}, info) => {
  await mockSession(page, 2, "versions-demo");
  const root = "/catalog/courses/820";
  const main = page.getByRole("main");
  const picker = page.getByRole("combobox", { name: "Версия курса" });
  const name = "Греческий храм";
  async function capture(mode: string) {
    await expect(main.getByRole("heading", { name: "О курсе" })).toBeVisible();
    await expect(main.getByText("Модуль 2")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 0));
    const filename = mode + "-" + page.viewportSize()!.width + ".png";
    const body = await page.screenshot({
      animations: "disabled",
      fullPage: true,
      path: process.env.EVIDENCE
        ? process.env.EVIDENCE + "/" + filename
        : undefined,
    });
    await info.attach(filename, { body, contentType: "image/png" });
    return Promise.all(
      ["История архитектуры", "Античность", name].map((title) =>
        main.getByText(title, { exact: true }).boundingBox(),
      ),
    );
  }
  await page.goto(root);
  await expect(picker).toBeVisible();
  await expect(main.getByRole("link", { name })).toBeVisible();
  const live = await capture("current");
  const requests: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (/^\/api\/(courses|teacher|students|materials|modules)\//.test(path))
      requests.push(req.method() + " " + path);
  });
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: /Версия 2/ }).click();
  const card = main.getByRole("link", { name });
  await expect(card).toBeVisible();
  expect(await capture("archive")).toEqual(live);
  await expect(card).toHaveAttribute("href", root + "/42/63?version=15");
  const moduleToggle = main.getByRole("button", {
    name: /Модуль 2.*Античность/,
  });
  await moduleToggle.press("Space");
  await expect(card).toBeHidden();
  await expect(moduleToggle).toHaveAttribute("aria-expanded", "false");
  await moduleToggle.press("Enter");
  await expect(card).toBeVisible();
  await expect(moduleToggle).toBeFocused();
  await card.press("Enter");
  await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
  await expect(page).toHaveURL(root + "/42/63?version=15");
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await expect(card).toBeVisible();
  await expect(main.getByText(/Дорический, ионический/)).toHaveCount(0);
  expect(requests).toEqual([
    "GET /api/courses/820/versions",
    "GET /api/courses/820/versions/15",
    "GET /api/courses/820/versions/15",
    "GET /api/courses/820/versions/15",
  ]);
});

test("Смена снимка сбрасывает материал и показывает только сохранённую тему", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  const live: string[] = [];
  page.on("request", (req) => {
    if (
      /\/api\/(teacher\/courses\/819|courses\/819\/(theme|draft))/.test(
        req.url(),
      ) ||
      (req.url().includes("/api/") && req.method() !== "GET")
    )
      live.push(req.url());
  });
  await page.route("**/api/courses/819/versions/14", (route) =>
    route.fulfill({
      json: {
        title: "Ранняя версия",
        theme: {
          palette: {
            primary: "#123456",
            background: "#FFFFFF",
            accent: "#334455",
          },
        },
        modules: [
          {
            title: "Планы",
            position: 2,
            materials: [
              {
                position: 3,
                title: "Греческий храм",
                type: "text",
                text_content: "- [x] Чертёж проверен",
                transcript: "Пояснение к чертежу",
                file_ids: [51],
                content_url: "https://example.org/plan",
              },
            ],
          },
        ],
      },
    }),
  );
  await page.goto(course + "?version=15");
  const card = page
    .getByRole("main")
    .getByRole("link", { name: "Греческий храм" });
  await card.click();
  await expect(page.getByText(/Дорический, ионический/)).toBeVisible();
  await page.getByRole("combobox", { name: "Версия курса" }).press("ArrowDown");
  await page.getByRole("option", { name: /Версия 1/ }).click();
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Ранняя версия" }),
  ).toHaveCSS("color", "rgb(18, 52, 86)");
  await expect(card).toHaveAttribute("href", course + "/p2/p3?version=14");
  await card.click();
  await expect(page.getByText(/Дорический, ионический/)).toHaveCount(0);
  await expect(page.getByText("Чертёж проверен")).toBeVisible();
  await expect(page.getByText("Пояснение к чертежу")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Открыть материал" }),
  ).toHaveAttribute("href", "https://example.org/plan");
  await expect(
    page.getByRole("button", { name: "Скачать файл 1" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await page.getByRole("main").getByText("Планы", { exact: true }).click();
  await expect(card).toBeHidden();
  await page.getByRole("main").getByText("Планы", { exact: true }).click();
  await expect(card).toBeVisible();
  expect(live).toEqual([]);
});

for (const role of [1, 2])
  test("Архив закрыт при отказе в доступе, роль " + role, async ({ page }) => {
    await mockSession(page, role, "versions-demo");
    let reads = 0;
    await page.route("**/api/courses/819/versions/15", (route) => {
      reads++;
      return route.fulfill({ status: 403, json: { detail: "Access denied" } });
    });
    await page.goto(course + "?version=15");
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Версия курса" }),
    ).toHaveCount(0);
    await expect(page.getByText("Греческий храм")).toHaveCount(0);
    expect(reads).toBe(role === 1 ? 0 : 1);
  });

test("Преподаватель переходит из снимка в общий черновик без потери правок", async ({
  page,
}) => {
  await mockSession(page, 2, "versions-demo");
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/courses/819/") && request.method() !== "GET")
      writes.push(request.url());
  });
  await page.goto(course + "?version=draft");
  const field = page.getByLabel("Текст материала");
  await editLesson(page);
  await field.fill("Моя правка");
  const picker = page.getByRole("combobox", { name: "Версия курса" });
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: /Версия 2/ }).click();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Греческий храм" }),
  ).toBeVisible();

  const prepare = async () => {
    await picker.press("ArrowDown");
    await page.getByRole("option", { name: "Подготовить версию" }).click();
  };
  await prepare();
  const dialog = page.getByRole("dialog", { name: "Подготовить версию" });
  await expect(dialog).toContainText("общий черновик");
  await expect(dialog).toContainText("только администратор");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(course + "?version=15");
  await prepare();
  await dialog.getByRole("button", { name: "Открыть черновик" }).click();
  await expect(page).toHaveURL(course + "?version=draft");
  await editLesson(page);
  await expect(field).toHaveValue("Моя правка");
  await prepare();
  await dialog.getByRole("button", { name: "Открыть черновик" }).click();
  await expect(page.locator("#draft")).toBeFocused();
  await expect(field).toHaveValue("Моя правка");
  await expect(page.getByRole("button", { name: "Опубликовать" })).toHaveCount(
    0,
  );
  expect(writes).toEqual([]);
});

test("Роль ученика из профиля исключает создание даже с cookie администратора", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({
      json: { id: 1, role_id: 1, first_name: "Анна", last_name: "Лотова" },
    }),
  );
  await page.goto(course + "?version=new");
  await expect(page.getByText(/Версии доступны только/)).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Версия курса" }),
  ).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
