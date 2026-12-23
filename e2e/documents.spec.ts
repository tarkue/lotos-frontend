import type { Request } from "@playwright/test";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { test, expect, mockSession } from "./fixtures";
const pdf = {
  name: "signed.pdf",
  mimeType: "application/pdf",
  buffer: readFileSync(join(__dirname, "../stories/static/document.pdf")),
};
const replacement = {
  ...pdf,
  name: "updated.pdf",
  buffer: Buffer.concat([pdf.buffer, Buffer.from("\n")]),
};
async function multipart(request: Request, expected = pdf) {
  const form = await new Response(new Uint8Array(request.postDataBuffer()!), {
    headers: { "content-type": request.headers()["content-type"] },
  }).formData();
  const file = form.get("file") as File;
  expect(file.name).toBe(expected.name);
  expect(file.type).toBe(expected.mimeType);
  expect(Buffer.from(await file.arrayBuffer()).equals(expected.buffer)).toBe(
    true,
  );
  return form;
}
async function checkPublication(request: Request, groups: string[]) {
  expect(request.method()).toBe("POST");
  const data = await multipart(request);
  expect(JSON.parse(String(data.get("details")))).toEqual({
    title: "Анкета",
    description: "Заполните",
    audience: groups.length ? "groups" : "all",
    groups,
  });
}
const root = "/api/document-requests";
for (const role of [1, 2, 3]) {
  test("Входящие и замена PDF, роль " + role, async ({ page }) => {
    const token =
      role === 3
        ? "documents-admin"
        : role === 2
          ? "documents-teacher"
          : "access_token-test";
    await mockSession(page, role, token);
    let count = 0;
    await page.route("**/api/document-requests/**", async (route) => {
      const request = route.request();
      expect(request.headers().authorization).toBe("Bearer " + token);
      const url = new URL(request.url());
      if (
        url.pathname === root + "/mine/7/template" &&
        request.method() === "GET"
      )
        return route.fulfill({ contentType: pdf.mimeType, body: pdf.buffer });
      if (url.pathname === root + "/mine/7/response") {
        expect(request.method()).toBe("PUT");
        await multipart(request, count ? replacement : pdf);
        count++;
        return route.fulfill({ status: 204 });
      }
      expect(url.pathname).toBe(root + "/mine");
      expect(url.searchParams.get("page")).toBe("1");
      expect(url.searchParams.get("page_size")).toBe("10");
      return route.fulfill({
        json: {
          items: [
            {
              id: 7,
              title: "Согласие",
              description: "Подпишите",
              submitted_at: count ? "2026-12-15T11:30:00Z" : null,
            },
          ],
          total: 1,
        },
      });
    });
    await page.goto("/profile/documents");
    const download = page.waitForEvent("download");
    await page.getByText("Скачать шаблон").click();
    expect((await download).suggestedFilename()).toBe("template-7.pdf");
    const input = page.locator("article input[type=file]");
    await input.setInputFiles({ ...pdf, name: "bad.exe" });
    await expect(
      page.getByText("Выберите непустой PDF до 10 МиБ"),
    ).toBeVisible();
    await input.setInputFiles(pdf);
    await page.getByText("Отправить ответ").click();
    await expect(page.getByText(/Отправлено/)).toBeVisible();
    const replace = page.getByText("Заменить ответ");
    await replace.press("Enter");
    await expect(
      page.getByRole("button", { name: "Выбрать файл" }),
    ).toBeFocused();
    await page.getByText("Отмена", { exact: true }).click();
    await expect(replace).toBeFocused();
    await page.getByText("Заменить ответ").click();
    await input.setInputFiles(replacement);
    await page.getByText("Подтвердить замену").click();
    await expect.poll(() => count).toBe(2);
    await expect(page.getByText("Ответ отправлен")).toBeVisible();
  });
}
test("Администратор выбирает группу и скачивает ответ", async ({ page }) => {
  await page.goto("/api/documents-qa");
  await page.goto("/admin/documents");
  await page.getByText("Показать получателей").click();
  await page.route(
    "**/api/document-requests/admin/7/recipients/1/response",
    (r) => r.fulfill({ contentType: pdf.mimeType, body: pdf.buffer }),
  );
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: /Скачать ответ/ })
    .first()
    .click();
  expect((await download).suggestedFilename()).toBe("response-7-1.pdf");
  await page.getByText("Создать запрос").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Название запроса").fill("Анкета");
  await dialog.getByPlaceholder(/Что нужно сделать/).fill("Заполните");
  await dialog.getByText("РИ-33, вечерняя", { exact: true }).click();
  await dialog.locator("input[type=file]").setInputFiles(pdf);
  const created = { id: 8, title: "Анкета", description: "Заполните" };
  await page.route("**" + root + "/admin**", async (r) => {
    if (r.request().method() === "GET")
      return r.fulfill({ json: { items: [created], total: 1 } });
    await checkPublication(r.request(), ["РИ-33, вечерняя"]);
    return r.fulfill({ status: 201, json: created });
  });
  await dialog.getByText("Опубликовать").click();
  await expect(page.getByText("Запрос опубликован")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Анкета" })).toBeVisible();
});
test("Запрет управления и ошибка входящих", async ({ page }) => {
  await mockSession(page, 1);
  await page.goto("/admin/documents");
  await expect(page).toHaveURL(/\/profile$/);
  await page.route("**" + root + "/mine?*", (r) =>
    r.fulfill({ status: 403, json: { detail: "Доступ закрыт" } }),
  );
  await page.goto("/profile/documents");
  await expect(page.getByText("Доступ закрыт")).toBeVisible();
});

