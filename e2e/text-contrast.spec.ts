import type { Locator } from "@playwright/test";
import { expect, mockSession, test } from "./fixtures";

async function expectReadable(text: Locator, size = 16) {
  await expect(text).toBeVisible();
  await expect(text).toHaveCSS("font-size", size + "px");
  const contrast = await text.evaluate((node) => {
    // Composite the solid surfaces and translucent text (including oklab)
    // in sRGB before comparing their relative luminance.
    const context = document.createElement("canvas").getContext("2d")!;
    function paint(color: string) {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    }
    function luminance() {
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      function linear(channel: number) {
        const x = channel / 255;
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      }
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    }
    const backgrounds = [];
    for (let el: Element | null = node; el; el = el.parentElement) {
      backgrounds.push(getComputedStyle(el).backgroundColor);
    }
    paint("white");
    backgrounds.reverse().forEach(paint);
    const background = luminance();
    paint(getComputedStyle(node).webkitTextFillColor);
    const ink = luminance();
    return (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05);
  });
  expect(contrast, text.toString()).toBeGreaterThanOrEqual(4.5);
}

test("Архив курса — названия модуля и материала", async ({ page }) => {
  await mockSession(page, 3, "versions-demo");
  await page.goto("/catalog/courses/820?version=15");
  await expectReadable(page.getByText("Античность", { exact: true }), 18);
  await expectReadable(page.getByRole("button", { name: "Греческий храм" }));
});

test("Банк — светлый текст активной вкладки и подписи генератора", async ({ page }) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/bank/811");
  const tabs = page.getByRole("navigation", { name: "Разделы банка вопросов" });
  await expect(tabs).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const active = tabs.getByRole("button", { pressed: true });
  await expect(active).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(active).toHaveCSS("line-height", "24px");
  await expectReadable(active);
  await page.getByRole("button", { name: "Создать с ИИ" }).click();
  const dialog = page.getByRole("dialog");
  for (const label of ["Категория", "Сложность", "Количество вопросов (3–20)", "Типы вопросов"]) {
    await expectReadable(dialog.getByText(label, { exact: true }));
  }
});

test("Динамика — пункты Select и значения таблицы", async ({ page }) => {
  await page.goto("/api/dashboard-qa?role=1");
  const field = page.getByRole("combobox", { name: "Шаг периода" });
  await expectReadable(page.locator('label[for="dashboard-period"]'));
  await field.press("ArrowDown");
  await field.press("ArrowDown");
  const options = page.getByRole("option");
  await expect(options).toHaveCount(3);
  for (const option of await options.all()) await expectReadable(option);
  await field.press("Escape");
  await page.getByRole("button", { name: "Данные по периодам" }).click();
  const table = page.getByRole("region", { name: "Показатели по периодам" });
  await expectReadable(table.getByRole("rowheader").first());
  await expectReadable(table.getByRole("cell").first());
});
