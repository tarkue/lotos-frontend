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
  await dialog.getByLabel("РИ-33, вечерняя").check();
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
