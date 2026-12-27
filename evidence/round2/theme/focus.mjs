import { chromium, expect } from "@playwright/test";
import path from "node:path";
const [port, prefix] = process.argv.slice(2);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:" + port,
    viewport: { width: 985, height: 760 },
  });
  for (const [slug, label] of [
    ["/api/theme-demo", "theme"],
    ["/catalog/versions/919", "versions"],
  ]) {
    await page.goto(slug);
    const section = page.getByRole("button", { name: /^Разделы курса,/ });
    const current = page.locator('aside nav [aria-current="page"]');
    const verifyTarget = prefix.endsWith("target");
    const versions = page.getByRole("link", { name: "Версии курса" });
    const show = async (width, stage) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: path.join(
          import.meta.dirname,
          [prefix, label, stage, width].join("-") + ".png",
        ),
      });
      console.log(
        port,
        label,
        width,
        stage,
        await page.evaluate(() => {
          const el = document.activeElement;
          const rect = el.getBoundingClientRect();
          return [
            el.tagName,
            el.ariaLabel ?? el.innerText.slice(0, 30),
            Math.round(rect.top),
            Math.round(rect.bottom),
          ];
        }),
      );
    };
    await page.getByRole("link", { name: "Банк вопросов" }).press("Tab");
    await expect(versions).toBeFocused();
    await show(985, "before");
    await page.setViewportSize({ width: 768, height: 760 });
    await expect(section).toBeVisible();
    await show(768, "narrow");
    if (prefix !== "prior") {
      await expect(section).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(versions).toBeVisible();
      if (verifyTarget) await show(768, "open");
      await page.keyboard.press("Escape");
      await expect(section).toBeFocused();
    } else await section.focus();
    await page.setViewportSize({ width: 985, height: 760 });
    await expect(current).toBeVisible();
    await show(985, "back");
    if (verifyTarget) {
      await expect(versions).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/catalog\/versions\/919$/);
      await expect(
        page.getByRole("link", { name: "Версии курса" }),
      ).toHaveAttribute("aria-current", "page");
      console.log(port, label, "Enter", new URL(page.url()).pathname);
      if (label === "theme") await show(985, "enter");
    } else if (prefix !== "prior") await expect(current).toBeFocused();
  }
} finally {
  await browser.close();
}