test("Публикация для всех после ошибки справочника и отказа сервера", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  await page.route("**" + root + "/admin/groups", (r) =>
    r.fulfill({ status: 403, json: { detail: "Группы недоступны" } }),
  );
  await page.goto("/admin/documents");
  await page.getByText("Создать запрос").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Группы недоступны")).toBeVisible();
  await dialog.getByText("Все пользователи").click();
  await dialog.getByPlaceholder("Название запроса").fill("   ");
  await expect(
    dialog.getByText("Введите текст, не только пробелы"),
  ).toBeVisible();
  await dialog.getByPlaceholder("Название запроса").fill("Анкета");
  await dialog.getByPlaceholder(/Что нужно сделать/).fill("Заполните");
  await dialog.locator("input[type=file]").setInputFiles(pdf);
  await page.route("**" + root + "/admin", async (r) => {
    await checkPublication(r.request(), []);
    return r.fulfill({ status: 422, json: { detail: "Проверьте документ" } });
  });
  await dialog.getByText("Опубликовать").click();
  await expect(dialog.getByText("Проверьте документ")).toBeVisible();
  await expect(dialog.getByPlaceholder("Название запроса")).toHaveValue(
    "Анкета",
  );
  await page.keyboard.press("Escape");
  const warning = page.getByRole("alertdialog");
  await warning.getByText("Отмена").click();
  await expect(dialog.getByPlaceholder("Название запроса")).toHaveValue(
    "Анкета",
  );
  await page.keyboard.press("Escape");
  await warning.getByText("Не сохранять").click();
  await expect(dialog).toHaveCount(0);
});

test("Ошибки скачивания и замены сохраняют старый ответ и файл", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  const sent = page
    .locator("article")
    .filter({ hasText: "Заявление на стипендию" });
  await sent.getByRole("button", { name: /Заявление/ }).press("Enter");
  await sent.getByText("Скачать шаблон").click();
  await expect(sent.getByText("Доступ к документу закрыт")).toBeVisible();
  await sent.getByText("Заменить ответ").click();
  await sent.locator("input[type=file]").setInputFiles(pdf);
  await sent.getByText("Подтвердить замену").click();
  await expect(
    sent.getByText("Действие недоступно в режиме просмотра"),
  ).toBeVisible();
  await expect(sent.getByText("signed.pdf")).toBeVisible();
  await expect(sent.getByText(/Отправлено/)).toBeVisible();
});

test("Разделы документов сохраняют меню, активную ссылку и возврат", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  for (const [path, section, current, back, home] of [
    [
      "/profile/documents",
      "Личный кабинет",
      "Документы",
      "Редактировать данные",
      "/profile",
    ],
    [
      "/admin/documents",
      "Управление",
      "Запросы документов",
      "Организации",
      "/admin/organizations",
    ],
  ]) {
    await page.goto(home);
    const menu = page.getByRole("navigation", { name: section, exact: true });
    const link = menu.getByRole("link", { name: current });
    await link.press("Enter");
    await expect(page).toHaveURL(path);
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("heading", { level: 1, name: current }),
    ).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1159, 1160, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(link).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
    }
    await menu.getByRole("link", { name: back }).click();
    await expect(page).toHaveURL(home);
  }
});

