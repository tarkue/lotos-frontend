import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  },
});

for (const standard of [16, 32]) {
  test(`Сброс при ${standard} px — прочитать последствия, отменить и подтвердить`, async ({
    page,
    hasTouch,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
    await page.goto("/api/theme-demo");
    const field = page.getByLabel("Основной", { exact: true });
    await field.fill("#124578");
    await page.evaluate(() => document.fonts.ready);
    const capture = async (step: string) => {
      if (!process.env.RESET_EVIDENCE) return;
      const name = [
        process.env.RESET_EVIDENCE,
        hasTouch ? "touch" : "classic",
        standard,
        step,
      ].join("-");
      await page.screenshot({
        path: "evidence/round2/theme/" + name + ".png",
        animations: "disabled",
      });
    };
    const metrics = async (target: Locator, size = 18) => {
      const actual = await target.evaluate((el) => {
        const style = getComputedStyle(el);
        return [
          style.fontSize,
          style.lineHeight,
          el.scrollWidth <= el.clientWidth,
        ];
      });
      expect
        .soft(actual, await target.innerText())
        .toEqual([(size * standard) / 16 + "px", standard * 1.5 + "px", true]);
    };
    for (const name of ["Логотип курса", "История оформления"])
      await metrics(page.getByRole("heading", { name, exact: true }));

    const open = page.getByRole("button", {
      name: "Сбросить тему",
      exact: true,
    });
    const dialog = page.getByRole("dialog", { name: "Сбросить тему?" });
    const cancel = dialog.getByRole("button", { name: "Отмена" });
    const reset = dialog.getByRole("button", { name: "Сбросить", exact: true });
    const warning = dialog.getByText(/Ученики сразу увидят/);
    const activate = async (target: Locator) =>
      hasTouch ? target.tap() : target.press("Enter");
    await activate(open);
    await expect(dialog.getByRole("button", { name: "Закрыть" })).toBeFocused();
    await expect(warning).toHaveText(
      "Ученики сразу увидят стандартные цвета без логотипа. Несохранённые изменения будут потеряны. Тема черновика останется прежней.",
    );
    await metrics(dialog.getByRole("heading"));
    await metrics(warning, 16);
    await capture("warning");
    const offset = () => dialog.evaluate((el) => el.scrollTop);
    expect(await offset()).toBe(0);
    const overflow = await dialog.evaluate((el) => ({
      width: el.scrollWidth - el.clientWidth,
      page:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      height: el.clientHeight,
      max: el.scrollHeight - el.clientHeight,
    }));
    expect(overflow.width).toBe(0);
    expect(overflow.page).toBe(0);
    const pageTop = await page.evaluate(() => scrollY);
    // PageDown advances with overlapping lines, even with focus on the close button.
    for (let i = 0; i < 5 && (await offset()) < overflow.max - 1; i++) {
      const before = await offset();
      await page.keyboard.press("PageDown");
      await expect
        .poll(offset)
        .toBeGreaterThanOrEqual(
          Math.min(overflow.max - 1, before + overflow.height * 0.8),
        );
      expect((await offset()) - before).toBeLessThan(overflow.height);
    }
    await expect.poll(offset).toBeGreaterThanOrEqual(overflow.max - 1);
    expect(await page.evaluate(() => scrollY)).toBe(pageTop);
    const last = await warning.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const line = Array.from(range.getClientRects()).at(-1)!;
      const frame = el.closest("dialog")!.getBoundingClientRect();
      return line.top >= frame.top && line.bottom <= frame.bottom;
    });
    expect(last).toBe(true);
    await capture("end");
    await page.keyboard.press("Tab");
    await expect(cancel).toBeFocused();
    await expect(cancel).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Tab");
    await expect(reset).toBeFocused();
    await expect(reset).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Shift+Tab");
    await activate(cancel);
    await expect(open).toBeFocused();
    await expect(open).toBeInViewport({ ratio: 1 });
    await expect(field).toHaveValue("#124578");

    await page.getByRole("button", { name: /Разделы курса/ }).click();
    await page.getByRole("link", { name: "О курсе", exact: true }).click();
    const leave = page.getByRole("alertdialog");
    await metrics(leave.getByRole("heading"));
    await metrics(leave.getByText("Сохранить изменения перед закрытием?"), 16);
    expect(await leave.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
      0,
    );
    await capture("leave");
    for (const name of ["Отмена", "Не сохранять", "Сохранить"]) {
      const control = leave.getByRole("button", { name, exact: true });
      await expect(control).toBeFocused();
      await expect(control).toBeInViewport({ ratio: 1 });
      if (name !== "Сохранить") await page.keyboard.press("Tab");
    }
    await page.keyboard.press("Escape");
    await expect(leave).toHaveCount(0);
    await activate(open);
    if (hasTouch && overflow.max > 0) {
      // Scroll the second confirmation by touch without relying on tap's auto-scroll.
      for (let swipe = 0; swipe < 3; swipe++) {
        const before = await offset();
        if (before >= overflow.max - 1) break;
        const point = (y: number) => [{ x: 160, y }];
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: point(530),
        });
        for (let y = 490; y >= 90; y -= 40) {
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: point(y),
          });
        }
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await expect
          .poll(offset)
          .toBeGreaterThanOrEqual(Math.min(before + 200, overflow.max - 1));
      }
    } else {
      await page.keyboard.press("End");
    }
    await expect(reset).toBeInViewport({ ratio: 1 });
    if (!hasTouch) {
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(reset).toBeFocused();
    }
    await activate(reset);
    await expect(page.getByText("Оформление сброшено.")).toBeFocused();
    await expect(field).toHaveValue("#1D4ED8");
  });
}
