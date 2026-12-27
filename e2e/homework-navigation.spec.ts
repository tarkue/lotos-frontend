import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function tabToVisibleControl(page: Page, reverse = false) {
  await page.keyboard.press(reverse ? "Shift+Tab" : "Tab");
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const target = document.activeElement;
          const header = document.querySelector("header");
          if (!header || !target || target === document.body) return false;
          const box = target.getBoundingClientRect();
          return (
            box.top >= header.getBoundingClientRect().bottom + 4 &&
            box.bottom <= innerHeight
          );
        }),
      { timeout: 2000 },
    )
    .toBe(true);
}

test("Оглавление под шапкой — Tab и Shift+Tab в обе стороны", async ({
  page,
  isMobile,
}) => {
  for (const width of isMobile ? [320, 768] : [390, 984]) {
    await page.setViewportSize({ width, height: 760 });
    for (const teacher of [true, false]) {
      await page.goto(teacher ? "/api/homework-review" : "/api/homework-retry");
      const sidebar = page.getByRole("complementary");
      const outline = sidebar.getByRole("button", {
        name: /Содержание модуля/,
      });
      const back = sidebar.getByRole("link", { name: "Вернуться к курсу" });
      const manage = sidebar.getByRole("button", {
        name: "Управление модулем",
      });
      if (teacher) await expect(manage).toBeVisible();
      await outline.press("Enter");
      await sidebar.getByRole("link", { name: "Ввод данных" }).press("Enter");
      const heading = page.getByRole("heading", {
        name: "Ввод данных",
        exact: true,
      });
      await expect(heading).toBeFocused();
      if (teacher) {
        await tabToVisibleControl(page, true);
        await expect(manage).toBeFocused();
      }
      await tabToVisibleControl(page, true);
      await expect(outline).toBeFocused();
      const y = await page.evaluate(() => scrollY);
      await tabToVisibleControl(page, true);
      await expect(back).toBeFocused();
      await tabToVisibleControl(page);
      await expect(outline).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      if (teacher) {
        await tabToVisibleControl(page);
        await expect(manage).toBeFocused();
      }
      await tabToVisibleControl(page);
      await expect(page.getByRole("main").locator(":focus")).toHaveCount(1);
    }
  }
});

test("Оглавление медиа ведёт к заголовку у обеих ролей", async ({
  page,
  isMobile,
}) => {
  for (const width of isMobile ? [320, 768] : [1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const role of ["demo", "student"]) {
      await page.goto("/api/media-" + role);
      const sidebar = page.getByRole("complementary");
      const lessons = ["Видеоурок", "Круговорот воды"];
      if (role === "student") lessons.reverse();
      for (const name of lessons) {
        await sidebar.getByRole("link", { name, exact: true }).press("Enter");
        const heading = page.getByRole("heading", { name, exact: true });
        await expect(heading).toBeFocused({ timeout: 4000 });
        await expect(page).toHaveURL(/#lesson-heading$/);
        await expect(heading).toBeInViewport({ ratio: 1 });
        await expect(sidebar.locator('a[aria-current="page"]')).toHaveText(
          name,
        );
        await page.keyboard.press("Tab");
        await expect(page.getByRole("main").locator(":focus")).toHaveCount(1);
        if (width < 985) {
          await heading.focus();
          await tabToVisibleControl(page, true);
          await expect(sidebar.locator(":focus")).toHaveCount(1);
        }
      }
    }
  }
});

test("Фильтр работ восстанавливается после соседнего урока и очищается по запросу", async ({
  page,
}) => {
  await page.goto("/api/homework-review");
  const main = page.getByRole("main");
  const search = main.getByRole("searchbox");
  const daria = main.getByText("Дарья Соколова");
  const other = main.getByText(/Александр Чернышёв/);
  await expect(other).toBeVisible();
  await search.fill("Дарья");
  await expect(other).toHaveCount(0);
  await expect(daria).toBeVisible();
  await main.getByRole("link", { name: "Дальше" }).click();
  await expect(
    main.getByRole("heading", { name: "Ввод данных" }),
  ).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("Дарья", { timeout: 3000 });
  await expect(daria).toBeVisible();
  await expect(other).toHaveCount(0);
  await main.getByRole("link", { name: "Назад", exact: true }).click();
  await expect(
    main.getByRole("heading", { name: "Сумма чисел" }),
  ).toBeVisible();
  await expect(search).toHaveValue("");
  await main.getByRole("link", { name: "Дальше" }).click();
  await expect(search).toHaveValue("Дарья");
  await search.clear();
  await expect(other).toBeVisible();
  await main.getByRole("link", { name: "Дальше" }).click();
  await expect(
    main.getByRole("heading", { name: "Ввод данных" }),
  ).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("");
  await expect(other).toBeVisible();
});
