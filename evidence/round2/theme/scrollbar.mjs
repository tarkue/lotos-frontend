import { chromium, expect } from "@playwright/test";
import path from "node:path";

const browser = await chromium.launch({
  ignoreDefaultArgs: ["--hide-scrollbars"],
  args: ["--disable-features=OverlayScrollbar"],
});
try {
  for (const port of process.argv.slice(2)) {
    for (const [role, count] of [["teacher", 5], ["admin", 6]]) {
      const page = await browser.newPage({
        baseURL: "http://127.0.0.1:" + port,
        viewport: { width: 1159, height: 900 },
      });
      await page.goto("/api/theme-demo?role=" + role);
      await page.addStyleTag({ content: "html { overflow-y: scroll; }" });
      await page.getByText("Выберите версию").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const header = page.getByRole("banner");
      const menu = header.getByLabel("Меню", { exact: true });
      const links = header.getByRole("navigation").getByRole("link");
      for (const width of [1159, 1160]) {
        await page.setViewportSize({ width, height: 900 });
        const metrics = await page.evaluate(() => ({
          gutter: innerWidth - document.documentElement.clientWidth,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }));
        expect(metrics.gutter).toBe(15);
        expect(metrics.overflow).toBe(0);
        await expect(menu).toBeVisible({ visible: width === 1159 });
        await expect(links).toHaveCount(width === 1159 ? 0 : count);
        for (const link of await links.all()) {
          await expect(link).toBeInViewport({ ratio: 1 });
          expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        }
        console.log(port, role, width, metrics, await links.count(), "links");
        await page.screenshot({
          path: path.join(import.meta.dirname, [port, "scrollbar", role, width].join("-") + ".png"),
          animations: "disabled",
        });
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
