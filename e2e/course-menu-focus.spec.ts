import { expect, test } from "./fixtures";

for (const height of [900, 640]) {
  for (const theme of [true, false]) {
    const section = theme ? "Оформление курса" : "Версии курса";
    test(`${section} — фокус меню под шапкой на 768×${height}`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width: 768, height });
      await page.goto("/api/theme-demo");
      await page.goto("/catalog/courses/919/settings/about");
      await page.getByRole("link", { name: new RegExp(section) }).click();
      await expect(page).toHaveURL(
        theme ? /settings\/theme$/ : /versions\/919$/,
      );

      const toggle = page.getByRole("button", { name: /^Разделы курса,/ });
      await expect(toggle).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const header = (await page.getByRole("banner").boundingBox())!;
      const start = await toggle.evaluate((el) => ({
        top: el.getBoundingClientRect().top,
        bottom: el.getBoundingClientRect().bottom,
        y: window.scrollY,
      }));
      const checkTrigger = async (stage: string) => {
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        const box = await toggle.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          const edge =
            parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
          const center = document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          );
          return {
            top: rect.top - edge,
            bottom: rect.bottom + edge,
            visible: el.matches(":focus-visible") && el.contains(center),
            y: window.scrollY,
          };
        });
        if (process.env.MENU_EVIDENCE && !info.project.use.hasTouch) {
          const key = [
            process.env.MENU_EVIDENCE,
            theme ? "theme" : "versions",
            height,
            stage,
          ].join("-");
          console.log(key, header.y + header.height, JSON.stringify(box));
          await page.screenshot({
            path: "evidence/round2/theme/" + key + ".png",
          });
        }
        expect(box.top).toBeGreaterThanOrEqual(header.y + header.height);
        expect(box.bottom).toBeLessThanOrEqual(height);
        expect(box.visible).toBe(true);
        return box.y;
      };
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        if (await toggle.evaluate((el) => el === document.activeElement)) break;
      }
      const before = await checkTrigger("tab");
      if (
        start.top >= header.y + header.height + 4 &&
        start.bottom <= height - 4
      )
        expect(before).toBe(start.y);
      await page.keyboard.press("Enter");
      const settings = page.getByRole("link", { name: "Настройки курса" });
      for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
      await expect(settings).toBeFocused();
      await page.keyboard.press("Escape");
      expect(await checkTrigger("escape")).toBe(before);
    });
  }
}
