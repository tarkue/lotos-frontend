import { expect, test, type Locator } from "@playwright/test";

async function expectReadable(button: Locator, focused = true) {
  if (focused) await expect(button).toBeFocused();
  await expect(button).toBeInViewport({ ratio: 1 });
  expect(
    await button.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = el.getBoundingClientRect();
      return [...range.getClientRects()].every(
        (r) =>
          r.left >= box.left - 1 &&
          r.right <= box.right + 1 &&
          r.top >= box.top - 1 &&
          r.bottom <= box.bottom + 1,
      );
    }),
  ).toBe(true);
}

for (const standard of [16, 32]) {
  for (const docs of [false, true]) {
    test(`Отказ от изменений, ${docs ? "документы" : "курс"}, шрифт ${standard}`, async ({
      page,
    }) => {
      const session = await page.context().newCDPSession(page);
      await session.send("Page.setFontSizes", { fontSizes: { standard } });
      const posts: string[] = [];
      const endpoint = docs
        ? "/api/document-requests/admin"
        : "/api/teacher/courses";
      page.on("request", (r) => {
        if (r.method() === "POST" && r.url().endsWith(endpoint))
          posts.push(r.postDataJSON().title);
      });
      await page.goto(docs ? "/api/documents-qa" : "/api/files-demo");
      if (docs) await page.goto("/admin/documents");
      const trigger = page
        .getByRole("button", {
          name: docs ? "Создать запрос" : "Создать",
          exact: true,
        })
        .first();
      await trigger.scrollIntoViewIfNeeded();
      await expectReadable(trigger, false);
      await trigger.evaluate((button) =>
        button.addEventListener("mousedown", (e) => e.preventDefault(), {
          once: true,
        }),
      );
      await trigger.click();
      const form = page.getByRole("dialog");
      const field = docs
        ? form.getByPlaceholder("Название запроса")
        : form.locator("#title");
      await field.fill("Черновик");
      await page.keyboard.press("Escape");
      const confirmation = page.getByRole("alertdialog");
      const action = (name: string) =>
        confirmation.getByRole("button", { name, exact: true });
      await expectReadable(action("Отмена"));
      await page.evaluate(() => document.fonts.ready);
      expect(
        await confirmation.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await page.keyboard.press("Tab");
      await expectReadable(action("Не сохранять"));
      if (!docs) {
        await page.keyboard.press("Tab");
        await expectReadable(action("Сохранить"));
      }
      await page.keyboard.press("Tab");
      await expectReadable(action("Отмена"));
      await page.keyboard.press("Escape");
      await expect(field).toBeFocused();
      await expect(field).toHaveValue("Черновик");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(form).toBeHidden();
      await expect(trigger).toBeFocused();
      await trigger.click();
      await expect(field).toHaveValue("");
      expect(posts).toEqual([]);
      if (docs) return;
      await field.fill("Проверка сохранения");
      await field.press("Escape");
      await page.keyboard.press("Shift+Tab");
      await expectReadable(action("Сохранить"));
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/catalog\/courses\/\d+$/, {
        timeout: 45000,
      });
      expect(posts).toEqual(["Проверка сохранения"]);
      await page.goto(page.url() + "/settings/about");
      await expect(page.getByPlaceholder("Название курса")).toHaveValue(
        "Проверка сохранения",
      );
    });
  }
}
