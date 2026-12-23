import { test, expect, mockSession } from "./fixtures";

for (const session of ["files-demo", "documents-teacher"] as const) {
  test(
    "Назад возвращает фокус на курс в отфильтрованном каталоге, " + session,
    async ({ page }) => {
      if (session === "files-demo") {
        await page.goto("/api/files-demo");
      } else {
        // This session can read course 41 even without the separate files demo fixture.
        await mockSession(page, 2, session);
        await page.goto("/catalog/all?q=files-demo");
      }
      const catalog = /\/catalog\/all\?q=files-demo$/;
      await expect(page).toHaveURL(catalog);
      const create = page
        .getByRole("button", { name: "Создать", exact: true })
        .first();
      const card = page.locator('li a[href="/catalog/courses/41"]');
      await create.focus();
      await page.keyboard.press("Tab");
      await expect(card).toBeFocused();
      await page.keyboard.press("Enter");
      for (let visit = 0; visit < 2; visit++) {
        if (visit) await page.goForward();
        await expect(page).toHaveURL(/\/catalog\/courses\/41$/, {
          timeout: 40000,
        });
        await expect(card).toBeHidden();
        if (session === "documents-teacher") {
          await expect(
            page.getByRole("heading", { name: "О курсе" }),
          ).toBeVisible();
        }
        await page.goBack();
        await expect(page).toHaveURL(catalog);
        await expect(card).toBeVisible();
        await expect(card).toBeFocused({ timeout: 3000 });
      }
      await page.keyboard.press("Shift+Tab");
      await expect(create).toBeFocused();
      await page.reload();
      await expect(create).toBeVisible();
      await expect(card).not.toBeFocused();
    },
  );
}