test("Поиск группы сохраняет выбор, сброс и закрытие возвращают фокус", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  await page.route("**" + root + "/admin/groups", (route) =>
    route.fulfill({
      json: Array.from({ length: 30 }, (_, i) => "Группа " + (i + 1)),
    }),
  );
  await page.goto("/admin/documents");
  const trigger = page.getByRole("button", { name: "Создать запрос" });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog");
  const search = dialog.getByRole("searchbox", { name: "Найти группу" });
  await search.fill("группа 29");
  await dialog.getByText("Группа 29", { exact: true }).click();
  await search.fill("неизвестная");
  await expect(dialog.getByText("Группы не найдены")).toBeVisible();
  await expect(dialog.getByText(/Выбрано: 1/)).toBeVisible();
  await dialog.getByRole("button", { name: "Сбросить поиск" }).click();
  await expect(search).toBeFocused();
  await expect(
    dialog.getByRole("checkbox", { name: "Группа 29" }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await page.getByRole("alertdialog").getByText("Не сохранять").click();
  await expect(trigger).toBeFocused();
});

test("Загрузка, пустой список и длинный запрос без переполнения", async ({
  page,
}) => {
  await mockSession(page, 1);
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**" + root + "/mine?*", async (route) => {
    await waiting;
    await route.fulfill({ json: { items: [], total: 0 } });
  });
  await page.goto("/profile/documents");
  await expect(page.getByText("Загрузка документов…")).toBeVisible();
  release();
  await expect(
    page.getByText("Вам пока не назначили запросы документов"),
  ).toBeVisible();
  const title = "З".repeat(160);
  await page.route("**" + root + "/mine?*", (route) =>
    route.fulfill({
      json: {
        items: [
          { id: 7, title, description: "Д".repeat(4000), submitted_at: null },
        ],
        total: 1,
      },
    }),
  );
  await page.reload();
  await expect(page.getByText(title)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
  await page
    .locator("input[type=file]")
    .setInputFiles({ ...pdf, buffer: Buffer.alloc(0) });
  await expect(
    page.getByRole("alert").filter({ hasText: "Выберите непустой PDF" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Отправить ответ" }),
  ).toBeDisabled();
});

test("Касания открывают форму и переключают группу по подписи", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, "Сенсорный экран");
  await page.goto("/api/documents-qa");
  await page.goto("/admin/documents");
  await page.getByRole("button", { name: "Создать запрос" }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("РИ-32", { exact: true }).tap();
  await expect(dialog.getByRole("checkbox", { name: "РИ-32" })).toBeChecked();
  await dialog.getByRole("button", { name: "Закрыть" }).tap();
  await page.getByRole("alertdialog").getByText("Не сохранять").tap();
  await expect(dialog).toHaveCount(0);
});

test("Повторный Escape и отказ возвращают фокус на создание", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  await page.goto("/admin/documents");
  const create = page.getByRole("button", { name: "Создать запрос" });
  // Некоторые браузеры не фокусируют кнопку при нажатии мышью.
  await create.evaluate((button) =>
    button.addEventListener("mousedown", (event) => event.preventDefault(), {
      once: true,
    }),
  );
  await create.click();
  const dialog = page.getByRole("dialog");
  for (const group of ["РИ-32", "РИ-33, вечерняя"])
    await dialog.getByText(group, { exact: true }).click();
  const warning = page.getByRole("alertdialog");
  await page.keyboard.press("Escape");
  await expect(warning).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(warning).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(warning).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(warning.getByText("Не сохранять")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(create).toBeFocused({ timeout: 3000 });
});

test("Виден отказ публикации для группы без ручной прокрутки", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  await page.goto("/admin/documents");
  await page.getByText("Создать запрос").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Название запроса").fill("Анкета");
  await dialog.getByPlaceholder(/Что нужно сделать/).fill("Заполните");
  await dialog.getByText("РИ-32", { exact: true }).click();
  await dialog.locator("input[type=file]").setInputFiles(pdf);
  let posts = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**" + root + "/admin", async (route) => {
    posts++;
    await pending;
    await route.continue();
  });
  await dialog.getByText("Опубликовать").focus();
  await dialog.getByText("Опубликовать").click();
  await expect(dialog.getByText("Публикация…")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Закрыть" })).toBeDisabled();
  await dialog
    .locator("form")
    .evaluate((form) => (form as HTMLFormElement).requestSubmit());
  release();
  await expect(
    dialog.getByText("Действие недоступно в режиме просмотра"),
  ).toBeInViewport({ ratio: 1, timeout: 3000 });
  await expect(dialog.getByRole("checkbox", { name: "РИ-32" })).toBeChecked();
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.keyboard.press("Escape");
    const warning = page.getByRole("alertdialog");
    await expect(warning).toBeVisible();
    await expect(
      warning.getByRole("button", { name: "Сохранить", exact: true }),
    ).toHaveCount(0);
    await warning.getByText("Отмена").click();
    expect(posts).toBe(1);
    await expect(dialog.locator(":focus")).toHaveCount(1, { timeout: 2000 });
  }
});

