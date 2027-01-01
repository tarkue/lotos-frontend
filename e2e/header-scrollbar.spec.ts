import { expect, mockSession, test } from "./fixtures";

test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  },
});

test.skip(
  ({ hasTouch, browserName }) => hasTouch || browserName !== "chromium",
  "Настольный Chromium",
);

test("На 1160 px при шрифте 16 px ссылки остаются в строке", async ({ page }) => {
  for (const path of ["/api/organizations-qa", "/api/theme-demo"]) {
    await page.setViewportSize({ width: 1159, height: 900 });
    await page.goto(path);
    await page.addStyleTag({ content: "html { overflow-y: scroll; }" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("html")).toHaveCSS("font-size", "16px");
    const header = page.getByRole("banner");
    await expect(header.getByLabel("Мой профиль")).toBeVisible();
    const toggle = header.getByLabel("Меню", { exact: true });
    await expect(toggle).toBeVisible();
    await toggle.press("Enter");
    const catalog = header.getByRole("link", { name: "Каталог курсов" });
    await expect(catalog).toBeVisible();
    await page.setViewportSize({ width: 1160, height: 900 });
    expect(
      await page.evaluate(
        () => innerWidth - document.documentElement.clientWidth,
      ),
    ).toBeGreaterThan(0);
    await expect(toggle).toBeHidden();
    await expect(catalog).toBeFocused();
    const links = header.getByRole("navigation").getByRole("link");
    await expect(links).toHaveCount(path === "/api/organizations-qa" ? 6 : 5);
    for (const link of await links.all()) {
      await expect(link).toBeInViewport({ ratio: 1 });
      expect(
        await link.evaluate((el) => el.clientWidth >= el.scrollWidth),
      ).toBe(true);
    }
    if (process.env.SHELL_EVIDENCE && path === "/api/organizations-qa")
      await page.screenshot({
        path: "evidence/round2/foundation/header-font/admin-1160-scrollbar.png",
      });
    await page.setViewportSize({ width: 1159, height: 900 });
    await expect(toggle).toBeFocused();
    await expect(header.getByRole("navigation")).toBeHidden();
  }
});

test("При шрифте 32 px открытое меню сохраняется на 1160 px до смены режима", async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
  await mockSession(page, 3, "documents-admin");
  await page.setViewportSize({ width: 1159, height: 900 });
  await page.goto("/profile/documents");
  await page.addStyleTag({ content: "html { overflow-y: scroll; }" });
  await expect(page.locator("html")).toHaveCSS("font-size", "32px");
  const header = page.getByRole("banner");
  const toggle = header.getByLabel("Меню", { exact: true });
  const catalog = header.getByRole("link", { name: "Каталог курсов" });
  await expect(header.getByLabel("Мой профиль")).toBeVisible();
  await toggle.press("Enter");
  await page.keyboard.press("Tab");
  await expect(catalog).toBeFocused();

  await page.setViewportSize({ width: 1160, height: 900 });
  expect(
    await page.evaluate(() => innerWidth - document.documentElement.clientWidth),
  ).toBeGreaterThan(0);
  await expect(toggle).toBeVisible();
  await expect(catalog).toBeFocused();
  await expect(catalog).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 2320, height: 900 });
  await expect(toggle).toBeHidden();
  await expect(catalog).toBeFocused();
  await page.setViewportSize({ width: 1160, height: 900 });
  await expect(toggle).toBeFocused();
  await expect(header.getByRole("navigation")).toBeHidden();
});
