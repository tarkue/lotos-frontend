import { test, expect, mockSession } from "./fixtures";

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
  expect(reads).toEqual(["15"]);
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Черновик" }).click();
  await page.getByLabel("Текст материала").fill("Мой вариант");
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: /Версия 1/ }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Черновик" }).click();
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
  await expect(page.getByLabel("Текст материала")).toBeVisible();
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
