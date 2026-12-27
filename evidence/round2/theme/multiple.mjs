import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const browser = await chromium.launch();
try {
  const baseURL = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6519";
  const pdf = {
    mimeType: "application/pdf",
    buffer: readFileSync(
      new URL("../../../stories/static/document.pdf", import.meta.url),
    ),
  };
  for (const width of [320, 1440]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height: width === 320 ? 640 : 900 },
    });
    await page.goto(
      "/iframe.html?id=компоненты-передача-файлов--selected-documents&viewMode=story",
    );
    const root = page.locator("#storybook-root");
    const input = root.locator("input[type=file]");
    await expect(root.getByText(/Выбрано файлов: 1/)).toBeVisible({
      timeout: 15000,
    });
    await input.setInputFiles([
      { ...pdf, name: "one.pdf" },
      { ...pdf, name: "two.pdf" },
    ]);
    await expect(root.getByText(/Выбрано файлов: 3/)).toBeVisible();
    await input.setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("bad"),
    });
    await expect(root.getByRole("alert")).toHaveText(
      "Проверьте формат и размер файлов.",
    );
    await expect(root.getByText(/Выбрано файлов: 3/)).toBeVisible();
    await expect(root.getByText("one.pdf")).toBeVisible();
    await expect(root.getByText("two.pdf")).toBeVisible();
    await page.screenshot({
      path: fileURLToPath(
        new URL("multiple-" + width + ".png", import.meta.url),
      ),
    });
    await root.getByRole("button", { name: "Удалить one.pdf" }).click();
    await expect(root.getByText(/Выбрано файлов: 2/)).toBeVisible();
    console.log(
      width,
      "Мультивыбор сохранил три файла при отказе, удалён только выбранный.",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
