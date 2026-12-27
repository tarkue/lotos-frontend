// Measure the menu while the teacher can still change the decision.
import { chromium, expect } from "@playwright/test";
import path from "node:path";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    for (const touch of [false, true]) {
      const page = await browser.newPage({
        baseURL: "http://127.0.0.1:" + port,
        viewport: { width: 320, height: 640 },
        isMobile: touch,
        hasTouch: touch,
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
      await page.goto("/api/theme-demo");
      const field = page.getByText("Выберите версию");
      const combo = page.getByRole("combobox", { name: "Версия курса" });
      const list = page.getByRole("listbox");
      const options = page.getByRole("option");
      await field.waitFor();
      await page.evaluate(() => document.fonts.ready);
      if (touch) {
        await field.evaluate((node) => node.scrollIntoView({ block: "center" }));
        await field.tap();
      } else {
        for (let tab = 0; tab < 30; tab++) {
          await page.keyboard.press("Tab");
          if (await combo.evaluate((node) => node.matches(":focus"))) break;
        }
        await expect(combo).toBeFocused();
        await page.keyboard.press("ArrowDown");
      }
      for (const step of touch ? ["touch"] : ["first", "next", "prev"]) {
        if (step === "next") await page.keyboard.press("ArrowDown");
        if (step === "prev") await page.keyboard.press("ArrowUp");
        await expect(options).toHaveCount(2);
        await expect(options.last()).toBeInViewport({ ratio: 1 });
        await page.screenshot({
          path: path.join(import.meta.dirname, port + "-choose-" + step + ".png"),
          animations: "disabled",
        });
        const header = await page.getByRole("banner").boundingBox();
        const items = await options.evaluateAll((nodes) =>
          nodes.map((node) => {
            const { top, bottom } = node.getBoundingClientRect();
            return { id: node.id, label: node.textContent, top, bottom };
          }),
        );
        const menu = await list.boundingBox();
        const active = await combo.getAttribute("aria-activedescendant");
        const announcement = await page.locator("#aria-focused").textContent();
        console.log(
          port, step, JSON.stringify({ header, menu, items, active, announcement }),
        );
        if (!touch) {
          const focused = items[step === "next" ? 1 : 0];
          // react-select announces the option in a live region on macOS.
          if (active) expect(active).toBe(focused.id);
          else expect(announcement).toBe(focused.label);
        }
        for (const item of items) {
          expect(item.top).toBeGreaterThanOrEqual(Math.max(menu.y, header.height));
          expect(item.bottom).toBeLessThanOrEqual(Math.min(menu.y + menu.height, 640));
        }
      }
      if (touch) await options.last().tap();
      else await page.keyboard.press("Enter");
      await expect(
        page.getByText(touch ? "Первая публикация" : "Весенний курс", {
          exact: true,
        }),
      ).toBeVisible();
      await page.close();
    }
  }
} finally {
  await browser.close();
}
