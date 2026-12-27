// Chromium text preferences affect rem units even when page zoom is 100%.
import { chromium, expect } from "@playwright/test";
import path from "node:path";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    for (const standard of [16, 32]) {
      const page = await browser.newPage({
        baseURL: "http://127.0.0.1:" + port,
        viewport: { width: 320, height: 640 },
        isMobile: true,
        hasTouch: true,
      });
      const session = await page.context().newCDPSession(page);
      await session.send("Page.setFontSizes", { fontSizes: { standard } });
      await page.goto("/api/theme-demo");
      const primary = page.getByRole("textbox", {
        name: "Основной",
        exact: true,
      });
      await expect(primary).toHaveValue("#1D4ED8");
      await expect(primary).toHaveCSS("font-size", standard + "px");
      await page.getByText("Выберите версию").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const shot = async (stage, fullPage = false) => {
        if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(
            import.meta.dirname,
            [port, "text" + standard, stage].join("-") + ".png",
          ),
          animations: "disabled",
          fullPage,
        });
      };
      async function header(section) {
        const boxes = [];
        for (const selector of [
          'a[href="/catalog/all"]',
          "summary",
          'a[href="/notifications"]',
          'a[aria-label="Мой профиль"]',
        ]) {
          const button = page.locator("header " + selector).first();
          await expect(button).toBeInViewport({ ratio: 1 });
          const rect = await button.boundingBox();
          expect(rect.width).toBeGreaterThanOrEqual(44);
          expect(rect.height).toBeGreaterThanOrEqual(44);
          expect(rect.y + rect.height).toBeLessThanOrEqual(73);
          expect(rect.x).toBeGreaterThanOrEqual(boxes.at(-1)?.[1] ?? 0);
          boxes.push([rect.x, rect.x + rect.width]);
        }
        expect(boxes.at(-1)[1]).toBeLessThanOrEqual(320);
        console.log(
          port,
          standard,
          section,
          "logo/menu/bell/profile",
          JSON.stringify(boxes),
        );
      }
      const center = (locator) =>
        locator.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const save = page.getByRole("button", { name: "Сохранить оформление" });
      const reset = page.getByRole("button", { name: "Сбросить тему" });
      const values = await page
        .locator("main input[type=text]")
        .evaluateAll((inputs) =>
          inputs.map((el) => [el.value, el.clientWidth, el.scrollWidth]),
        );
      expect(values).toHaveLength(3);
      for (const [, width, content] of values)
        expect(width).toBeGreaterThanOrEqual(content - 1);
      const dimensions = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.body.scrollWidth,
      ]);
      expect(dimensions).toEqual([320, 320]);
      console.log(
        port,
        standard,
        "fields",
        JSON.stringify({ dimensions, values }),
      );
      await header("theme");
      await shot("form", true);
      if (standard === 32) {
        await shot("first");
        await center(primary);
        await shot("fields");
        await primary.fill("#777777");
        await expect(primary).toHaveAccessibleDescription(/4,47/);
        await shot("contrast");
        await primary.fill("#124578");
        await expect(save).toBeEnabled();
        await center(save);
        await shot("actions");
        await reset.click();
        await page.getByRole("dialog").waitFor();
        await shot("reset");
        await page.keyboard.press("Escape");
        await page
          .getByRole("button", { name: "Разделы курса, Настройки курса" })
          .tap();
        await page.getByRole("link", { name: "О курсе", exact: true }).tap();
        await page.getByRole("alertdialog").waitFor();
        await shot("leave");
        await page.keyboard.press("Escape");
        await page.getByText("Выберите версию").tap();
        await page.getByRole("option", { name: /Весенний курс/ }).tap();
        await page.getByRole("button", { name: "Проверить черновик" }).tap();
        await expect(page.getByText(/редакция 3/)).toBeVisible();
        await shot("history");
      }
      if (standard === 32) {
        await page
          .getByRole("textbox", { name: "Основной", exact: true })
          .fill("#1D4ED8");
      }
      for (const [section, route, heading] of [
        ["about", "/catalog/courses/919/settings/about", "Настройки"],
        ["versions", "/catalog/versions/919", "Версии курса"],
      ]) {
        await page.goto(route);
        await page
          .getByRole("heading", { name: heading, exact: true })
          .waitFor();
        await page.evaluate(() => document.fonts.ready);
        await header(section);
        if (standard === 32) await shot(section);
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
