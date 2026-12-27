// A real Next page with the unread counter response isolated from the demo.
import { chromium, expect } from "@playwright/test";
import path from "node:path";
const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    const page = await browser.newPage({
      baseURL: "http://127.0.0.1:" + port,
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
    });
    const session = await page.context().newCDPSession(page);
    await session.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
    await page.route("**/api/notifications/unread-count", (route) =>
      route.fulfill({ json: { unread: 123 } }),
    );
    const header = page.getByRole("banner");
    const menu = header.getByLabel("Меню", { exact: true });
    const navigation = header.getByRole("navigation", {
      name: "Основное меню",
    });
    const bell = header.getByRole("link", { name: /Уведомления.*123/ });
    const profile = header.getByRole("link", { name: "Мой профиль" });
    const count = bell.getByText("99+");
    for (const [section, route] of [
      ["theme", "/api/theme-demo"],
      ["about", "/catalog/courses/919/settings/about"],
      ["versions", "/catalog/versions/919"],
    ]) {
      await page.goto(route);
      await expect(count).toBeVisible({ timeout: 15000 });
      await expect(page.locator("html")).toHaveCSS("font-size", "32px");
      await page.evaluate(() => document.fonts.ready);
      for (const width of [320, 768]) {
        await page.setViewportSize({ width, height: 640 });
        const area = await menu.boundingBox();
        const target = await bell.boundingBox();
        const badge = await count.boundingBox();
        const user = await profile.boundingBox();
        expect(area.x + area.width).toBeLessThanOrEqual(target.x);
        expect(badge.x).toBeGreaterThanOrEqual(target.x);
        expect(badge.x + badge.width).toBeLessThanOrEqual(
          target.x + target.width,
        );
        expect(badge.y).toBeGreaterThanOrEqual(target.y);
        expect(badge.y + badge.height).toBeLessThanOrEqual(
          target.y + target.height,
        );
        expect(target.x + target.width).toBeLessThanOrEqual(user.x);
        expect(user.x + user.width).toBeLessThanOrEqual(width);
        await page.screenshot({
          path: path.join(
            import.meta.dirname,
            [port, "badge", section, width].join("-") + ".png",
          ),
          animations: "disabled",
        });
        const start = page.url();
        await page.touchscreen.tap(
          area.x + area.width - 2,
          badge.y + badge.height / 2,
        );
        await expect(navigation).toBeVisible();
        await expect(page).toHaveURL(start);
        await menu.tap();
        await expect(navigation).toBeHidden();
        console.log(
          port,
          section,
          width,
          JSON.stringify({ menu: area, bell: target, badge, profile: user }),
          "edge tap OK",
        );
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
