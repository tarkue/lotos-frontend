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
