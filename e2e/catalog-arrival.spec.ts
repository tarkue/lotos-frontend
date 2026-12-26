import { expect, test } from "./fixtures";

for (const standard of [16, 32]) {
  for (const action of ["Без изменений", "Не сохранять", "Сохранить"]) {
    test(
      "Из меню в начало каталога и обратно — " + action + " " + standard,
      async ({ page, hasTouch }) => {
        test.skip(
          !hasTouch && standard === 32,
          "Увеличенный шрифт проверяем на 320 px",
        );
        if (hasTouch) {
          const cdp = await page.context().newCDPSession(page);
          await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
        }
        await page.goto("/api/theme-demo");
        const field = page.getByLabel("Основной", { exact: true });
        await expect(field).toHaveValue("#1D4ED8");
        if (action !== "Без изменений") await field.fill("#123456");
        await page.evaluate(() => document.fonts.ready);
        await field.evaluate((el, mobile) => {
          if (mobile) el.scrollIntoView({ block: "center" });
          else window.scrollTo(0, 240);
        }, hasTouch);
        const y = () => page.evaluate(() => window.scrollY);
        const origin = await y();
        if (standard === 32) expect(origin).toBeGreaterThan(0);
        const header = page.getByRole("banner");
        if (hasTouch) await header.getByLabel("Меню", { exact: true }).tap();
        await header.getByRole("link", { name: "Каталог курсов" }).click();
        if (action !== "Без изменений")
          await page
            .getByRole("alertdialog")
            .getByRole("button", { name: action, exact: true })
            .click();
        const heading = page.getByRole("heading", { name: "Каталог курсов" });
        const search = page.getByRole("searchbox");
        const create = page.getByRole("button", {
          name: "Создать",
          exact: true,
        });
        async function checkArrival() {
          await expect(page).toHaveURL(/\/catalog\/all$/);
          await expect(heading).toBeInViewport({ ratio: 1 });
          await expect(search).toBeInViewport({ ratio: 1 });
          await expect(create).toBeInViewport({ ratio: 1 });
          expect((await search.boundingBox())!.width).toBeGreaterThan(90);
          expect(
            await create.evaluate((el) => el.scrollWidth <= el.clientWidth),
          ).toBe(true);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(page.viewportSize()!.width);
          await expect.poll(y).toBe(0);
        }
        await checkArrival();
        await page.goBack();
        await expect(field).toHaveValue(
          action === "Сохранить" ? "#123456" : "#1D4ED8",
        );
        await expect.poll(y).toBe(origin);
        await page.goForward();
        await checkArrival();
        await search.fill("theme-demo");
        await search.press("Enter");
        await expect(page).toHaveURL(/\/catalog\/all\?q=theme-demo$/);
        await expect(
          page.getByText("Основы композиции", { exact: true }).first(),
        ).toBeVisible();
        await create.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(create).toBeFocused();
      },
    );
  }
}
