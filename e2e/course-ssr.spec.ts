import { expect, mockSession, test } from "./fixtures";
import type { Page } from "@playwright/test";

async function checkCard(page: Page) {
  const main = page.getByRole("main");
  await expect(
    main.getByText("Алгебра и начала математического анализа", { exact: true }),
  ).toBeVisible();
  await expect(main.getByText("Учебный курс", { exact: true })).toBeVisible();
}

for (const role of [1, 2]) {
  const token = role === 1 ? "access_token-test" : "documents-teacher";
  test.describe(`Карточка курса без JS, роль ${role}`, () => {
    test.use({ javaScriptEnabled: false });
    test("Название и описание видны в серверном ответе", async ({ page }) => {
      await mockSession(page, role, token);
      const response = await page.goto("/catalog/courses/42");
      expect(response?.status()).toBe(200);
      await checkCard(page);
      // The student has access to 919. This teacher manages only course 42.
      const restricted = await page.goto("/catalog/courses/919");
      if (role === 1) {
        expect(restricted?.status()).toBe(200);
        const main = page.getByRole("main");
        await expect(
          main.getByText("Основы композиции", { exact: true }),
        ).toBeVisible();
        await expect(
          main.getByText("Работа с формой и цветом", { exact: true }),
        ).toBeVisible();
      } else {
        expect(restricted?.status()).toBe(404);
        expect(await restricted?.text()).not.toMatch(
          /Основы композиции|Работа с формой|Access denied|managementRole/,
        );
      }
      const missing = await page.goto("/catalog/courses/99999999");
      expect(missing?.status()).toBe(404);
      expect(await missing?.text()).not.toMatch(
        /Алгебра и начала|Учебный курс|Access denied|No fixture/,
      );
    });
  });

  test(`Карточка до и после загрузки JS, роль ${role}`, async ({ page }) => {
    await mockSession(page, role, token);
    let blocked = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/*.js*", async (route) => {
      blocked++;
      await gate;
      await route.continue();
    });
    try {
      const response = await page.goto("/catalog/courses/42", {
        waitUntil: "commit",
      });
      expect(response?.status()).toBe(200);
      await checkCard(page);
      await expect.poll(() => blocked).toBeGreaterThan(0);
    } finally {
      release();
    }
    await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
    await checkCard(page);
    await expect(
      page.getByRole("button", { name: "Добавить модуль" }),
    ).toHaveCount(role === 2 ? 1 : 0);
  });
}
