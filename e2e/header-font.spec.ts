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
      ["/catalog/courses/919/settings/theme", "Оформление курса"],
    ]) {
      await test.step(name, async () => {
        await page.goto(path);
        await expect(
          page.getByRole("button", { name: "Разделы курса, Настройки курса" }),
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
          expect(box.y + box.height).toBeLessThanOrEqual(
            standard === 16 ? 61 : 73,
          );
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
        await expect(page.getByText("Действующий тариф Pro")).toBeVisible();
        await expect(profile).toBeVisible();
      });
    }
  });
}

test("Счётчик 99+ не перекрывает правый край меню", async ({
  page,
  context,
  browserName,
  hasTouch,
}) => {
  test.skip(
    browserName !== "chromium" || !hasTouch,
    "Нужны Chromium и касания",
  );
  const cdp = await context.newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
  await page.route("**/api/notifications/unread-count", (route) =>
    route.fulfill({ json: { unread: 123 } }),
  );
  await page.goto("/api/theme-demo");
  await page.goto("/catalog/courses/919/settings/about");
  const header = page.getByRole("banner");
  const menu = header.getByLabel("Меню", { exact: true });
  const bell = header.getByRole("link", { name: /Уведомления.*123/ });
  const count = bell.getByText("99+");
  await expect(count).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 640 });
    const target = (await bell.boundingBox())!;
    const badge = (await count.boundingBox())!;
    expect(badge.x).toBeGreaterThanOrEqual(target.x);
    expect(badge.x + badge.width).toBeLessThanOrEqual(target.x + target.width);
    const box = (await menu.boundingBox())!;
    await page.touchscreen.tap(
      box.x + box.width - 2,
      badge.y + badge.height / 2,
    );
    await expect(header.getByRole("navigation")).toBeVisible();
    await menu.tap();
    await expect(header.getByRole("navigation")).toBeHidden();
  }
});

test("Администратор видит все ссылки при увеличении корневого шрифта", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/api/organizations-qa");
  const header = page.getByRole("banner");
  const menu = header.getByLabel("Меню", { exact: true });
  const nav = header.getByRole("navigation", { name: "Основное меню" });
  const admin = nav.getByRole("link", { name: "Управление" });
  await expect(admin).toBeVisible();
  await admin.focus();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  await expect(page.locator("html")).toHaveCSS("font-size", "32px");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("link")).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  for (const link of await header.getByRole("link").all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
    expect(
      await link.evaluate(
        (el) =>
          el.clientWidth >= el.scrollWidth &&
          el.clientHeight >= el.scrollHeight,
      ),
    ).toBe(true);
  }
  if (process.env.SHELL_EVIDENCE)
    await page.screenshot({
      path: "evidence/round2/foundation/header-font/admin-1440-32.png",
    });
  await admin.focus();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "16px";
  });
  await expect(menu).toBeHidden();
  await expect(admin).toBeFocused();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  await expect(menu).toBeFocused();
  await expect(nav).toBeHidden();
});
