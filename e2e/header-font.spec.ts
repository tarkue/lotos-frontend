import { expect, test } from "./fixtures";

for (const standard of [16, 32]) {
  test(`Шапка 320 px при шрифте ${standard} px — меню, уведомления и профиль`, async ({
    page,
    context,
    browserName,
    hasTouch,
  }) => {
    test.skip(
      browserName !== "chromium" || !hasTouch,
      "Нужны Chromium и касания",
    );
    await page.setViewportSize({ width: 320, height: 640 });
    const cdp = await context.newCDPSession(page);
    await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
    await page.goto("/api/theme-demo");
    const header = page.getByRole("banner");
    const logo = header.getByRole("link", { name: "Лотос" });
    const menu = header.getByLabel("Меню", { exact: true });
    const nav = header.getByRole("navigation", { name: "Основное меню" });
    const bell = header.getByRole("link", { name: /^Уведомления/ });
    const profile = header.getByRole("link", { name: "Мой профиль" });

    for (const [path, name] of [
      ["/catalog/courses/919/settings/about", "Настройки"],
      ["/catalog/versions/919", "Версии курса"],
    ]) {
      await test.step(name, async () => {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { name, exact: true }),
        ).toBeVisible();
        await expect(profile).toBeVisible();
        await expect(page.locator("html")).toHaveCSS(
          "font-size",
          standard + "px",
        );
        let right = 0;
        for (const control of [logo, menu, bell, profile]) {
          await expect(control).toBeInViewport({ ratio: 1 });
          const box = (await control.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(right);
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.y + box.height).toBeLessThanOrEqual(73);
          right = box.x + box.width;
          expect(right).toBeLessThanOrEqual(320);
        }
        await logo.focus();
        await page.keyboard.press("Tab");
        await expect(menu).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(nav).toBeVisible();
        await page.keyboard.press("Tab");
        await expect(nav.getByRole("link").first()).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(bell).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(profile).toBeFocused();

        await menu.tap();
        await expect(nav).toBeVisible();
        for (const link of await nav.getByRole("link").all()) {
          expect(
            await link.evaluate(
              (el) =>
                el.scrollWidth <= el.clientWidth &&
                el.scrollHeight <= el.clientHeight,
            ),
          ).toBe(true);
        }
        await menu.tap();
        await expect(nav).toBeHidden();
        await bell.tap();
        await expect(page).toHaveURL(/\/notifications$/);
        await page.goBack();
        await expect(page).toHaveURL(new RegExp(path + "$"));
        await profile.tap();
        await expect(page).toHaveURL(/\/profile$/);
      });
    }
  });
}
