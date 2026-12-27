import { expect, test } from "@playwright/test";

for (const standard of [16, 32]) {
  test(`Запросы документов без горизонтальной прокрутки, шрифт ${standard}`, async ({
    page,
  }) => {
    const session = await page.context().newCDPSession(page);
    await session.send("Page.setFontSizes", { fontSizes: { standard } });
    await page.goto("/api/documents-qa");
    // Exercise both pagers, including the last-page shortcut.
    await page.route("**/api/document-requests/admin**", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: { ...(await response.json()), total: 300 },
      });
    });
    await page.goto("/admin/documents");
    const main = page.getByRole("main");
    const toggle = main.getByRole("button", { name: "Показать получателей" });
    await expect(toggle).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    async function checkWidth() {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(page.viewportSize()!.width);
      for (const heading of await main.getByRole("heading").all()) {
        expect(
          await heading.evaluate((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const box = el.getBoundingClientRect();
            return [...range.getClientRects()].every(
              (r) =>
                r.left >= box.left - 1 &&
                r.right <= box.right + 1 &&
                r.bottom <= box.bottom + 1,
            );
          }),
        ).toBe(true);
      }
      for (const button of await main
        .getByRole("button", {
          name: /Создать запрос|Показать получателей|Скрыть получателей|Следующая страница|Предыдущая страница|Страница [0-9]/,
        })
        .all()) {
        expect(
          await button.evaluate(
            (b) =>
              b.scrollWidth <= b.clientWidth &&
              b.scrollHeight <= b.clientHeight,
          ),
        ).toBe(true);
      }
    }
    await checkWidth();
    await toggle.click();
    await expect(
      main.getByRole("heading", { name: /Получатели \(300\)/ }),
    ).toBeVisible();
    await expect(
      main.getByRole("button", { name: "Следующая страница" }),
    ).toHaveCount(2);
    await checkWidth();
    await main.getByRole("button", { name: "Скрыть получателей" }).click();
    await expect(toggle).toBeVisible();
    await checkWidth();
  });
}
