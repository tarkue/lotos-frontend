import { chromium, expect } from "@playwright/test";
import path from "node:path";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    for (const [role, count] of [["teacher", 5], ["admin", 6]]) {
      const page = await browser.newPage({
        baseURL: "http://127.0.0.1:" + port,
        viewport: { width: 1440, height: 900 },
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
      await page.goto("/api/theme-demo?role=" + role);
      await expect(page.getByLabel("Основной", { exact: true })).toHaveValue(
        "#1D4ED8", { timeout: 15000 },
      );
      await page.evaluate(() => document.fonts.ready);
      const header = page.getByRole("banner");
      const menu = header.getByLabel("Меню", { exact: true });
      const nav = header.getByRole("navigation", { name: "Основное меню" });
      await expect(menu).toBeVisible();
      await expect(nav).toBeHidden();
      await menu.press("Enter");
      const links = nav.getByRole("link");
      await expect(links).toHaveCount(count);
      for (const link of await links.all()) {
        await expect(link).toBeInViewport({ ratio: 1 });
        expect(await link.evaluate((el) =>
          el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
        )).toBe(true);
      }
      console.log(port, role, "1440×900, 32px", await links.allTextContents());
      await page.screenshot({
        path: path.join(import.meta.dirname, [port, "desktop-menu", role].join("-") + ".png"),
        animations: "disabled",
      });
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
      await menu.press("Enter");
      await nav.getByRole("link", { name: "Каталог курсов" }).press("Enter");
      await expect(page).toHaveURL(/\/catalog\/all$/, { timeout: 15000 });
      await expect(page.getByRole("searchbox")).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("button", { name: "Создать" })).toBeInViewport({ ratio: 1 });
      await page.screenshot({
        path: path.join(import.meta.dirname, [port, "desktop-catalog", role].join("-") + ".png"),
        animations: "disabled",
      });
      await page.close();
    }
  }
} finally {
  await browser.close();
}
