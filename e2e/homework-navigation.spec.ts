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

test("Видимая рамка на текущем уроке при Tab и Shift+Tab", async ({
  page,
  isMobile,
}) => {
  for (const width of isMobile ? [320, 768] : [985, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/api/homework-retry");
    const sidebar = page.getByRole("complementary");
    const current = sidebar.locator('a[aria-current="page"]');
    if (isMobile)
      await sidebar
        .getByRole("button", { name: /Содержание модуля/ })
        .press("Enter");
    const surface = current.locator(":scope > div");
    await expect(current).toBeVisible();
    const bg = await surface.evaluate(
      (e) => getComputedStyle(e).backgroundColor,
    );
    for (const [from, key] of [
      ["Сумма чисел", "Tab"],
      ["Ввод данных", "Shift+Tab"],
    ]) {
      await sidebar.getByRole("link", { name: from }).press(key);
      await expect(current).toBeFocused();
      await expect(surface).toHaveCSS("outline-width", "2px", {
        timeout: 2000,
      });
      await expect(surface).toHaveCSS("outline-style", "solid");
      await expect(surface).toHaveCSS("background-color", bg);
    }
  }
});

for (const [mode, title] of [
  ["homework-retry", "Знаки слагаемых"],
  ["homework-review", "Знаки слагаемых"],
  ["media-student", "Видеоурок"],
  ["media-demo", "Круговорот воды"],
] as const) {
  test(
    "Повторный выбор текущего урока не создаёт историю — " + mode,
    async ({ page, isMobile }) => {
      for (const width of isMobile ? [320, 768] : [1440]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto("/api/" + mode);
        const sidebar = page.getByRole("complementary");
        const current = sidebar.locator('a[aria-current="page"]');
        const heading = page.getByRole("heading", { name: title, exact: true });
        const outline = sidebar.getByRole("button", {
          name: /Содержание модуля/,
        });
        const main = page.getByRole("main");
        const input = main.getByRole("textbox", { name: "Текстовый ответ" });
        const ordinary = mode.startsWith("homework");
        await expect(current).toHaveText(title);
        if (mode === "homework-retry")
          await input.fill("Черновик со знаком минус");
        const historyLength = await page.evaluate(() => history.length);
        for (let i = 0; i < 3; i++) {
          if (isMobile && ordinary) await outline.press("Enter");
          if (i === 1 && isMobile) await current.tap();
          else await current.press("Enter");
          await expect(heading).toBeFocused({ timeout: 3000 });
          await expect(heading).toBeInViewport({ ratio: 1 });
          await expect(page).toHaveURL(/#lesson-heading$/);
          if (isMobile && ordinary)
            await expect(outline).toHaveAttribute("aria-expanded", "false");
          await page.keyboard.press("Tab");
          await expect(main.locator(":focus")).toHaveCount(1);
          expect(await page.evaluate(() => history.length)).toBe(historyLength);
          if (mode === "homework-retry")
            await expect(input).toHaveValue("Черновик со знаком минус");
        }
        if (isMobile && ordinary) await outline.press("Enter");
        const neighbor = ordinary
          ? "Ввод данных"
          : mode === "media-demo"
            ? "Видеоурок"
            : "Круговорот воды";
        await sidebar.getByRole("link", { name: neighbor }).press("Enter");
        await expect(
          page.getByRole("heading", { name: neighbor, exact: true }),
        ).toBeFocused();
        await page.goBack();
        await expect(heading).toBeVisible();
        await expect(current).toHaveText(title);
        if (mode === "homework-retry")
          await expect(input).toHaveValue("Черновик со знаком минус");
      }
    },
  );
}

test("Список работ — фокус между строками, на границах и после возврата", async ({
  page,
  isMobile,
}) => {
  for (const width of isMobile ? [320, 768] : [985, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 800 : 540 });
    await page.goto("/api/homework-review");
    const main = page.getByRole("main");
    const list = main.getByRole("region", { name: "Сданные работы" });
    const search = list.getByRole("searchbox");
    const first = list.getByRole("button", { name: /Проверить.*Дарья/ });
    const last = list.getByRole("button", { name: /Открыть.*Александр/ });
    const next = main.getByRole("button", { name: "Удалить урок" });
    await expect(last).toBeVisible();
    await expect(main.getByText(/Комментарии \(/).first()).toBeVisible();

    const header = page.locator("header").first();
    const bottom = await header.evaluate(
      (el) => el.getBoundingClientRect().bottom,
    );
    // The preceding row is inside the viewport but underneath the fixed header.
    await first.evaluate((el) =>
      window.scrollBy(0, el.getBoundingClientRect().top - 13),
    );
    await last.focus();
    expect((await first.boundingBox())!.y).toBeLessThan(bottom);
    await tabToVisibleControl(page, true);
    await expect(first).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Проверка работы" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(first).toBeFocused();
    expect((await first.boundingBox())!.y).toBeGreaterThanOrEqual(bottom + 4);

    for (const [target, reverse] of [
      [search, true],
      [first, false],
      [last, false],
      [next, false],
      [last, true],
      [first, true],
    ] as const) {
      const box = (await target.boundingBox())!;
      const position = await page.evaluate(() => window.scrollY);
      const visible =
        box.y >= bottom + 4 &&
        box.y + box.height <= page.viewportSize()!.height;
      await tabToVisibleControl(page, reverse);
      await expect(target).toBeFocused();
      if (visible)
        expect(await page.evaluate(() => window.scrollY)).toBe(position);
    }
  }
});
