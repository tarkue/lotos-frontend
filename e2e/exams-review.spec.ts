import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const materials = "**/teacher/courses/71/modules/72/materials";

async function createTextLesson(page: Page) {
  await page.goto("/api/exam-teacher");
  await page.getByRole("button", { name: "Создать урок" }).click();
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
  let reloads = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) reloads++;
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
  expect(reloads).toBe(0);
});

test("Клавиатура входит в существующий текст и возвращается к изменённому блоку", async ({
  page,
}) => {
  await page.goto("/api/exam-teacher");
  await page
    .getByRole("button", { name: "Редактировать материал" })
    .press("Enter");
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
