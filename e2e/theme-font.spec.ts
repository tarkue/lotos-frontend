import { expect, test } from "./fixtures";

const storyPort = process.env.THEME_STORYBOOK_PORT;
const url = storyPort
  ? `http://127.0.0.1:${storyPort}/iframe.html?id=паттерны-оформление-курса--choose-version&viewMode=story`
  : "/api/theme-demo";

for (const manual of [false, true]) {
  test(
    "Поздний шрифт — " +
      (manual ? "прокрутка сохраняется" : "последняя публикация доступна"),
    async ({ page, hasTouch }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
      await page.setViewportSize({ width: 320, height: 640 });
      const gate = Promise.withResolvers<void>();
      let requests = 0;
      await page.route(/\.woff2?(?:\?|$)/, async (route) => {
        requests++;
        await gate.promise;
        await route.continue();
      });

      const last = page.getByRole("option", { name: /Первая публикация/ });
      let top = 0;
      try {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        if (!storyPort) {
          const field = page.getByText("Выберите версию");
          if (hasTouch) {
            await field.evaluate((el) =>
              el.scrollIntoView({ block: "center" }),
            );
            await field.tap();
          } else {
            await page
              .getByRole("combobox", {
                name: "Версия для восстановления оформления",
              })
              .press("ArrowDown");
          }
        }
        await expect(last).toBeInViewport({ ratio: 1 });
        expect(requests).toBeGreaterThan(0);
        expect(await page.evaluate(() => document.fonts.status)).toBe(
          "loading",
        );
        top = (await last.boundingBox())!.y;
        if (manual) {
          await page.mouse.move(5, 360);
          await page.mouse.wheel(0, -96);
          await expect
            .poll(async () => (await last.boundingBox())!.y)
            .toBeGreaterThan(top + 80);
          top = (await last.boundingBox())!.y;
        }
        // Keep the font pending for 900 ms after the menu is already usable.
        await page.waitForTimeout(900);
      } finally {
        gate.resolve();
      }
      await page.evaluate(() => document.fonts.ready);
      const box = (await last.boundingBox())!;
      if (process.env.FONT_EVIDENCE) {
        const name = [
          process.env.FONT_EVIDENCE,
          hasTouch ? "tap" : "mouse",
          manual ? "scrolled" : "open",
        ].join("-");
        await page.screenshot({
          path: "evidence/round2/theme/" + name + ".png",
        });
        console.log(
          name,
          "before",
          top,
          "after",
          box.y,
          "bottom",
          box.y + box.height,
        );
      }
      if (manual) {
        expect(box.y).toBeCloseTo(top, 0);
        await page.mouse.wheel(0, 96);
      }
      await expect(last).toBeInViewport({ ratio: 1 });
      if (manual && process.env.FONT_EVIDENCE) {
        const input = hasTouch ? "tap" : "mouse";
        await page.screenshot({
          path: `evidence/round2/theme/${process.env.FONT_EVIDENCE}-${input}-returned.png`,
        });
      }
      if (hasTouch) await last.tap();
      else await last.click();
      await expect(
        page.getByText("Первая публикация", { exact: true }),
      ).toBeVisible();
    },
  );
}
