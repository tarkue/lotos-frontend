import { chromium, expect } from "@playwright/test";
import path from "node:path";

const [phase, ...ports] = process.argv.slice(2);
const browser = await chromium.launch();
try {
  for (const port of ports) {
    for (const standard of [32, 16]) {
      const page = await browser.newPage({
        baseURL: "http://127.0.0.1:" + port,
        viewport: { width: 320, height: 640 },
        hasTouch: true,
        isMobile: true,
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
      const input = page.getByLabel("Основной", { exact: true });
      const heading = page.getByRole("heading", { name: "Каталог курсов" });
      const search = page.getByPlaceholder("Найти");
      const snapshot = async (name) => {
        if (standard === 32)
          await page.screenshot({
            path: path.join(import.meta.dirname, [phase, port, name].join("-") + ".png"),
            animations: "disabled",
          });
      };
      const scroll = () => page.evaluate(() => window.scrollY);
      for (const [action, button] of [
        ["clean", ""],
        ["discard", "Не сохранять"],
        ["save", "Сохранить"],
      ]) {
        await page.goto("/api/theme-demo");
        await expect(input).toHaveValue("#1D4ED8", { timeout: 15000 });
        await page.getByText("Выберите версию").waitFor();
        await page.evaluate(() => document.fonts.ready);
        if (button) await input.fill("#124578");
        await input.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const before = await scroll();
        const beforeY = (await input.boundingBox()).y;
        if (action === "clean") await snapshot("source");
        await page.getByLabel("Меню", { exact: true }).tap();
        await page.getByRole("link", { name: "Каталог курсов" }).tap();
        if (button)
          await page.getByRole("alertdialog").getByRole("button", {
            name: button,
            exact: true,
          }).tap();
        await heading.waitFor();
        await search.waitFor({ state: "attached" });
        await page.evaluate(() => document.fonts.ready);
        await snapshot("arrival-" + action);
        const arrival = await scroll();
        const titleY = (await heading.boundingBox()).y;
        const searchBox = await search.evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { x, y, width, height };
        });
        if (phase === "before" && standard === 32 && action === "clean") {
          await page.evaluate(() => scrollTo(0, 0));
          await snapshot("catalog-top");
        }
        if (phase !== "before") {
          await expect(heading).toBeInViewport({ ratio: 1 });
          await expect(search).toBeInViewport({ ratio: 1 });
          expect(titleY).toBeGreaterThanOrEqual(73);
          expect(searchBox.width).toBeGreaterThan(90);
          expect(arrival).toBe(0);
        }
        await page.goBack();
        await expect(input).toHaveValue(action === "save" ? "#124578" : "#1D4ED8", {
          timeout: 15000,
        });
        await page.getByText("Выберите версию").waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ));
        if (phase !== "before") await expect.poll(scroll).toBe(before);
        await snapshot("back-" + action);
        const back = await scroll();
        const inputY = (await input.boundingBox()).y;
        console.log(port, standard, action, JSON.stringify({
          before, beforeY, arrival, titleY, searchBox, back, inputY,
        }));
      }
      if (phase !== "before") {
        await page.getByLabel("Меню", { exact: true }).tap();
        await page.getByRole("link", { name: "Каталог курсов" }).tap();
        await heading.waitFor();
        const create = page.getByRole("button", { name: "Создать", exact: true });
        await expect(create).toBeInViewport({ ratio: 1 });
        expect(await create.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await search.tap();
        await search.fill("theme-demo");
        await search.press("Enter");
        await expect(page).toHaveURL(/\/catalog\/all\?q=theme-demo$/, { timeout: 15000 });
        await expect(search).toHaveValue("theme-demo");
        await expect(
          page.getByText("Основы композиции", { exact: true }).first(),
        ).toBeVisible({ timeout: 15000 });
        await snapshot("search");
        await create.tap();
        await expect(page.getByText("Создать курс", { exact: true })).toBeVisible();
        await snapshot("create");
        await page.keyboard.press("Escape");
        await expect(create).toBeFocused();
        console.log(port, standard, "search and create OK, no course submitted");
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
