import { settingsResponse } from "./settings-response";
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const title = (page: Page) =>
  page.getByLabel("Название курса", { exact: true });
const description = (page: Page) =>
  page.getByLabel("Описание курса", { exact: true });
const theme = (page: Page) =>
  page.getByRole("link", { name: "Оформление", exact: true });
const about = (page: Page) =>
  page.getByRole("link", { name: "Основные", exact: true });
const color = (page: Page) => page.getByLabel("Основной", { exact: true });
const draftTitle = "История композиции";
const draftDescription = "Текст черновика курса";
const originalTitle = "Основы композиции";

test.beforeEach(async ({ page }) => {
  await page.goto("/api/theme-demo?mode=history");
  await expect(color(page)).toBeVisible();
  await about(page).click();
  await expect(title(page)).toHaveValue(originalTitle);
});

for (const backFirst of [true, false]) {
  test(
    "Основные сохраняют ввод в истории SPA — " +
      (backFirst ? "Назад, Вперёд" : "Вперёд, Назад"),
    async ({ page }) => {
      if (!backFirst) {
        await theme(page).click();
        await expect(color(page)).toBeVisible();
        await page.goBack();
        await expect(title(page)).toBeVisible();
      }
      const marker = await page.evaluate(() => window.performance.timeOrigin);
      await title(page).fill(draftTitle);
      await description(page).fill(draftDescription);
      const capture = async (stage: string) => {
        if (!process.env.SETTINGS_EVIDENCE) return;
        await title(page).evaluate((el) =>
          el.scrollIntoView({ block: "center" }),
        );
        await page.screenshot({
          path:
            process.env.SETTINGS_EVIDENCE +
            "/" +
            page.viewportSize()!.width +
            "-" +
            (backFirst ? "back" : "forward") +
            "-" +
            stage +
            ".png",
          animations: "disabled",
        });
      };
      await capture("before");
      if (backFirst) await page.goBack();
      else await page.goForward();
      await expect(color(page)).toBeVisible();
      if (backFirst) await page.goForward();
      else await page.goBack();
      await expect(title(page)).toHaveValue(draftTitle);
      await expect(description(page)).toHaveValue(draftDescription);
      expect(await page.evaluate(() => window.performance.timeOrigin)).toBe(
        marker,
      );
      await capture("after");
      await theme(page).click();
      await page.getByRole("alertdialog").getByText("Не сохранять").click();
      await expect(color(page)).toBeVisible();
      await page.goBack();
      await expect(title(page)).toHaveValue(originalTitle);
      await expect(description(page)).toHaveValue("Работа с формой и цветом");
      await theme(page).click();
      await expect(color(page)).toBeVisible();
    },
  );
}

test("Сохранённый ввод не восстанавливается поверх данных сервера", async ({
  page,
}) => {
  await page.route("**/api/teacher/courses/919", settingsResponse(draftTitle));
  await title(page).fill(draftTitle);
  await theme(page).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  await expect(color(page)).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveValue(originalTitle);
  await theme(page).click();
  await expect(color(page)).toBeVisible();
});

test("Черновики разных курсов не смешиваются в одной вкладке", async ({
  page,
  isMobile,
}) => {
  const marker = await page.evaluate(() => window.performance.timeOrigin);
  await title(page).fill(draftTitle);
  await page.goBack();
  await expect(color(page)).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Меню", exact: true }).click();
  await page.getByRole("link", { name: "Мои курсы", exact: true }).click();
  await page.getByRole("link", { name: /Рисунок и перспектива/ }).click();
  await expect(page).toHaveURL(/courses\/920$/);
  if (isMobile)
    await page.getByRole("button", { name: /^Разделы курса,/ }).click();
  await page
    .getByRole("link", { name: "Настройки курса", exact: true })
    .click();
  await expect(title(page)).toHaveValue("Рисунок и перспектива");
  await title(page).fill("Другой черновик");
  await page.goBack();
  await expect(page).toHaveURL(/courses\/920$/);
  await page.goBack();
  await expect(
    page.getByRole("link", { name: /Рисунок и перспектива/ }),
  ).toBeVisible();
  await page.goBack();
  await expect(color(page)).toBeVisible();
  await about(page).click();
  await expect(title(page)).toHaveValue(draftTitle);
  expect(await page.evaluate(() => window.performance.timeOrigin)).toBe(marker);
});

test("Запоздалое сохранение не удаляет более свежий ввод", async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  await page.route("**/api/teacher/courses/919", async (route) => {
    await gate.promise;
    await settingsResponse(draftTitle)(route);
  });
  await title(page).fill(draftTitle);
  const sent = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/teacher/courses/919"),
  );
  await page.getByRole("button", { name: "Изменить", exact: true }).click();
  await sent;
  await page.goBack();
  await expect(color(page)).toBeVisible();
  await page.goForward();
  await expect(title(page)).toHaveValue(draftTitle);
  await title(page).fill("Ещё новее");
  const done = page.waitForResponse(
    (r) =>
      r.request().method() === "PUT" &&
      r.url().endsWith("/teacher/courses/919"),
  );
  gate.resolve();
  await done;
  await page.goBack();
  await expect(color(page)).toBeVisible();
  await page.goForward();
  await expect(title(page)).toHaveValue("Ещё новее");
});
