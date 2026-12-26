import { expect, test } from "./fixtures";

for (const [name, path] of [
  ["неизвестный адрес", "/no-such-page"],
  ["нет доступа", "/api/theme-demo?role=foreign"],
] as const) {
  test("404 без перекрытия и раскрытия данных — " + name, async ({ page }) => {
    const privateReads: string[] = [];
    page.on("request", (request) => {
      if (/\/api\/courses\/919\/(theme|versions)/.test(request.url()))
        privateReads.push(request.url());
    });
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    expect(await response?.text()).not.toMatch(
      /Основы композиции|Работа с формой и цветом|Access denied/,
    );
    const code = page.getByText("404", { exact: true });
    await expect(code).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const width = page.viewportSize()!.width;
    expect(
      await page.evaluate(() => [
        window.innerWidth,
        document.documentElement.scrollWidth,
        document.body.scrollWidth,
      ]),
    ).toEqual([width, width, width]);
    const main = page.getByRole("main");
    const title = main.getByRole("heading", { name: "Страница не найдена" });
    const back = main.getByRole("link", { name: "В каталог курсов" });
    await expect(title).toBeVisible();
    await expect(back).toBeVisible();
    const elements = [
      page.getByRole("banner"),
      code,
      title,
      back,
      page.getByRole("contentinfo"),
    ];
    let bottom = 0;
    for (const el of elements) {
      const box = await el.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y).toBeGreaterThanOrEqual(bottom);
      bottom = box!.y + box!.height;
    }
    await expect(page.locator("body")).not.toContainText(
      /Основы композиции|Работа с формой и цветом|Оформление курса|Access denied/,
    );
    await expect(
      page.getByRole("navigation", { name: "Разделы курса" }),
    ).toHaveCount(0);
    expect(privateReads).toEqual([]);
    await back.press("Enter");
    await expect(page).toHaveURL(/\/catalog\/all$/);
    await expect(
      page.getByRole("heading", { name: "Каталог курсов" }),
    ).toBeVisible();
  });
}
