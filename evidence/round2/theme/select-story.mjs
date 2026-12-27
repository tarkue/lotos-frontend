import { chromium, expect } from "@playwright/test";
import path from "node:path";

const browser = await chromium.launch();
try {
  for (const width of [320, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 640 : 900 },
    });
    const session = await page.context().newCDPSession(page);
    await session.send("Page.setFontSizes", {
      fontSizes: { standard: width === 320 ? 32 : 16 },
    });
    const url =
      "http://127.0.0.1:6519/iframe.html?id=компоненты-выпадающий-список--";
    await page.goto(url + "keyboard-focus&viewMode=story");
    const group = page.getByRole("combobox", { name: "Группа" });
    const first = page.getByRole("option", { name: "РИ-32" });
    const active = page.getByRole("option", { name: "РИ-33" });
    const disabled = page.getByRole("option", { name: /набор закрыт/ });
    await expect(active).toHaveCSS("outline-style", "solid", {
      timeout: 12000,
    });
    await expect(first).toHaveCSS("font-weight", "600");
    await expect(disabled).toHaveAttribute("aria-disabled", "true");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: path.join(import.meta.dirname, "select-story-" + width + ".png"),
      animations: "disabled",
    });
    await disabled.hover();
    await expect(disabled).toHaveCSS("cursor", "not-allowed");
    await page.mouse.down();
    await page.mouse.up();
    await expect(group).toHaveAttribute("aria-expanded", "true");
    await expect(active).toHaveCSS("outline-style", "solid");
    await first.hover();
    await expect(first).toHaveCSS("outline-style", "solid");
    await expect(active).toHaveCSS("outline-style", "none");
    await expect(first).toHaveCSS("background-color", "rgb(240, 240, 240)");
    await active.click();
    await expect(group).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByText("РИ-33", { exact: true })).toBeVisible();
    await page.goto(url + "multiple&viewMode=story");
    for (const label of ["РИ-32", "РИ-33"]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    console.log(width, "keyboard, disabled, hover, click, multiple OK");
    await page.close();
  }
} finally {
  await browser.close();
}
