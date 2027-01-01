import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

function luminance(rgb: string) {
  // Chromium serializes translucent tokens as rgba(). Only opaque colors can
  // be compared directly without compositing them over the element below.
  expect(rgb).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
  const channels = rgb.match(/\d+/g)!;
  return channels.reduce((sum, channel, index) => {
    const x = Number(channel) / 255;
    const linear = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

async function checkFocus(page: Page, index: number, name: string) {
  const options = page.getByRole("option");
  await expect(options.nth(index)).toBeInViewport({ ratio: 1 });
  const rows = await options.evaluateAll((nodes) =>
    nodes.map((node) => {
      const style = getComputedStyle(node);
      const { width, height, top } = node.getBoundingClientRect();
      return {
        width,
        height,
        top,
        weight: Number(style.fontWeight),
        outline: style.outlineStyle,
        thickness: parseFloat(style.outlineWidth),
        offset: parseFloat(style.outlineOffset),
        color: style.outlineColor,
        fill: style.backgroundColor,
      };
    }),
  );
  const active = rows[index];
  const key = [new URL(page.url()).port, page.viewportSize()!.width, name].join(
    "-",
  );
  if (process.env.SELECT_EVIDENCE) {
    await page.screenshot({
      path: "evidence/round2/theme/select-" + key + ".png",
      animations: "disabled",
    });
    console.log(key, JSON.stringify(rows));
  }
  expect(rows.map((row) => row.outline !== "none")).toEqual(
    rows.map((_, i) => i === index),
  );
  expect(active.thickness).toBeGreaterThanOrEqual(2);
  expect(active.offset).toBeLessThanOrEqual(-active.thickness);
  expect(active.top).toBeGreaterThanOrEqual(
    (await page.getByRole("banner").boundingBox())!.height,
  );
  const ink = luminance(active.color);
  const fill = luminance(active.fill);
  expect(
    (Math.max(ink, fill) + 0.05) / (Math.min(ink, fill) + 0.05),
  ).toBeGreaterThanOrEqual(3);
  return rows.map(({ width, height, weight }) => ({ width, height, weight }));
}

for (const history of [true, false]) {
  const title = history ? "История оформления" : "Период аналитики";
  test(
    title + " — активный пункт различим до Enter",
    async ({ page, hasTouch }) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", {
        fontSizes: { standard: hasTouch ? 32 : 16 },
      });
      await page.goto(history ? "/api/theme-demo" : "/api/dashboard-qa?role=1");
      const field = page.getByRole("combobox", {
        name: history ? "Версия для восстановления оформления" : "Шаг периода",
      });
      await expect(field).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      for (const state of history ? ["empty", "filled"] : ["dashboard"]) {
        await field.focus();
        await field.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await page.keyboard.press("ArrowDown");
        const first = await checkFocus(page, 0, state + "-first");
        await page.keyboard.press("ArrowDown");
        const second = await checkFocus(page, 1, state + "-second");
        expect(second).toEqual(first);
        if (state !== "empty")
          expect(second[0].weight).toBeGreaterThan(second[1].weight);
        await page.keyboard.press("ArrowUp");
        expect(await checkFocus(page, 0, state + "-back")).toEqual(first);
        if (state !== "empty") await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        if (history) {
          await expect(
            page.getByText(
              state === "empty" ? "Весенний курс" : "Первая публикация",
              {
                exact: true,
              },
            ),
          ).toBeVisible();
        } else {
          await expect(page).toHaveURL(/bucket=week/);
        }
      }
    },
  );
}
