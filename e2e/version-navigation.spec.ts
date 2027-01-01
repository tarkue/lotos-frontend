import { test, expect, mockSession } from "./fixtures";
const root = "/catalog/courses/820";
test("Версии используют страницы курса и урока", async ({ page }) => {
  await mockSession(page, 2, "versions-demo");
  const main = page.getByRole("main");
  const picker = page.getByRole("combobox", { name: "Версия курса" });
  await page.route("**/api/students/my-courses/820/**/comments**", (route) =>
    route.fulfill({
      json: { comments: [], total: 0, total_pages: 0, page: 1, page_size: 10 },
    }),
  );
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") && r.method() !== "GET") writes.push(r.url());
  });
  async function capture(name: string) {
    await expect(picker).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(page.viewportSize()!.width);
    if (process.env.EVIDENCE)
      await page.screenshot({
        animations: "disabled",
        fullPage: true,
        path:
          process.env.EVIDENCE +
          "/" +
          name +
          "-" +
          page.viewportSize()!.width +
          ".png",
      });
  }
  for (const [name, query] of [
    ["draft", "?version=draft"],
    ["archive", "?version=15"],
    ["current", ""],
  ]) {
    await page.goto(root + query);
    const link = main.getByRole("link", { name: "Греческий храм" });
    await expect(link).toHaveAttribute("href", root + "/42/63" + query, {
      timeout: 5000,
    });
    await expect(main.getByRole("textbox")).toHaveCount(0);
    await capture(name + "-course");
    await link.click();
    await expect(
      main.getByRole("heading", { name: "Греческий храм" }),
    ).toBeVisible();
    await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
    if (!query) await expect(main.getByText("Комментарии (0)")).toBeVisible();
    await capture(name + "-lesson");
    await main.getByRole("link", { name: "Дальше" }).click();
    await expect(page).toHaveURL(root + "/42/64" + query + "#lesson-heading");
    await page.reload();
    await expect(
      main.getByRole("heading", { name: "Римский форум" }),
    ).toBeVisible();
    await page.goBack();
    await expect(
      main.getByRole("heading", { name: "Греческий храм" }),
    ).toBeVisible();
    await page.goForward();
    await expect(
      main.getByRole("heading", { name: "Римский форум" }),
    ).toBeVisible();
    const outline = page.getByRole("button", { name: /Содержание модуля/ });
    if (page.viewportSize()!.width === 320) await outline.click();
    const first = page
      .getByRole("complementary")
      .getByRole("link", { name: "Греческий храм" });
    await expect(first).toHaveAttribute(
      "href",
      root + "/42/63" + query + "#lesson-heading",
    );
    await first.click();
    await expect(
      main.getByRole("heading", { name: "Греческий храм" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Вернуться к курсу" }).click();
    await expect(page).toHaveURL(root + query);
  }
  expect(writes).toEqual([]);
});

test("При смене версии урок остаётся на своём адресе и не подменяется опубликованным", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  const main = page.getByRole("main");
  const picker = page.getByRole("combobox", { name: "Версия курса" });
  const writes: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/") && req.method() !== "GET")
      writes.push(req.url());
  });
  await page.route("**/api/courses/820/versions/15", (route) =>
    route.fulfill({
      json: {
        title: "История",
        modules: [
          {
            id: 42,
            title: "Старый модуль",
            position: 1,
            materials: [
              {
                id: 63,
                position: 1,
                title: "Архивный урок",
                type: "text",
                text_content: "- [x] Архивная заметка",
              },
            ],
          },
        ],
      },
    }),
  );
  await page.route("**/api/courses/820/draft", (route) =>
    route.fulfill({
      json: {
        course_id: 820,
        revision: 3,
        content: {
          title: "Черновое название",
          modules: [
            {
              id: 42,
              title: "Новый модуль",
              position: 1,
              materials: [
                {
                  id: 63,
                  position: 2,
                  title: "Черновой урок",
                  type: "text",
                  text_content: "Правка автора",
                },
                {
                  id: null,
                  position: 63,
                  title: "Без идентификатора",
                  type: "text",
                  text_content: "Новый текст",
                },
              ],
            },
          ],
        },
      },
    }),
  );
  await page.goto(root + "/42/63?version=15");
  await expect(main.getByText("Архивная заметка")).toBeVisible();
  await expect(main.getByRole("checkbox")).toBeDisabled();
  await expect(
    main.getByRole("button", {
      name: /Изменить|Удалить|Сохранить|Опубликовать/,
    }),
  ).toHaveCount(0);
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Черновик" }).click();
  await expect(page).toHaveURL(root + "/42/63?version=draft");
  await expect(main.getByText("Правка автора")).toBeVisible();
  await expect(main.getByRole("textbox")).toHaveCount(0);
  await main.getByRole("button", { name: "Изменить материал" }).click();
  await expect(main.getByRole("textbox")).toHaveCount(2);
  await main.getByLabel("Текст материала").fill("Мой ввод");
  await main.getByRole("link", { name: "Дальше" }).click();
  await expect(page).toHaveURL(root + "/42/p63?version=draft#lesson-heading");
  await expect(main.getByText("Новый текст")).toBeVisible();
  await expect(main.getByRole("textbox")).toHaveCount(0);
  await main.getByRole("link", { name: "Назад" }).click();
  await expect(main.getByText("Мой ввод")).toBeVisible();
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: /Версия 2/ }).click();
  await expect(main.getByText("Архивная заметка")).toBeVisible();
  await expect(main.getByText("Мой ввод")).toHaveCount(0);
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Текущий курс" }).click();
  await expect(page).toHaveURL(root + "/42/63");
  await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
  await page.goto(root + "/42/64?version=15");
  await expect(main.getByText(/В этой версии нет/)).toBeVisible();
  await expect(main.getByText(/Римский форум/)).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "О курсе", exact: true }),
  ).toHaveAttribute("href", root + "?version=15");
  await page.goto(root + "/42?version=15");
  await expect(main.getByText("Архивная заметка")).toBeVisible();
  expect(writes).toEqual([]);
});

test("Публикация нового урока заменяет временный адрес постоянным", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  let published = false;
  await page.route("**/api/courses/820/draft", (route) =>
    route.fulfill({
      json: {
        course_id: 820,
        revision: published ? 5 : 4,
        content: {
          title: "Архитектура",
          modules: [
            {
              id: published ? 42 : null,
              position: 2,
              title: "Античность",
              materials: [
                {
                  id: published ? 63 : null,
                  position: 3,
                  title: "Новый урок",
                  type: "text",
                  text_content: "Текст урока",
                },
              ],
            },
          ],
        },
      },
    }),
  );
  await page.route("**/api/courses/820/versions/publish", (route) => {
    expect(route.request().postDataJSON().expected_revision).toBe(4);
    published = true;
    return route.fulfill({ status: 201, json: { number: 3 } });
  });
  await page.goto(root + "/p2/p3?version=draft");
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Опубликовать" })
    .click();
  await expect(page).toHaveURL(root + "/42/63?version=draft", {
    timeout: 5000,
  });
  await expect(page.getByText("Текст урока")).toBeVisible();
});