test("После 422 и сокращения справочника можно выбрать группу заново", async ({
  page,
}) => {
  await page.goto("/api/documents-qa");
  let count = 6;
  await page.route("**" + root + "/admin/groups", (r) =>
    r.fulfill({
      json: Array.from({ length: count }, (_, i) => "Группа " + (i + 1)),
    }),
  );
  await page.goto("/admin/documents");
  await page.getByText("Создать запрос").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Название запроса").fill("Анкета");
  await dialog.getByPlaceholder(/Что нужно сделать/).fill("Заполните");
  await dialog.getByRole("searchbox").fill("6");
  await dialog.getByText("Группа 6", { exact: true }).click();
  await dialog.locator("input[type=file]").setInputFiles(pdf);
  count = 5;
  await page.route("**" + root + "/admin", (r) =>
    r.fulfill({ status: 422, json: { detail: "Группа удалена" } }),
  );
  await dialog.getByText("Опубликовать").click();
  await dialog.getByText("Выбрать заново").click();
  await expect(dialog.getByRole("searchbox")).toHaveCount(0);
  await expect(dialog.getByRole("checkbox")).toHaveCount(5);
  await expect(dialog.getByRole("checkbox").first()).toBeFocused();
  await expect(dialog.getByText("Группа удалена")).toHaveCount(0);
  await dialog.getByText("Группа 1", { exact: true }).click();
  await expect(dialog.getByText("Опубликовать")).toBeEnabled();
});

test("Преподавателю недоступны административные запросы", async ({ page }) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/admin/documents");
  await expect(page).toHaveURL(/\/profile$/);
});

test("Офлайн публикация не ставится в очередь и форма остаётся доступной", async ({
  page,
  context,
}) => {
  await page.goto("/api/documents-qa");
  await page.goto("/admin/documents");
  await page.getByText("Создать запрос").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Название запроса").fill("Анкета");
  await dialog.getByPlaceholder(/Что нужно сделать/).fill("Заполните");
  await dialog
    .locator("label")
    .filter({ hasText: "Все пользователи" })
    .click({ position: { x: 5, y: 2 } });
  await expect(
    dialog.getByRole("radio", { name: "Все пользователи" }),
  ).toBeChecked();
  await dialog.locator("input[type=file]").setInputFiles(pdf);
  let posts = 0;
  await page.route("**" + root + "/admin", (route) => {
    posts++;
    return route.continue();
  });
  await context.setOffline(true);
  await dialog.getByText("Опубликовать").click();
  await expect(dialog.getByText(/Нет подключения/)).toBeFocused({
    timeout: 3000,
  });
  await expect(dialog.getByRole("button", { name: "Закрыть" })).toBeEnabled();
  await context.setOffline(false);
  await page.keyboard.press("Escape");
  await page.getByRole("alertdialog").getByText("Отмена").click();
  await expect(dialog.getByPlaceholder("Название запроса")).toHaveValue(
    "Анкета",
  );
  expect(posts).toBe(0);
});
