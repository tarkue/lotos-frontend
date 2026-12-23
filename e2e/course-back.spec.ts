import { test, expect } from "./fixtures";

test("Назад возвращает фокус на открытый курс в отфильтрованном каталоге", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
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
  await expect(page).toHaveURL(/\/catalog\/courses\/41$/, { timeout: 40000 });
  await expect(card).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(catalog);
  await expect(card).toBeVisible();
  await expect(card).toBeFocused({ timeout: 3000 });
  await page.keyboard.press("Shift+Tab");
  await expect(create).toBeFocused();
});
