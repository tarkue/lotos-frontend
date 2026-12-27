import { chromium, expect } from "@playwright/test";
import path from "node:path";

const states = {
  standard: "Основы композиции",
  dark: "Теория цвета",
  narrow: "Теория цвета",
  published: "Обзор",
  editor: "Выберите версию",
  "editor-dark": "Теория цвета",
  denied: "Недостаточно прав",
  loading: "Загружаем оформление",
  "empty-history": "Пока нет",
  "invalid-logo": "исправное изображение",
  "unavailable-logo": "Логотип недоступен",
  "contrast-error": "Контраст с фоном 4,47",
  reset: "Сбросить тему?",
  restore: "Восстановить в черновик",
  "choose-version": "Весенний курс",
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [id, text] of Object.entries(states)) {
    for (const size of ["choose-version", "reset"].includes(id) ? [16, 32] : [16]) {
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: size } });
      await page.goto(
        "http://127.0.0.1:6519/iframe.html?id=паттерны-оформление-курса--" +
          id +
          "&viewMode=story",
      );
      const root = page.locator("#storybook-root");
      await expect(root.getByText(text).last()).toBeVisible({ timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBe(320);
      if (id === "published") {
        await expect(page.getByAltText("Логотип курса")).toHaveJSProperty(
          "complete",
          true,
        );
        expect(
          await page
            .getByAltText("Логотип курса")
            .evaluate((el) => el.naturalWidth),
        ).toBeGreaterThan(0);
      }
      if (id === "reset") {
        const dialog = page.getByRole("dialog", { name: "Сбросить тему?" });
        const warning = dialog.getByText(/Ученики сразу увидят/);
        await expect(warning).toHaveCSS("font-size", size + "px");
        await expect(warning).toHaveCSS("line-height", size * 1.5 + "px");
        await expect(dialog.getByRole("heading")).toHaveCSS(
          "font-size", (size * 18) / 16 + "px",
        );
        expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
        for (const state of ["start", "end"]) {
          if (state === "end") {
            await page.keyboard.press("End");
            await expect(
              dialog.getByRole("button", { name: "Сбросить", exact: true }),
            ).toBeInViewport({ ratio: 1 });
          }
          await page.screenshot({
            path: path.join(import.meta.dirname, "story-reset-" + size + "-" + state + ".png"),
            animations: "disabled",
          });
        }
      }
      if (id === "choose-version") {
        const options = page.getByRole("option");
        await expect(options).toHaveCount(2);
        const header = await page.getByRole("banner").boundingBox();
        for (const row of await options.all()) {
          await expect(row).toBeInViewport({ ratio: 1 });
          expect((await row.boundingBox()).y).toBeGreaterThanOrEqual(
            header.y + header.height,
          );
        }
        await page.screenshot({
          path: path.join(
            import.meta.dirname,
            "story-publications-" + size + ".png",
          ),
          animations: "disabled",
        });
      }
      expect(errors).toEqual([]);
      console.log(id, "font", size, "width", width, "OK");
    }
  }
} finally {
  await browser.close();
}
