import { expect, test } from "./fixtures";

test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  },
});

test("На 1160 px при шрифте 16 px ссылки остаются в строке", async ({
  page,
  hasTouch,
  browserName,
}) => {
  test.skip(hasTouch || browserName !== "chromium", "Настольный Chromium");
  for (const path of ["/api/organizations-qa", "/api/theme-demo"]) {
    await page.setViewportSize({ width: 1159, height: 900 });
    await page.goto(path);
    await page.addStyleTag({ content: "html { overflow-y: scroll; }" });
    await page.evaluate(() => document.fonts.ready);
    const header = page.getByRole("banner");
    await expect(header.getByLabel("Мой профиль")).toBeVisible();
    const toggle = header.getByLabel("Меню", { exact: true });
    await expect(toggle).toBeVisible();
    await page.setViewportSize({ width: 1160, height: 900 });
    expect(
      await page.evaluate(
        () => innerWidth - document.documentElement.clientWidth,
      ),
    ).toBeGreaterThan(0);
    await expect(toggle).toBeHidden();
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
  }
});
